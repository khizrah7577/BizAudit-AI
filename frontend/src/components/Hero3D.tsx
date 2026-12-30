import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'

const Scene3D = lazy(() => import('./Scene3D'))

function canRender3D() {
  if (window.matchMedia('(prefers-reduced-motion: reduce), (max-width: 767px)').matches) return false
  if ((navigator.hardwareConcurrency ?? 4) < 4) return false
  try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false }
}

/** The same scene drawn flat, for phones, reduced motion and browsers without WebGL. */
const flat = (
  <svg viewBox="0 0 440 360" className="h-full w-full" aria-hidden="true">
    <g className="drift">
      <g transform="rotate(-6 220 100)">
        <rect x="112" y="18" width="216" height="166" rx="20" fill="#e9dcf7" /><rect x="108" y="12" width="216" height="166" rx="20" fill="#fffaf3" />
        <rect x="118" y="22" width="196" height="24" rx="12" fill="#7b5dd6" /><circle cx="132" cy="34" r="4" fill="#ffa6c4" /><circle cx="145" cy="34" r="4" fill="#ffd45c" /><circle cx="158" cy="34" r="4" fill="#8adfb9" />
        <rect x="120" y="56" width="90" height="62" rx="11" fill="#ffbf94" /><circle cx="141" cy="77" r="10" fill="#ffd45c" /><rect x="152" y="92" width="48" height="15" rx="7.5" fill="#ffa6c4" />
        <path d="M225 64h76" stroke="#7b5dd6" strokeWidth="10" strokeLinecap="round" /><path d="M225 84h58M225 104h68" stroke="#eadff8" strokeWidth="10" strokeLinecap="round" />
        <rect x="120" y="128" width="57" height="38" rx="10" fill="#93caff" /><rect x="187" y="128" width="57" height="38" rx="10" fill="#8adfb9" /><rect x="254" y="128" width="57" height="38" rx="10" fill="#ffa6c4" />
      </g>
    </g>
    <g className="drift" style={{ animationDelay: '-2s' }}><circle cx="196" cy="196" r="6" fill="#7b5dd6" /><circle cx="214" cy="212" r="7" fill="#4da3f5" /><circle cx="238" cy="200" r="8" fill="#f0624a" /><circle cx="224" cy="232" r="6" fill="#ff8f4d" /><circle cx="206" cy="246" r="7" fill="#35b881" /><circle cx="244" cy="240" r="8" fill="#22aab1" /><circle cx="220" cy="262" r="6" fill="#ffc42e" /><circle cx="236" cy="272" r="7" fill="#f7628f" /></g>
    <circle cx="170" cy="338" r="7.6" fill="#7b5dd6" /><circle cx="184" cy="338" r="7.6" fill="#f7628f" /><circle cx="199" cy="338" r="7.6" fill="#ffc42e" /><circle cx="214" cy="338" r="7.6" fill="#22aab1" /><circle cx="228" cy="338" r="7.6" fill="#35b881" /><circle cx="242" cy="338" r="7.6" fill="#ff8f4d" /><circle cx="257" cy="338" r="7.6" fill="#f0624a" /><circle cx="272" cy="338" r="7.6" fill="#4da3f5" /><circle cx="177" cy="326" r="7.6" fill="#ff8f4d" /><circle cx="192" cy="326" r="7.6" fill="#f0624a" /><circle cx="206" cy="326" r="7.6" fill="#4da3f5" /><circle cx="220" cy="326" r="7.6" fill="#7b5dd6" /><circle cx="235" cy="326" r="7.6" fill="#f7628f" /><circle cx="250" cy="326" r="7.6" fill="#ffc42e" /><circle cx="264" cy="326" r="7.6" fill="#22aab1" /><circle cx="170" cy="313" r="7.6" fill="#f7628f" /><circle cx="184" cy="313" r="7.6" fill="#ffc42e" /><circle cx="199" cy="313" r="7.6" fill="#22aab1" /><circle cx="214" cy="313" r="7.6" fill="#35b881" /><circle cx="228" cy="313" r="7.6" fill="#ff8f4d" /><circle cx="242" cy="313" r="7.6" fill="#f0624a" /><circle cx="257" cy="313" r="7.6" fill="#4da3f5" /><circle cx="272" cy="313" r="7.6" fill="#7b5dd6" /><circle cx="177" cy="300" r="7.6" fill="#f0624a" /><circle cx="192" cy="300" r="7.6" fill="#4da3f5" /><circle cx="206" cy="300" r="7.6" fill="#7b5dd6" /><circle cx="220" cy="300" r="7.6" fill="#f7628f" /><circle cx="235" cy="300" r="7.6" fill="#ffc42e" /><circle cx="250" cy="300" r="7.6" fill="#22aab1" /><circle cx="264" cy="300" r="7.6" fill="#35b881" />
    <path d="M154 246v88a16 16 0 0 0 16 16h100a16 16 0 0 0 16-16v-88z" fill="#e4f2ff" fillOpacity=".38" stroke="#fff" strokeWidth="3" /><rect x="152" y="262" width="136" height="15" fill="#7b5dd6" fillOpacity=".9" /><ellipse cx="220" cy="246" rx="66" ry="7" fill="none" stroke="#fff" strokeWidth="4" />
  </svg>
)

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? flat : this.props.children }
}

export default function Hero3D() {
  const [use3D, setUse3D] = useState(false)
  useEffect(() => {
    if (!canRender3D()) return
    // The drawing shows first; the 3D version loads once the page is ready to use.
    const start = () => setUse3D(true)
    if (!('requestIdleCallback' in window)) { const t = setTimeout(start, 600); return () => clearTimeout(t) }
    const id = requestIdleCallback(start, { timeout: 2500 })
    return () => cancelIdleCallback(id)
  }, [])
  return <div className="mx-auto h-[300px] w-full max-w-xl sm:h-[420px] lg:h-[600px] lg:max-w-none">{use3D ? <Boundary><Suspense fallback={flat}><Scene3D /></Suspense></Boundary> : flat}</div>
}
