import { supabase } from './auth'
import type { Audit } from './types'

const BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').replace(/\/$/, '')
const STORE = 'bizaudit.auditIds'

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  if (!BASE) throw new Error('The frontend is not configured: set VITE_API_BASE_URL.')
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

export async function startAudit(url: string): Promise<Audit> {
  const res = await request('/api/audits', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) })
  const audit: Audit = await res.json()
  remember(audit.id)
  return audit
}

export const getAudit = async (id: string): Promise<Audit> => (await request(`/api/audits/${encodeURIComponent(id)}`)).json()

/** Signed-in users get their saved audits; guests get the ones started in this browser. */
export async function listAudits(): Promise<Audit[]> {
  const byId = new Map<string, Audit>()
  if ((await supabase?.auth.getSession())?.data.session) {
    for (const a of (await (await request('/api/audits')).json()) as Audit[]) byId.set(a.id, a)
  }
  const missing = savedIds().filter((id) => !byId.has(id))
  const results = await Promise.allSettled(missing.map(getAudit))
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
