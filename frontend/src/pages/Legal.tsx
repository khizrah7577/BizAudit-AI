import Navbar from '../components/Navbar'
import Footer from '../components/Footer'

const PAGES = {
  privacy: ['Privacy Policy', [
    'We store the website address you submit and the audit results. If you create an account, Supabase stores your email address and password hash.',
    'Our own servers load the page, follow some of its links and test it in a browser. The report can include contact details and a small screenshot that the page shows publicly. Cookie names are recorded, but never their values.',
    'Recommendations come from fixed rules on our server. The operator can switch on three extras: Google PageSpeed Insights receives the website address, OpenAI receives the scores, findings and a few facts from the page such as its title, and an n8n workflow receives an audit completion event.',
    'Website owners can add our optional speed script to their pages. It sends loading and response times, the page address without its query, and whether the screen is small. It sets no cookies, stores no IP address and skips visitors who asked not to be tracked. Measurements are deleted after about five weeks.',
    'Guest audit IDs are kept in your browser. Anyone who has a guest audit link can open that report.',
  ]],
  terms: ['Terms and Conditions', [
    'Only audit websites you own or have permission to test.',
    'Reports are automated guidance and may be incomplete or wrong. No ranking, traffic or revenue result is promised.',
    'The service may limit or refuse requests to protect itself and other users.',
  ]],
} as const

export default function Legal({ kind }: { kind: keyof typeof PAGES }) {
  const [title, paragraphs] = PAGES[kind]
  return (
    <div className="wash">
      <Navbar />
      <main className="mx-auto min-h-[60vh] max-w-2xl px-5 py-16">
        <h1 className="mb-7 text-5xl">{title}</h1>
        {paragraphs.map((p) => <p key={p} className="mb-4 text-lg text-muted">{p}</p>)}
        <p className="mt-8 rounded-2xl bg-peach p-4 text-sm">Template text for a demo project. Have it reviewed before real customers use the service.</p>
      </main>
      <Footer />
    </div>
  )
}
