import { supabase } from './auth'
import type { Audit } from './types'

// Empty means the API is on the same address as the website, as it is on Vercel.
const BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? (import.meta.env.DEV ? 'http://localhost:8000' : '')).replace(/\/$/, '')
export const apiBase = BASE
const STORE = 'bizaudit.auditIds'

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  const token = (await supabase?.auth.getSession())?.data.session?.access_token
  if (token) headers.set('Authorization', `Bearer ${token}`)
  let res: Response
  try {
    res = await fetch(BASE + path, { ...init, headers })
  } catch {
    throw new Error('Cannot reach the audit server. Check that the backend is running, then try again.')
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new ApiError(typeof body?.detail === 'string' ? body.detail : `Request failed (HTTP ${res.status}).`, res.status)
  }
  return res
}

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message) }
}

function savedIds(): string[] {
  try { return JSON.parse(localStorage.getItem(STORE) ?? '[]') } catch { return [] }
}
function remember(id: string) {
  try { localStorage.setItem(STORE, JSON.stringify([id, ...savedIds().filter((x) => x !== id)].slice(0, 30))) } catch { /* storage blocked */ }
}

export async function startAudit(url: string, fresh = false): Promise<Audit> {
  const res = await request('/api/audits', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url, fresh }) })
  const audit: Audit = await res.json()
  remember(audit.id)
  if (audit.status === 'queued') runAudit(audit.id)
  return audit
}

/** Vercel only works while a request is open, so this one carries the audit. The results page polls for progress. */
export function runAudit(id: string) {
  request(`/api/audits/${encodeURIComponent(id)}/run`, { method: 'POST' }).catch(() => { /* polling reports the outcome */ })
}

export const getAudit = async (id: string): Promise<Audit> => (await request(`/api/audits/${encodeURIComponent(id)}`)).json()
const getSummary = async (id: string): Promise<Audit> => (await request(`/api/audits/${encodeURIComponent(id)}?view=summary`)).json()

/** Signed-in users get their saved audits; guests get the ones started in this browser. */
export async function listAudits(): Promise<Audit[]> {
  const byId = new Map<string, Audit>()
  if ((await supabase?.auth.getSession())?.data.session) {
    for (const a of (await (await request('/api/audits')).json()) as Audit[]) byId.set(a.id, a)
  }
  const missing = savedIds().filter((id) => !byId.has(id))
  const results = await Promise.allSettled(missing.map(getSummary))
  for (const r of results) {
    if (r.status === 'fulfilled') byId.set(r.value.id, r.value)
    else if (!(r.reason instanceof ApiError && r.reason.status === 404)) throw r.reason
  }
  return [...byId.values()].sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export async function downloadPdf(id: string) {
  const blob = await (await request(`/api/audits/${encodeURIComponent(id)}/report.pdf`)).blob()
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `bizaudit-${id.slice(0, 8)}.pdf`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export const getHealth = async (): Promise<{ features: Record<string, boolean> }> => (await request('/api/health')).json()
