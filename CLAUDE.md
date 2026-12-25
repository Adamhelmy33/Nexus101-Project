# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # Start Vite dev server (http://localhost:5173)
npm run build      # Production build → dist/
npm run preview    # Preview production build locally
```

No test runner is configured. There is no lint script; Vite handles it at build time.

## Deployment

The live site is on **Vercel** (https://nexus101.vercel.app). Netlify is not used.

| Remote | Repo | Hosting | Notes |
|--------|------|---------|-------|
| `vercel` | `Adamhelmy33/Nexus101-Project` | **Vercel** (live) | Deploys from `main` |
| `origin` | `Nagdy11/Nexus101-Project` | none | Kept as a copy of the same code |

**Push to both remotes on every commit** so the two copies stay identical:

```bash
git push origin main
git push vercel main
```

`vercel.json` configures the SPA fallback and security headers for Vercel.

## Architecture Overview

**Nexus 101** is a React 18 + Vite SPA — an EdTech platform for Egyptian university students (currently University of Hertfordshire / UH only). It presents a course catalog, directs all purchases to an external Google Form, and provides an AI Study Buddy tutor. There is **no in-site checkout, no payment processing, no video streaming, and no wallet/points system**.

### Provider tree

```
BrowserRouter → AuthProvider → <App />
```

`App.jsx` handles page transitions (Framer Motion) and hides the navbar/footer on admin and login routes.

### State management

All state is React Context — no Redux or Zustand.

- **AuthContext** (`src/contexts/AuthContext.jsx`) — current user, login/logout/register, `isAdmin` flag, 30-second heartbeat ping

### Data persistence

Auth state is **Supabase-backed** via `src/lib/supabase.js`. The `profiles` table stores extended user info populated by the `handle_new_user()` Postgres trigger on signup.

## Course Hierarchy (Supabase schema)

```
University (UH only)
  └── Subject  (engineering / physiotherapy / pharmacy)
        └── Track  (ifp / level-4)
              └── Course  (one module, e.g. "Cardiology")
                    └── course_items  (Test 1 / Test 2 / Final — varies per course)
                          └── course_item_parts  (3 standard parts each — mostly unused placeholders; video hosting was removed)
```

### Key table fields

| Table | Important columns |
|-------|-------------------|
| `subject_visibility` | `subject`, `track`, `is_visible`, `whatsapp_group_url` |
| `courses` | `published`, `buy_form_url`, `bundle_price_egp`, `free_revision_youtube_url` |
| `course_items` | `published`, `price_egp` |
| `bundles` | Cross-module bundles (e.g. "Cardio + Neuro") |
| `bundle_components` | Join table linking `bundles` → `courses` |
| `instructors` | Real instructor profiles |
| `course_instructors` | Join table linking instructors to courses |

### Pricing

- **Per-item price**: `course_items.price_egp`
- **Module bundle**: `courses.bundle_price_egp` — buying all items in a course together
- **Cross-module bundles**: `bundles` + `bundle_components` tables — combos spanning multiple courses within the same subject/track (e.g. "Cardio + Neuro")

Prices are **read from Supabase**, not from `nexus.config.js` (that file is now largely vestigial and can be ignored for pricing).

## Purchasing Flow

**Two ways, chosen per level** with `subject_visibility.booking_on_site` (admin portal → Store levels):

- On: the cart leads to `/book/:subject/:track` (`Book.jsx`). The `submit-booking` edge function prices the picks from the database, saves a `bookings` row and sends the finished row to Make.com, which adds it to the Season Master sheet. Sheet names live in `supabase/functions/submit-booking/sheet.js`. The Make scenario "Website bookings to Season Master" writes the next free row and puts the booking's code in column AD. When a payment is typed Verified, the access scenario reports each shared folder back to the function (`grant`), which fills `student_access` and marks the booking verified.
- Returning-student prices: `offers`, `past_bookings` and `discount_people` (admin portal → Bookings → Discounts). `price.js` picks the biggest single discount; never on bundles. The site shows it, the function decides it.
- Promo and friend codes: `promo_codes` and `referral_settings` (admin portal → Bookings → Codes and friend rewards). `check_code()` decides if a code works, `my_referral()` gives each student their own code, and `student_discounts()` adds the rewards. A friend link is `/store?ref=CODE`.
- Money main Calc: each saved line has `extra`, the EGP taken off beyond the repeat/alumni offers the sheet already counts. The `calc-discounts` edge function returns verified totals per test as CSV; the sheet's "Website Discounts" tab reads it with IMPORTDATA and `Exam Calculator!J` subtracts it. Its key is `server_settings.calc_key`, never in git.
- Cart suggestion: `src/lib/suggest.js` + `SuggestAdd.jsx` offer the rest of a published bundle with the exact saving, or else one more module. Unfinished bookings: `save_my_cart()` keeps `cart_drafts`; admins see `unfinished_carts()` under Bookings.
- Off: the Google form, as described next.

Every "Buy" button links to `courses.buy_form_url`, which is a Google Form URL. Google Forms are grouped by the 5 subject/track combinations. No payment processing happens in the app.

## Home page news

`site_news` (migration 0046), edited in the admin portal → News. `src/lib/news.js` loads the live items (published and inside their dates, Cairo time); a signed-in student sees their own major first. The first item is also the line at the top (`NewsBar`), the rest turn in `NewsCarousel.jsx`. With no live item, the newest `level_free_revisions` row stands in. `news_opened()` and `news_signup()` count opens and new accounts per item. Visitors who tap an item sign up first and land on its page (`ProtectedRoute` passes `state.from` to `Login.jsx`).

## Visibility Controls

Visibility is controlled directly via the **Supabase Table Editor** — no code changes needed:

- `subject_visibility.is_visible` — toggle an entire subject/track on/off
- `courses.published` — show/hide a specific module
- `course_items.published` — show/hide a specific test/item

## Per-Subject Features

Each subject/track has two special features configured in Supabase:

1. **WhatsApp group popup** — `subject_visibility.whatsapp_group_url` — shown on every page visit for that subject/track (component: `WhatsAppGroupPopup.jsx`)
2. **Free revision video** — `courses.free_revision_youtube_url` — one free YouTube revision video slot per module, shown on the course detail page

## Routing & Pages

Routes are declared in `App.jsx`. `ProtectedRoute` wraps admin routes using `useAuth()`.

| Route | Page | Notes |
|-------|------|-------|
| `/` | `Home.jsx` | Landing page |
| `/store` | `Store.jsx` | Course catalog with subject/track filters |
| `/course/:id` | `CourseDetail.jsx` | Module detail, items, pricing, buy links |
| `/team` | `Team.jsx` | Team/instructor profiles |
| `/contact` | `Contact.jsx` | Contact form |
| `/login` | `Login.jsx` | Auth (Supabase) |
| `/my-modules` | `MyModules.jsx` | The student's own Drive folders, from `student_access` (filled by Make.com when a payment is verified) |
| `/admin-nexus` | `Admin.jsx` | Admin dashboard — students grouped by major |

## Signup & Profiles

Registration collects and stores these fields on the `profiles` table (populated by the `handle_new_user()` Supabase trigger):

- `name`
- `email` — must be `@gmail.com`
- `whatsapp_number`
- `is_returning_student`
- `referral_source`
- `high_school_system`
- `major_subject`
- `major_study_level`

## Admin Dashboard (`/admin-nexus`)

- Lists all registered students grouped by their `major_subject`
- Shows all signup profile fields per student
- Only accessible to users with `isAdmin === true`

## Lib Layer

| File | Responsibility |
|------|----------------|
| `src/lib/supabase.js` | Supabase client initialisation |
| `src/lib/auth.js` | Auth helpers, `pingActiveViewer()` |
| `src/lib/studyBuddy.js` | Claude API call (with mock fallback if no API key) |

### Hooks

| File | Responsibility |
|------|----------------|
| `src/hooks/useCatalog.js` | Fetches and shapes the full course catalog from Supabase (subjects → tracks → courses → items → bundles) |

## Key Components

| Component | Purpose |
|-----------|---------|
| `WhatsAppGroupPopup.jsx` | Per-subject WhatsApp group prompt, shown on every visit |
| `WhatsAppButton.jsx` | Floating WhatsApp support button |
| `WhatsAppTutorButton.jsx` | Floating Study Buddy / AI tutor button |
| `ParallaxBackground.jsx` | Decorative parallax effect on Home |
| `AnimatedCounter.jsx` | Animated stats counter |

## Study Buddy (AI tutor)

`src/lib/studyBuddy.js` calls the Claude API with a curriculum-aware prompt. Falls back gracefully to a mock response if `ANTHROPIC_API_KEY` is absent.

## Styling

Tailwind CSS v4 (configured via `@theme` directive in `src/index.css`, no separate `tailwind.config.*` file). Framer Motion handles page transitions and micro-animations.

## Environment Variables

Copy `.env.example` → `.env` and fill in:

```
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
ANTHROPIC_API_KEY          # for Study Buddy; optional — falls back to mock
VITE_WHATSAPP_NUMBER
VITE_SUPPORT_EMAIL
```

The following are **no longer needed** and should not be added:
- `VITE_PAYMOB_*` — payment processing removed
- `BUNNY_*` — video streaming removed

## Removed Systems (do not re-add)

The following were intentionally removed from the codebase:

| System | What was removed |
|--------|-----------------|
| **Wallet / points** | `WalletContext`, `WalletProvider`, `src/lib/wallet.js`, wallet UI components |
| **Video streaming** | Bunny.net integration, `BunnyVideoPlayer`, `src/lib/bunny.js`, `CourseViewer.jsx` |
| **Paymob payments** | `api/paymob.js`, `Checkout.jsx`, all client payment flow |
| **Student dashboard** | Student-facing `Dashboard.jsx`, `MyCourses.jsx` |
| **Custom Course Builder** | `SyllabusUploader`, `PlaylistBuilder`, `CustomCoursePlayer`, `src/lib/customCourse.js` |
| **Legacy lib files** | `src/lib/progress.js`, `src/lib/pricing.js`, `src/lib/courseCache.js` |

## Git Workflow

- Always commit and push directly to `main`
- Do **NOT** create pull requests or feature branches
- Push to **both** remotes (`vercel` → live Vercel site, `origin` → copy) on every commit

## Email confirmation at sign-up

New students type a code emailed to them (`CodeStep` in `Login.jsx`, `confirmEmail()` / `resendCode()` in `auth.js`). `handle_new_user()` makes the `profiles` row only once the email is confirmed (migration 0048). The email text is `supabase/templates/confirm-signup.html`, pasted into Supabase → Authentication → Emails. The on/off switch is "Confirm email" in Supabase; keep it off unless custom SMTP works, or nobody can sign up.

## Motion

`PageScene.jsx` puts the same picture in the heading of every other page (module, booking, sign-in, contact, team, policies, GPA). `src/lib/scenes.js` draws each major's moving picture on a canvas (circuit, nerve cells, molecules); `MajorScene.jsx` places one in any `position: relative` box (home hero, course cards, store). `StudentRoad.jsx` is the home page scroll story. Scenes stop off screen and stay still for visitors who ask for reduced motion.

## Forgotten password

`ResetStep` in `Login.jsx`, `sendResetCode()` / `resetPassword()` in `auth.js`. Email text: `supabase/templates/reset-password.html` (Supabase → Authentication → Emails → Reset password); it must show `{{ .Token }}`.

## Emails to students

Migration 0049 and the `send-emails` edge function. `module_interest` holds who asked to hear about a module (`NotifyList.jsx`, on the store and My modules); `claim_emails()` picks what is due: release notices 30 minutes after a module is published, and one reminder for a cart left a day. pg_cron calls the function every 15 minutes. Switches and counts: admin portal → Bookings → Waiting for a module. The Gmail app password is the edge function secret `GMAIL_APP_PASSWORD`.

## Personal notes

`personal_notes` (migration 0052) shows one short line with hearts at the top of the home page (`PersonalNote.jsx`) to one account only. RLS lets an account read only its own row. Rows are added in the Supabase dashboard, never in git.
