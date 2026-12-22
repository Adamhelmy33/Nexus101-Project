/* ═══════════════════════════════════════════════
   Sign-up checks: Gmail address and WhatsApp number
   ═══════════════════════════════════════════════
   The database runs the same rules (migration 0040, nexus_check_gmail and
   nexus_normalise_phone), so a sign-up that skips this page is refused too.
   Keep the two in step if you change either.
*/

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩'
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹'

/* Turns Arabic-Indic and Persian digits into 0-9. */
export function toLatinDigits(value) {
  return String(value ?? '').replace(/[٠-٩۰-۹]/g, ch => {
    const i = ARABIC_DIGITS.indexOf(ch)
    return String(i >= 0 ? i : PERSIAN_DIGITS.indexOf(ch))
  })
}

/* Returns { ok, email, error }. email is lower case, trimmed, and
   @googlemail.com becomes @gmail.com (same mailbox). */
export function checkGmail(raw) {
  let email = String(raw ?? '').trim().toLowerCase()
  if (!email) return { ok: false, error: 'Please enter your Gmail address.' }
  if (email.endsWith('@googlemail.com')) email = email.replace(/@googlemail\.com$/, '@gmail.com')
  if (!email.endsWith('@gmail.com'))
    return { ok: false, error: 'Please use a Gmail address (ending in @gmail.com). University and other emails are not accepted.' }

  const local = email.slice(0, -'@gmail.com'.length)
  if (local.includes('+'))
    return { ok: false, error: 'Please use your Gmail address without the "+" part.' }
  if (!/^[a-z0-9.]+$/.test(local))
    return { ok: false, error: 'This is not a valid Gmail address. Gmail addresses use only letters, numbers and dots.' }
  if (/^\.|\.$|\.\./.test(local))
    return { ok: false, error: 'This is not a valid Gmail address. Check the dots in it.' }
  const letters = local.replace(/\./g, '').length
  if (letters < 6 || letters > 30)
    return { ok: false, error: 'This is not a valid Gmail address. Gmail usernames are 6 to 30 characters long.' }
  return { ok: true, email }
}

/* Returns { ok, phone, error }.
   Egyptian mobiles (010, 011, 012, 015) are saved as 01XXXXXXXXX, whether the
   student types 010..., +2010..., 002010..., 2010... or Arabic digits.
   Numbers outside Egypt must start with + or 00 and the country code, and are
   saved as +<digits>. */
export function normalisePhone(raw) {
  const typed = toLatinDigits(raw).trim()
  if (!typed) return { ok: false, error: 'Please enter your WhatsApp number.' }
  if (!/^[+\d\s\-().]+$/.test(typed))
    return { ok: false, error: 'Your WhatsApp number can only have numbers (and + at the start).' }

  const international = typed.startsWith('+') || typed.startsWith('00')
  const digits = typed.replace(/\D/g, '').replace(/^00/, '')

  const egypt = digits.match(/^(?:20)?0?(1[0125]\d{8})$/)
  if (egypt && (!international || digits.startsWith('20')))
    return { ok: true, phone: '0' + egypt[1] }

  if (international && !digits.startsWith('20') && /^[1-9]\d{7,14}$/.test(digits) && !/^(\d)\1+$/.test(digits))
    return { ok: true, phone: '+' + digits }

  if (international && digits.startsWith('20'))
    return { ok: false, error: 'This Egyptian number is not right. Egyptian mobiles have 11 digits and start with 010, 011, 012 or 015.' }
  return { ok: false, error: 'Please enter a correct WhatsApp number: 11 digits starting with 010, 011, 012 or 015. If your number is not Egyptian, start with + and your country code.' }
}
