import { Link } from 'react-router-dom'
import './LegalPage.css'

const copy = {
  terms: {
    title: 'Terms and Conditions',
    intro: 'Release draft — the service operator must review and complete this document before public launch.',
    sections: [
      ['Using Kharcha', 'Kharcha provides account-based tools to record expenses, organize categories, set budgets, view spending summaries, and prepare UPI payment intents. You are responsible for information you enter and for checking recipient details and payment amounts before continuing.'],
      ['Accounts and security', 'Keep your sign-in credentials private and use the sign-out control on shared devices. Contact the service operator if you believe someone has accessed your account. Account access may be limited when an account is inactive or unavailable.'],
      ['Payments', 'Kharcha may prepare a UPI payment handoff. Opening a payment app or reporting that you completed a payment does not confirm settlement. A payment is shown as verified only when the service receives a trusted provider confirmation. Check your bank or UPI app for the authoritative result.'],
      ['Acceptable use and availability', 'Use the service lawfully and do not attempt to access another person’s account or interfere with the service. Features may be unavailable during maintenance or due to external providers.'],
      ['Operator details and governing terms', 'Operator legal name, contact address, governing location, age requirements, dispute process, liability terms, and effective date require confirmation by the service owner before release.'],
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    intro: 'Release draft — the service operator must confirm the controller identity, contact channel, retention schedule, and applicable legal requirements before public launch.',
    sections: [
      ['Information used by the app', 'The app asks for account details such as name, email, and optional phone information. It also stores the financial information you submit, including expense records, categories, budgets, saved payees and UPI IDs, and payment attempt details. Support and privacy requests are associated with your account.'],
      ['How the information is used', 'The backend uses account information to authenticate you and provide the requested finance features, calculate summaries from your records, prepare payment intents, respond to support requests, and process export or account-deletion requests. Passwords are handled by Django’s password system; browser sign-in tokens are sent to the backend for verification.'],
      ['Providers and disclosure', 'Google Identity Services may be used when you choose Google sign-in. UPI payment handoff and confirmation may involve your chosen payment app and configured payment providers. The service owner must identify actual hosting, email, analytics, and payment providers and confirm their data handling before this policy is finalized.'],
      ['Storage, security, and retention', 'The app uses authenticated API requests and account-scoped backend records. This draft does not establish a retention period, hosting region, or a complete security description; the operator must supply and verify those details.'],
      ['Your requests', 'The backend provides account data export and delayed account deletion request flows. The app does not yet provide a complete privacy-request management screen. Contact the service operator to ask about access, correction, deletion, or other rights available under applicable law.'],
      ['Contact and effective date', 'Privacy contact details, operator/controller identity, jurisdiction-specific rights, children’s data terms, retention periods, and effective date must be supplied by the service owner before release.'],
    ],
  },
}

export default function LegalPage({ type }) {
  const page = copy[type]
  return <main className="legal-page">
    <article className="legal-card">
      <Link to="/signup" className="legal-back">Back to account creation</Link>
      <h1>{page.title}</h1>
      <p className="legal-draft">{page.intro}</p>
      {page.sections.map(([heading, content]) => <section key={heading}>
        <h2>{heading}</h2><p>{content}</p>
      </section>)}
      <footer><Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link></footer>
    </article>
  </main>
}
