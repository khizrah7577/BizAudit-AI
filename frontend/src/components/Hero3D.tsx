import { Component, lazy, Suspense, useState, type ReactNode } from 'react'
import { Gauge, Search, Smartphone } from 'lucide-react'

const Scene3D = lazy(() => import('./Scene3D'))

function canRender3D() {
  if (typeof window === 'undefined') return false
  if (window.matchMedia('(prefers-reduced-motion: reduce), (max-width: 767px)').matches) return false
  if ((navigator.hardwareConcurrency ?? 4) < 4) return false
  try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false }
}

const fallback = (
  <div className="absolute inset-0 grid place-items-center" aria-hidden="true">
    <div className="orbit absolute h-64 w-64 rounded-full border border-dashed border-violet-400/40" />
    <div className="flex h-40 items-end gap-3">
      {[45, 70, 55, 90, 100].map((h, i) => <span key={i} style={{ height: `${h}%` }} className="w-7 rounded-t-lg bg-gradient-to-t from-violet-700 to-cyanx/80" />)}
    </div>
  </div>
)

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? fallback : this.props.children }
}

const CARDS = [
  { Icon: Search, label: 'SEO score', note: 'Titles, headings, tags', pos: 'left-0 top-6', delay: '0s' },
  { Icon: Gauge, label: 'Performance', note: 'Core Web Vitals', pos: 'right-0 top-24', delay: '-2s' },
  { Icon: Smartphone, label: 'Mobile', note: 'Viewport and tap targets', pos: 'bottom-4 left-6', delay: '-4s' },
]

export default function Hero3D() {
  const [use3D] = useState(canRender3D)
  return (
    <div className="relative mx-auto h-[360px] w-full max-w-lg sm:h-[440px]">
      {use3D ? <Boundary><Suspense fallback={fallback}><Scene3D /></Suspense></Boundary> : fallback}
      {CARDS.map(({ Icon, label, note, pos, delay }) => (
        <div key={label} style={{ animationDelay: delay }} className={`float glass absolute ${pos} flex items-center gap-3 px-4 py-3`}>
          <Icon size={18} className="text-cyanx" />
          <div><p className="text-sm font-semibold text-white">{label}</p><p className="text-xs text-slate-400">{note}</p></div>
        </div>
      ))}
    </div>
  )
}
