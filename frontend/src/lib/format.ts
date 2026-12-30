export const NONE = 'Not measured'
export const num = (v: number | null | undefined, unit = '') => (v == null ? NONE : `${Math.round(v * 1000) / 1000}${unit}`)
export const ms = (v: number | null | undefined) => (v == null ? NONE : v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`)
export const size = (v: number | null | undefined) => (v == null ? NONE : v >= 1e6 ? `${(v / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(v / 1000))} kB`)
export const found = (v: unknown) => (v == null ? NONE : v ? 'Found' : 'Missing')
export const host = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '')
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
export const day = (iso: string) => new Date(iso).toLocaleDateString([], { dateStyle: 'medium' })
export const moment = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
