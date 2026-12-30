/**
 * Optional real-visitor speed measurement, built as one small file: /vitals.js.
 * A site owner adds it to their own page. It sends three numbers, the page address without its query, and whether the
 * screen is small. No cookies and nothing that identifies a visitor.
 */
import { onCLS, onINP, onLCP, type Metric } from 'web-vitals'

const script = document.currentScript as HTMLScriptElement | null
const optedOut = navigator.doNotTrack === '1' || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true

if (script?.src && !optedOut) {
  const endpoint = new URL('/api/vitals', script.dataset.api || script.src).href
  const device = matchMedia('(max-width: 767px)').matches ? 'mobile' : 'desktop'
  const page = location.origin + location.pathname
  const send = ({ name, value, id }: Metric) => { navigator.sendBeacon(endpoint, JSON.stringify({ page, device, metric: name, value, id })) }
  onINP(send)
  onLCP(send)
  onCLS(send)
}
