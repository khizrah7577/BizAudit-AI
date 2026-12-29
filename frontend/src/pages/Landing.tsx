import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Activity, Bot, Check, FileWarning, Gauge, Search, Smartphone } from 'lucide-react'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import Hero3D from '../components/Hero3D'
import UrlForm from '../components/UrlForm'

const FEATURES = [
  [Activity, 'Website Availability Checker', 'HTTP status, response time, redirects and connection errors.'],
  [Search, 'SEO Analysis', 'Titles, headings, canonical URL, Open Graph tags and links.'],
  [Gauge, 'Page Speed Analysis', 'Google PageSpeed results for mobile and desktop.'],
  [FileWarning, 'Missing Metadata Detection', 'Spot absent descriptions, alt text and social tags.'],
  [Smartphone, 'Mobile Usability Analysis', 'Viewport setup, mobile speed and tap target warnings.'],
  [Bot, 'AI Business Recommendations', 'Prioritised advice based on your actual audit data.'],
] as const
const TRUST = ['Website Performance Analysis', 'SEO Intelligence', 'Mobile Experience', 'AI Recommendations']
const STEPS = ['Enter your website URL', 'Our engine scans your website', 'AI analyses the results', 'Download your professional audit report']

const reveal = { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true }, transition: { duration: 0.5 } }
const wrap = 'mx-auto max-w-6xl px-4 py-20'

export default function Landing() {
  return (
    <div className="aurora">
      <Navbar />
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 lg:grid-cols-2">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="text-4xl font-bold leading-tight sm:text-6xl">Your Website Has Potential. <span className="bg-gradient-to-r from-violet-400 to-cyanx bg-clip-text text-transparent">Let's Unlock It.</span></h1>
            <p className="my-6 max-w-xl text-lg text-slate-400">Analyze your website, discover hidden problems, improve performance, and grow your business with AI-powered website intelligence.</p>
            <UrlForm />
          </motion.div>
          <Hero3D />
        </section>

        <section className="border-y border-white/10">
          <ul className="mx-auto grid max-w-6xl gap-4 px-4 py-6 sm:grid-cols-2 lg:grid-cols-4">
            {TRUST.map((t) => <li key={t} className="flex items-center gap-2 text-sm"><Check size={16} className="text-cyanx" />{t}</li>)}
          </ul>
        </section>

        <section id="features" className={wrap}>
          <h2 className="mb-10 text-3xl font-bold">Everything your audit covers</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([Icon, title, text], i) => (
              <motion.article key={title} {...reveal} transition={{ delay: i * 0.05 }} whileHover={{ y: -6 }} className="glass p-6 hover:border-violet-400/50">
                <Icon className="mb-4 text-violet-400" /><h3 className="mb-2 text-lg">{title}</h3><p className="text-sm text-slate-400">{text}</p>
              </motion.article>
            ))}
          </div>
        </section>

        <section id="how" className={wrap}>
          <h2 className="mb-10 text-3xl font-bold">How It Works</h2>
          <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => <motion.li key={s} {...reveal} className="glass p-6"><span className="font-display text-4xl text-cyanx/70">{i + 1}</span><p className="mt-3 text-white">{s}</p></motion.li>)}
          </ol>
        </section>

        <section id="pricing" className={wrap}>
          <h2 className="mb-3 text-3xl font-bold">Pricing</h2>
          <p className="mb-8 text-slate-400">There is one plan today. No payment details are collected.</p>
          <div className="glass max-w-sm p-8">
            <h3 className="text-lg">Free audit</h3><p className="my-3 font-display text-4xl text-white">$0</p>
            <ul className="mb-6 space-y-2 text-sm">{['Availability and SEO checks', 'Mobile and desktop speed', 'AI recommendations when enabled', 'PDF report'].map((x) => <li key={x} className="flex gap-2"><Check size={16} className="text-cyanx" />{x}</li>)}</ul>
            <Link to="/dashboard/new" className="btn-primary w-full">Start Your Free Audit</Link>
          </div>
        </section>

        <section id="about" className={wrap}>
          <h2 className="mb-4 text-3xl font-bold">About</h2>
          <p className="max-w-2xl text-slate-400">BizAudit AI checks a single page of your website, measures its speed with Google PageSpeed Insights and explains what to fix first. It does not visually inspect your layout in a browser, and SEO and mobile scores are our own rule-based estimates.</p>
        </section>

        <section className={wrap}>
          <motion.div {...reveal} className="glass bg-gradient-to-br from-violet-600/20 to-cyanx/5 p-10 text-center">
            <h2 className="mb-6 text-3xl font-bold">Ready to Discover What's Holding Your Website Back?</h2>
            <Link to="/dashboard/new" className="btn-primary">Start Your Free Audit</Link>
          </motion.div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
