import Navbar from '../components/Navbar'
import Footer from '../components/Footer'

const PAGES = {
  privacy: ['Privacy Policy', [
    'We store the website address you submit and the audit results. If you create an account, Supabase stores your email address and password hash.',
    'Audit data, including page titles and headings, is sent to Google PageSpeed Insights and OpenAI to produce your report. If the operator enables it, an audit completion event is sent to an n8n workflow.',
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
    <>
      <Navbar />
      <main className="mx-auto min-h-[60vh] max-w-2xl px-4 py-16">
        <h1 className="mb-6 text-3xl">{title}</h1>
        {paragraphs.map((p) => <p key={p} className="mb-4 text-slate-400">{p}</p>)}
        <p className="text-sm text-amber-300">Template text for a demo project. Have it reviewed before real customers use the service.</p>
      </main>
      <Footer />
    </>
  )
}
