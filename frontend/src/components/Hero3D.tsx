import { Component, lazy, Suspense, useState, type ReactNode } from 'react'

const Scene3D = lazy(() => import('./Scene3D'))

function canRender3D() {
  if (window.matchMedia('(prefers-reduced-motion: reduce), (max-width: 767px)').matches) return false
  if ((navigator.hardwareConcurrency ?? 4) < 4) return false
  try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false }
}

/** The same scene drawn flat, for phones, reduced motion and browsers without WebGL. */
const flat = (
  <svg viewBox="0 0 440 360" className="h-full w-full" aria-hidden="true">
    <rect x="66" y="58" width="310" height="230" rx="24" fill="#fffdf9" stroke="#e9e0d3" />
    <rect x="80" y="72" width="282" height="28" rx="14" fill="#cbb8f5" />
    <circle cx="98" cy="86" r="5" fill="#f7b3c4" /><circle cx="114" cy="86" r="5" fill="#fbc09a" /><circle cx="130" cy="86" r="5" fill="#a5cbf2" />
    <rect x="82" y="114" width="122" height="76" rx="14" fill="#f9d5de" /><circle cx="108" cy="140" r="11" fill="#fbc09a" />
    <path d="M222 126h104M222 146h78M222 164h92M84 212h110M84 230h88M84 248h64" stroke="#e3d9f8" strokeWidth="10" strokeLinecap="round" />
    <path d="M222 126h104" stroke="#7b5dd6" strokeWidth="10" strokeLinecap="round" />
    <rect x="226" y="226" width="22" height="42" rx="7" fill="#a5cbf2" /><rect x="256" y="206" width="22" height="62" rx="7" fill="#f7b3c4" /><rect x="286" y="216" width="22" height="52" rx="7" fill="#fbc09a" /><rect x="316" y="188" width="22" height="80" rx="7" fill="#7b5dd6" />
    <g className="drift"><path d="M94 304l26 26" stroke="#f7b3c4" strokeWidth="16" strokeLinecap="round" /><circle cx="68" cy="278" r="34" fill="#dcecff" fillOpacity=".75" stroke="#6246b8" strokeWidth="12" /></g>
    <g className="drift" style={{ animationDelay: '-3s' }}><circle cx="376" cy="66" r="42" fill="#fffdf9" stroke="#e9e0d3" /><path d="M356 84a28 28 0 1 1 40 0" fill="none" stroke="#a5cbf2" strokeWidth="10" strokeLinecap="round" /><path d="M356 84a28 28 0 0 1 20-47" fill="none" stroke="#fbc09a" strokeWidth="10" strokeLinecap="round" /></g>
  </svg>
)

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? flat : this.props.children }
}

export default function Hero3D() {
  const [use3D] = useState(canRender3D)
  return <div className="mx-auto h-[280px] w-full max-w-xl sm:h-[420px] lg:h-[520px] lg:max-w-none">{use3D ? <Boundary><Suspense fallback={flat}><Scene3D /></Suspense></Boundary> : flat}</div>
}
