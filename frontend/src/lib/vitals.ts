import type { Metrics } from './types'

export type VitalKey = 'lcp_ms' | 'cls' | 'inp_ms' | 'fcp_ms' | 'tbt_ms' | 'speed_index_ms'
/** Google's limits: good up to the first number, poor above the second. Keep in step with backend/app/rules/performance.py. */
const LIMITS: Record<Exclude<VitalKey, 'speed_index_ms'>, [number, number]> = { lcp_ms: [2500, 4000], cls: [0.1, 0.25], inp_ms: [200, 500], fcp_ms: [1800, 3000], tbt_ms: [200, 600] }

export function verdict(key: VitalKey, value: number | null | undefined, device: 'mobile' | 'desktop') {
  if (typeof value !== 'number') return null
  const [good, poor] = key === 'speed_index_ms' ? (device === 'desktop' ? [1300, 2300] : [3400, 5800]) : LIMITS[key]
  return value <= good ? { label: 'Good', tone: 'bg-[#cdeedd] text-[#1d5a41]' } : value <= poor ? { label: 'Needs improvement', tone: 'bg-[#f9e6b0] text-[#654808]' } : { label: 'Poor', tone: 'bg-[#f8c9cf] text-[#7c1f2c]' }
}

export const whyMissing = (m: Metrics, key: VitalKey) => (key === 'inp_ms' ? 'Only real visitors can produce this number.' : m.missing?.[key as Exclude<VitalKey, 'inp_ms'>] ?? m.error ?? 'No reason was recorded. Measure the page again.')
