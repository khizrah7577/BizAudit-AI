import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Accessibility, Check, FileDown, Image, Lock } from 'lucide-react'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import Hero3D from '../components/Hero3D'
import UrlForm from '../components/UrlForm'

const wrap = 'mx-auto max-w-6xl px-5 py-12 sm:py-16'

/** One card on the board. The drawings show what a check looks at; they are not audit results. */
function Pin({ tone, title, text, children, i }: { tone: string; title: string; text: string; children: ReactNode; i: number }) {
  return (
    <motion.article initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.5, delay: (i % 3) * 0.07, ease: 'easeOut' }} className="mb-5 break-inside-avoid">
      <div className="card group overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-lift">
        <div aria-hidden="true" className={`grid place-items-center overflow-hidden px-6 ${tone}`}>{children}</div>
        <div className="p-6"><h3 className="text-lg">{title}</h3><p className="mt-1.5 text-muted">{text}</p></div>
      </div>
    </motion.article>
  )
}

const bar = (w: string, c = 'bg-ink/10') => <span className={`block h-2.5 rounded-full ${c}`} style={{ width: w }} />

function Board() {
  return (
    <div className="gap-5 sm:columns-2 lg:columns-3">
      <Pin i={0} tone="bg-lavender py-10" title="Search listing" text="Title, description, headings, canonical address, indexing rules, sitemap and robots.txt.">
        <div className="w-full max-w-[260px] space-y-3 rounded-2xl bg-paper p-5 shadow-soft transition duration-300 group-hover:-rotate-1"><div className="flex items-center gap-2"><span className="h-6 w-6 rounded-full bg-peach" />{bar('45%')}</div>{bar('85%', 'bg-plum')}{bar('100%')}{bar('70%')}</div>
      </Pin>
      <Pin i={1} tone="bg-peach py-14" title="Real speed measurements" text="Google Lighthouse loads your page on mobile and desktop and reports Core Web Vitals.">
        <svg viewBox="0 0 200 116" className="w-52"><path d="M18 104a82 82 0 0 1 164 0" fill="none" stroke="#fffdf9" strokeWidth="18" strokeLinecap="round" /><path d="M18 104a82 82 0 0 1 123-71" fill="none" stroke="#6246b8" strokeWidth="18" strokeLinecap="round" /><path d="M100 104l31-50" stroke="#2b2733" strokeWidth="6" strokeLinecap="round" /><circle cx="100" cy="104" r="9" fill="#2b2733" /></svg>
      </Pin>
      <Pin i={2} tone="bg-sky pt-10" title="Mobile readiness" text="Viewport setup, tap target size, responsive images and speed on a phone.">
        <div className="h-48 w-32 space-y-2.5 rounded-t-[1.6rem] border-[6px] border-b-0 border-ink bg-paper p-3 transition duration-300 group-hover:translate-y-1.5"><span className="block h-16 rounded-xl bg-pink" />{bar('90%')}{bar('65%')}<span className="block h-7 rounded-full bg-plum" /></div>
      </Pin>
      <Pin i={3} tone="bg-pink py-9" title="Accessibility" text="Alt text, form labels, link names and page language, so everyone can use your site.">
        <Accessibility size={92} strokeWidth={1.4} className="transition duration-300 group-hover:scale-105" />
      </Pin>
      <Pin i={4} tone="bg-peach py-10" title="Is it online?" text="Response time, redirects and connection errors, checked first.">
        <div className="flex items-center gap-2">{['bg-plum', 'bg-paper', 'bg-paper'].map((c, n) => <span key={n} className="flex items-center gap-2">{n > 0 && <span className="h-1 w-8 rounded-full bg-ink/30" />}<span className={`h-11 w-11 rounded-2xl shadow-soft ${c}`} /></span>)}</div>
      </Pin>
      <Pin i={5} tone="bg-[#f3ead9] py-12" title="Security basics" text="HTTPS, insecure resources and the headers that protect your visitors.">
        <div className="w-full max-w-[240px] rounded-full bg-paper px-5 py-3.5 shadow-soft"><div className="flex items-center gap-3"><Lock size={18} className="shrink-0 text-plum" />{bar('75%')}</div></div>
      </Pin>
      <Pin i={6} tone="bg-lavender py-10" title="Social sharing" text="The tags that decide how your link looks in a chat or a feed.">
        <div className="w-44 rotate-2 overflow-hidden rounded-2xl bg-paper shadow-soft transition duration-300 group-hover:rotate-0"><div className="grid h-24 place-items-center bg-peach"><Image strokeWidth={1.5} /></div><div className="space-y-2 p-4">{bar('90%', 'bg-ink/70')}{bar('60%')}</div></div>
      </Pin>
      <Pin i={7} tone="bg-sky py-8" title="A report to pass on" text="Download everything as a PDF for your client, your developer or your files.">
        <FileDown size={72} strokeWidth={1.3} className="transition duration-300 group-hover:translate-y-1" />
      </Pin>
    </div>
  )
}

const STEPS = [
  ['Paste your address', 'One public page at a time. No account and no install.', 'bg-peach'],
  ['We measure it', 'We read the page, check its headers and ask Google Lighthouse to time it.', 'bg-pink'],
  ['You get a plan', 'Each problem comes with its priority, why it matters and how to fix it.', 'bg-lavender'],
]
const WEIGHTS = [['Performance', 30, 'bg-plum text-white'], ['SEO', 25, 'bg-lavender'], ['Mobile', 15, 'bg-pink'], ['Accessibility', 15, 'bg-peach'], ['Security', 15, 'bg-sky']] as const
const PLANS = [
  { name: 'Guest', price: 'Free', note: 'Just try it', tone: 'bg-paper', items: ['All checks', 'Prioritised action plan', 'PDF report', 'Recent audits kept in this browser'], to: '/dashboard/new', cta: 'Audit my site', primary: false },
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
          <h2 className="mb-10 max-w-2xl text-4xl sm:text-5xl">Everything a visitor or a search engine would notice</h2>
          <Board />
        </section>

        <section id="how" className={wrap}>
          <h2 className="mb-10 text-4xl sm:text-5xl">From address to action plan</h2>
          <ol className="grid gap-5 md:grid-cols-3">
            {STEPS.map(([title, text, tone], i) => (
              <motion.li key={title} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1, duration: 0.5 }} className={`rounded-pin p-7 ${tone}`}>
                <span className="font-display text-5xl">{i + 1}</span><h3 className="mt-10 text-xl">{title}</h3><p className="mt-1.5 text-ink/75">{text}</p>
              </motion.li>
            ))}
          </ol>
        </section>

        <section id="scoring" className={wrap}>
          <div className="card grid gap-10 p-7 sm:p-12 lg:grid-cols-[1fr_1.35fr] lg:items-center">
            <div>
              <h2 className="text-4xl">A score you can check</h2>
              <p className="mt-4 text-muted">Fixed, published rules decide every finding, so the same page always gets the same advice. Speed numbers come from Google. If something can’t be measured, we say so and leave it out of the score.</p>
            </div>
            <div>
              <div className="flex h-24 gap-1.5" role="img" aria-label={WEIGHTS.map(([n, w]) => `${n} ${w}%`).join(', ')}>
                {WEIGHTS.map(([name, w, tone], i) => <motion.div key={name} initial={{ scaleY: 0.15 }} whileInView={{ scaleY: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.07, duration: 0.5, ease: 'easeOut' }} style={{ flexGrow: w, flexBasis: 0 }} className={`grid origin-bottom place-items-center rounded-2xl text-sm font-bold sm:text-lg ${tone}`}>{w}%</motion.div>)}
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
