import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Check, RotateCw } from 'lucide-react'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import Hero3D from '../components/Hero3D'
import UrlForm from '../components/UrlForm'
import Clay from '../components/Clay'
import FlipCard from '../components/FlipCard'
import { CARDS } from '../lib/cards'

const wrap = 'mx-auto max-w-6xl px-5 py-12 sm:py-16'

/** The same cards as in a report, without scores: these only explain what gets checked. */
function Board() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {CARDS.map((c, i) => (
        <motion.div key={c.key} initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.5, delay: (i % 4) * 0.07, ease: 'easeOut' }}>
          <FlipCard label={c.name} tone={c.tone} className="!h-[21rem]"
            front={<><span className="float block"><Clay name={c.key} color={c.solid} size={104} /></span><span className="mt-auto block pt-5 font-display text-[1.65rem] leading-tight">{c.name}</span><span className="mt-2 block text-[.95rem] leading-snug text-ink/80">{c.blurb}</span><span className="mt-4 flex items-center gap-1.5 text-sm font-semibold"><RotateCw size={14} aria-hidden="true" />See what we check</span></>}
            back={<><h3 className="font-display text-2xl font-normal">{c.name}</h3><ul className="mt-4 space-y-3">{c.checks.map((x) => <li key={x} className="flex items-start gap-2.5"><Check size={18} className="mt-0.5 shrink-0" style={{ color: c.solid }} aria-hidden="true" />{x}</li>)}</ul></>} />
        </motion.div>
      ))}
    </div>
  )
}

const STEPS = [
  ['Paste your address', 'One public page at a time. No account and no install.', 'bg-gradient-to-br from-[#ffd45c] to-[#fff1bd]'],
  ['We measure it', 'We read the page, follow its links and load it in a real browser, as a phone and as a computer.', 'bg-gradient-to-br from-[#ffa6c4] to-[#ffdfe9]'],
  ['You get a plan', 'Each problem comes with its priority, why it matters and how to fix it.', 'bg-gradient-to-br from-[#93caff] to-[#dceeff]'],
]
const WEIGHTS = [['Performance', 25, 'bg-[#ffd45c]'], ['SEO', 20, 'bg-[#ffbf94]'], ['Mobile', 15, 'bg-[#93caff]'], ['Security', 15, 'bg-[#8adfb9]'], ['Accessibility', 15, 'bg-[#ffa6c4]'], ['Business', 5, 'bg-[#ff9f8c]'], ['Content', 5, 'bg-[#83dbde]']] as const
const PLANS = [
  { name: 'Guest', price: 'Free', note: 'Just try it', tone: 'bg-paper', items: ['All eight cards', 'Prioritised action plan', 'PDF report', 'Recent audits kept in this browser'], to: '/dashboard/new', cta: 'Audit my site', primary: false },
  { name: 'Account', price: 'Free', note: 'Keep your history', tone: 'bg-gradient-to-br from-lavender via-lavender to-pink', items: ['Everything in Guest', 'Audits private to you', 'History on all your devices'], to: '/login', cta: 'Create an account', primary: true },
]

export default function Landing() {
  return (
    <div className="wash">
      <Navbar />
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-6 px-5 pb-14 pt-12 lg:grid-cols-[1.02fr_1fr] lg:pb-20 lg:pt-10">
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: 'easeOut' }}>
            <h1 className="text-[2.75rem] leading-[1.04] sm:text-6xl lg:text-[4.4rem]">Your website has potential. Let’s unlock it.</h1>
            <p className="mb-8 mt-6 max-w-lg text-lg leading-relaxed text-muted">Find out what is slowing your site down or hiding it from search, and get a clear list of what to fix first.</p>
            <UrlForm />
            <p className="ml-5 mt-4 text-sm text-muted">Free, with no account needed.</p>
          </motion.div>
          <Hero3D />
        </section>

        <section id="features" className={wrap}>
          <h2 className="mb-10 max-w-2xl text-4xl sm:text-5xl">Eight cards tell you how your site is doing</h2>
          <Board />
        </section>

        <section id="how" className={wrap}>
          <h2 className="mb-10 text-4xl sm:text-5xl">From address to action plan</h2>
          <ol className="grid gap-5 md:grid-cols-3">
            {STEPS.map(([title, text, tone], i) => (
              <motion.li key={title} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1, duration: 0.5 }} className={`rounded-pin border border-white/70 p-7 shadow-soft ${tone}`}>
                <span className="font-display text-5xl">{i + 1}</span><h3 className="mt-10 text-xl">{title}</h3><p className="mt-1.5 text-ink/75">{text}</p>
              </motion.li>
            ))}
          </ol>
        </section>

        <section id="scoring" className={wrap}>
          <div className="card grid gap-10 p-7 sm:p-12 lg:grid-cols-[1fr_1.35fr] lg:items-center">
            <div>
              <h2 className="text-4xl">A score you can check</h2>
              <p className="mt-4 text-muted">Fixed, published rules decide every finding, so the same page always gets the same advice. Speed is measured with Google’s open-source Lighthouse, running on our own server. If something can’t be measured, we say so and leave it out of the score.</p>
            </div>
            <div>
              <div className="flex h-24 gap-1.5" role="img" aria-label={WEIGHTS.map(([n, w]) => `${n} ${w}%`).join(', ')}>
                {WEIGHTS.map(([name, w, tone], i) => <motion.div key={name} initial={{ scaleY: 0.15 }} whileInView={{ scaleY: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.07, duration: 0.5, ease: 'easeOut' }} style={{ flexGrow: w, flexBasis: 0 }} className={`grid origin-bottom min-w-0 place-items-center rounded-xl text-xs font-bold sm:rounded-2xl sm:text-base ${tone}`}>{w}%</motion.div>)}
              </div>
              <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">{WEIGHTS.map(([name, , tone]) => <li key={name} className="flex items-center gap-2"><span className={`h-3 w-3 rounded-full ${tone}`} />{name}</li>)}</ul>
            </div>
          </div>
        </section>

        <section id="pricing" className={wrap}>
          <h2 className="text-4xl sm:text-5xl">Free, both ways</h2>
          <p className="mb-10 mt-3 text-lg text-muted">There is no paid plan, and we never ask for payment details.</p>
          <div className="grid gap-5 md:grid-cols-2">
            {PLANS.map((p) => (
              <div key={p.name} className={`flex flex-col rounded-[2.25rem] border border-line/70 p-8 shadow-soft sm:p-10 ${p.tone}`}>
                <h3 className="text-lg">{p.name}</h3><p className="mt-5 font-display text-6xl">{p.price}</p><p className="mt-1 text-ink/70">{p.note}</p>
                <ul className="mb-9 mt-7 flex-1 space-y-3">{p.items.map((x) => <li key={x} className="flex items-start gap-3"><Check size={19} className="mt-0.5 shrink-0 text-plum" />{x}</li>)}</ul>
                <Link to={p.to} className={p.primary ? 'btn-primary' : 'btn-ghost'}>{p.cta}</Link>
              </div>
            ))}
          </div>
        </section>

        <section className={`${wrap} text-center`}>
          <h2 className="mx-auto max-w-3xl text-4xl sm:text-6xl">What is holding your website back?</h2>
          <div className="mx-auto mt-9 flex max-w-xl justify-center text-left"><UrlForm /></div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
