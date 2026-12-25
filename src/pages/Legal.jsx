import { Link, useLocation } from 'react-router-dom'
import { Mail, Phone, MapPin, FileText, ShieldCheck, RotateCcw } from 'lucide-react'
import PageHead from '../components/PageScene'
import { SUPPORT_EMAIL, WHATSAPP_NUMBER } from '../data/constants'

/* Privacy policy, terms and refund policy.
   The terms and the refund rules come from the Nexus 101 "Terms and Conditions" document
   (last updated 3 September 2026). The privacy policy describes what this website actually
   collects. These pages are templates written in good faith, not legal advice. */

const PAGES = {
  '/privacy': {
    icon: ShieldCheck,
    title: 'Privacy Policy',
    updated: '22 December 2026',
    intro: 'This page explains what personal data Nexus 101 collects on this website, why we collect it, who can see it and how you can ask us to change or delete it. We wrote it with Egypt\'s Personal Data Protection Law (Law No. 151 of 2020) in mind.',
    sections: [
      {
        h: '1. What we collect',
        items: [
          'When you create an account: your name, Gmail address, password, WhatsApp number, your major and year, whether you studied with us before, your high school system and how you heard about Nexus 101. Your password is stored encrypted by our database provider and we never see it.',
          'When you use the site: the time you were last active, so our team can see who is online, and the modules you ordered.',
          'When you put something in the cart while signed in, and when you check out: the modules you picked, the total, and your name, email and WhatsApp number from your account, so we can match your order. If you leave a booking unfinished, we may send you a WhatsApp message or one email reminder to offer help. If you ask to be told when a module is out, we keep that choice and email you once when it is. Every such email has a link that stops them. Emptying your cart removes it from our list.',
          'When you book on the website: how you paid, the phone number or account name you paid from, and your payment receipt, so we can confirm the payment.',
          'When you contact us: the name, email, phone number and message you choose to send.',
          'When you open our course files in Google Drive: our team can see the view and download activity on those files.',
        ],
      },
      {
        h: '2. Why we use it',
        items: [
          'To create and run your account and show you the store for your own major and year.',
          'To confirm your orders, give you access to what you bought and contact you about it on WhatsApp or email.',
          'To answer your questions and give you support.',
          'To understand which majors we serve and how students find us, so we can plan new modules.',
        ],
        note: 'We do not sell your data and we do not use it for advertising.',
      },
      {
        h: '3. Who can see it',
        items: [
          'The Nexus 101 team members who run accounts and orders.',
          'The services that run the website for us: Supabase (our database, sign-in and payment receipts), Make (sends your booking to our records), Vercel (website hosting) and Google (order forms, booking records and website fonts). Their servers may be outside Egypt.',
          'WhatsApp and Gmail, when we message you there.',
          'Public authorities, only if the law requires it.',
        ],
      },
      {
        h: '4. Cookies and browser storage',
        items: [
          'We do not use advertising or tracking cookies, and we do not run analytics tools on this site.',
          'Your browser keeps a few things on your own device so the site works: your sign-in, a copy of your cart and the marks you type into the GPA calculator. Clearing your browser data removes them.',
          'Website fonts load from Google Fonts, which receives your IP address the way any website request does.',
        ],
      },
      {
        h: '5. How long we keep it',
        items: [
          'We keep your account data while your account is open. Order records are kept as long as we need them for our accounts and to answer questions about past orders.',
          'If you ask us to delete your account, we delete your personal data unless we must keep part of it by law.',
        ],
      },
      {
        h: '6. Your rights',
        items: [
          'You can ask to see the data we hold about you, to correct it, or to delete it.',
          'You can withdraw your consent at any time. If you do, we close your account.',
          'To do any of this, message us on WhatsApp or email us from the Gmail address on your account. We reply as soon as we can.',
        ],
      },
      {
        h: '7. Keeping it safe',
        items: [
          'Your data is stored with access rules so that each student can only see their own account, and only Nexus 101 admins can see student lists and orders. No system is perfectly secure, so please use a strong password and do not share your account.',
        ],
      },
      {
        h: '8. Changes to this policy',
        items: [
          'If we change this policy, we will update the date at the top of this page. If the change is important, we will tell you on the site or on WhatsApp.',
        ],
      },
    ],
  },

  '/terms': {
    icon: FileText,
    title: 'Terms and Conditions',
    updated: '19 December 2026',
    intro: 'Please read these Terms and Conditions carefully before enrolling in any Nexus 101 course. By purchasing and accessing our courses, you agree to be bound by these Terms. If you disagree with any part of these terms, you may not access or use the course materials.',
    sections: [
      {
        h: '1. Refund Policy (Strict Non-Refundable Policy)',
        items: [
          'Final Sale: As our courses provide immediate access to proprietary digital content, all sales are final and non-refundable.',
          'No Exceptions: By finalizing your purchase, you waive any right to a refund, exchange, or cancellation, regardless of personal circumstances, academic standing, or technical limitations, except in cases of verified, unfulfilled technical delivery failures on the part of Nexus 101.',
          'Payment Disputes: Any unauthorized "chargebacks" or payment disputes will result in an immediate and permanent ban from all current and future Nexus 101 materials.',
        ],
        link: { to: '/refund-policy', label: 'Read the full Refund Policy' },
      },
      {
        h: '2. License and Access (Single-User Only)',
        items: [
          'One User, One Account: Your purchase grants a limited, non-exclusive, non-transferable license to one individual only.',
          'Security Monitoring: Our course files are shared through Google Drive, where our team can see who views and downloads each file. If suspicious or high-risk activity is detected, Nexus 101 reserves the right to temporarily suspend or permanently lock accounts pending review.',
          'Device Limitation: You are responsible for maintaining the confidentiality of your account. Sharing login credentials with friends, classmates, or groups is strictly prohibited.',
        ],
      },
      {
        h: '3. Access Duration & Termination',
        items: [
          'Course Expiration: Access to all course materials, including videos, PDFs, and assignments, is temporary.',
          'Fixed End Date: Access will be automatically revoked and removed immediately following the conclusion of the specific academic examination (the "Test") for which the course was designed.',
          'No Post-Exam Access: Once the exact test date has passed, the license expires, and the user will no longer have permission to view or stream the content.',
        ],
      },
      {
        h: '4. Intellectual Property & Content Security',
        items: [
          'Ownership: All course materials are the exclusive intellectual property of Nexus 101.',
          'No Downloading: Downloading, ripping, or recording video files is strictly prohibited. Download activity on our files is visible to our team in Google Drive.',
          'No Distribution: You may not copy, reproduce, or distribute content in any format (Cloud storage, social media, private chats, or physical drives).',
          'Leak Tracing: If leaked content is found, the view and download records in Google Drive will be used to trace the source for legal action.',
        ],
      },
      {
        h: '5. Educational Disclaimer & Limitation of Liability',
        items: [
          'No Guarantees: Nexus 101 provides educational resources "as is." While we strive for excellence, we do not guarantee specific academic grades or exam results.',
          'Technical Responsibility: You are responsible for ensuring your hardware and internet connection meet requirements. Nexus 101 is not liable for buffering or access issues caused by local internet service.',
          'Liability Cap: Nexus 101\'s total liability for any claim shall not exceed the total amount paid by the user for the course.',
        ],
      },
      {
        h: '6. Violation and Termination',
        items: [
          'Immediate Ban: Any violation of Intellectual Property (Section 4) or License terms (Section 2) will result in immediate termination of access without notice or refund.',
          'Legal Action: Nexus 101 reserves the right to pursue legal action for damages and copyright infringement in cases of mass distribution or piracy.',
        ],
      },
      {
        h: '7. Code of Conduct',
        items: [
          'Respectful Environment: Harassment, hate speech, or spamming in comments or group chats will result in immediate removal from the course without a refund.',
        ],
      },
      {
        h: '8. Governing Law',
        items: [
          'Jurisdiction: These terms shall be governed by and construed in accordance with the laws of the Arab Republic of Egypt. Any disputes arising under or in connection with these terms shall be settled exclusively in the local courts of Cairo, Egypt.',
        ],
      },
      {
        h: '9. Contact & Support',
        items: [
          'If you have any questions regarding these Terms and Conditions, or if you encounter any technical delivery issues upon purchase, please reach out to the Nexus 101 support team through our official communication channels listed below.',
        ],
      },
    ],
  },

  '/refund-policy': {
    icon: RotateCcw,
    title: 'Refund Policy',
    updated: '3 September 2026',
    intro: 'This policy comes from Section 1 of our Terms and Conditions. Please read it before you check out.',
    sections: [
      {
        h: 'All sales are final',
        items: [
          'Our courses give you immediate access to digital content, so every sale is final and non-refundable.',
          'Once you finalize a purchase, you cannot get a refund, exchange or cancellation, whatever your personal circumstances, academic standing or technical limits.',
        ],
      },
      {
        h: 'The one exception',
        items: [
          'If you paid and Nexus 101 failed to deliver what you bought because of a technical failure on our side, and we confirm it, you can get a refund.',
          'To report a problem, message us on WhatsApp or email us with your name, the Gmail address on your account and the modules you ordered.',
        ],
      },
      {
        h: 'When access ends without a refund',
        items: [
          'Chargebacks or payment disputes you raise without our agreement lead to a permanent ban from all Nexus 101 materials.',
          'Breaking the license or intellectual property rules (sharing your account or passing on our content) ends your access without a refund.',
          'Harassment, hate speech or spam in our groups leads to removal from the course without a refund.',
        ],
      },
    ],
  },
}

export default function Legal() {
  const { pathname } = useLocation()
  const page = PAGES[pathname] || PAGES['/privacy']
  const Icon = page.icon

  return (
    <div className="min-h-screen pb-20" style={{ background: '#f8faff' }}>
      <PageHead>
        <div className="flex items-center gap-3 mb-3">
          <span className="w-11 h-11 rounded-xl flex items-center justify-center text-white" style={{ background: '#0047AB' }}>
            <Icon className="w-5 h-5" />
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-white" style={{ fontFamily: 'Playfair Display, serif' }}>
            {page.title}
          </h1>
        </div>
        <p className="text-xs text-white/75">Last updated: {page.updated}</p>
      </PageHead>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-8">

        <nav className="flex flex-wrap gap-2 mb-8" aria-label="Legal pages">
          {Object.entries(PAGES).map(([to, p]) => (
            <Link key={to} to={to}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${to === pathname
                ? 'bg-primary text-white border-primary' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}>
              {p.title}
            </Link>
          ))}
        </nav>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8 space-y-7">
          <p className="text-sm text-gray-700 leading-relaxed">{page.intro}</p>

          {page.sections.map(s => (
            <section key={s.h}>
              <h2 className="text-lg font-bold text-gray-900 mb-2.5">{s.h}</h2>
              <ul className="space-y-2 list-disc pl-5 text-sm text-gray-700 leading-relaxed">
                {s.items.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
              {s.note && <p className="text-sm text-gray-700 mt-2.5">{s.note}</p>}
              {s.link && (
                <Link to={s.link.to} className="inline-block mt-2.5 text-sm font-semibold text-primary hover:underline">
                  {s.link.label}
                </Link>
              )}
            </section>
          ))}

          <section className="rounded-xl p-5" style={{ background: '#f8faff', border: '1px solid #e2ecf9' }}>
            <h2 className="text-lg font-bold text-gray-900 mb-3">Contact us</h2>
            <p className="text-sm text-gray-700 mb-3">Nexus 101 is a peer-education service for university students, based in Cairo, Egypt.</p>
            <div className="flex flex-col gap-2 text-sm">
              <a href={`mailto:${SUPPORT_EMAIL}`} className="flex items-center gap-2 text-primary hover:underline">
                <Mail className="w-4 h-4" /> {SUPPORT_EMAIL}
              </a>
              <a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-primary hover:underline">
                <Phone className="w-4 h-4" /> +{WHATSAPP_NUMBER} (WhatsApp)
              </a>
              <span className="flex items-center gap-2 text-gray-600"><MapPin className="w-4 h-4" /> Cairo, Egypt</span>
            </div>
          </section>
        </div>

        <p className="text-xs text-gray-400 mt-6 leading-relaxed">
          Nexus 101 is an independent service and is not part of, or endorsed by, the University of Hertfordshire or any other university.
        </p>
      </div>
    </div>
  )
}
