export type Priority = 'Critical' | 'High' | 'Medium' | 'Low'
export type Category = 'availability' | 'seo' | 'performance' | 'mobile' | 'accessibility' | 'security' | 'business' | 'content'
export type Effort = 'Quick' | 'Moderate' | 'Involved'
export interface Issue { category: Category; key: string; title: string; description: string; why_it_matters: string; priority: Priority; solution: string; effort: Effort }
export interface FieldValue { visits: number; value: number | null }
export interface Field { needed: number; days: number; inp_ms: FieldValue; lcp_ms: FieldValue; cls: FieldValue }
export interface Metrics { missing?: Partial<Record<'lcp_ms' | 'cls' | 'fcp_ms' | 'tbt_ms' | 'speed_index_ms', string>>; note?: string | null; field?: Field | null; available: boolean; error: string | null; score: number | null; lcp_ms: number | null; cls: number | null; inp_ms: number | null; fcp_ms: number | null; tbt_ms: number | null; speed_index_ms?: number | null; server_response_ms?: number | null; source?: 'lab' | 'pagespeed' | null; tap_target_passed: boolean | null
  accessibility_score: number | null; best_practices_score: number | null; seo_score: number | null; lighthouse_version: string | null
  failed_checks: LighthouseCheck[] }
export interface LighthouseCheck { id: string; category: string; title: string; description: string; display: string; score: number }
export interface Seo {
  title: string | null; meta_description: string | null; h1: string[]; h2: string[]; images_total: number; images_missing_alt: number
  canonical: string | null; open_graph: Record<string, string>; robots_meta: string | null; viewport: string | null
  internal_links: number; external_links: number; truncated?: boolean
  word_count: number; structured_data: boolean; lang: string | null; form_fields: number; form_fields_unlabelled: number
  links_total: number; links_unnamed: number; insecure_resources: number | null; x_robots_tag: string | null
  responsive_signals: { srcset_images: number; inline_media_queries: boolean }
  script_hosts?: string[]; html_word_count?: number; rendered?: boolean
}
export interface Site { headers: Record<string, string | null> | null; robots_txt: boolean | null; sitemap_xml: boolean | null; sitemap_url: string | null
  cookies?: Cookie[] | null; tls?: { issuer: string | null; expires: string; days_left: number; protocol: string | null } | null; http_redirects?: boolean | null }
export interface Cookie { name: string; secure: boolean; http_only: boolean; same_site: boolean; session_like: boolean }
export interface Content {
  language: string | null; english: boolean; word_count: number; keywords: { term: string; count: number; density: number }[]
  readability: { reading_ease: number; words_per_sentence: number; sentences: number } | null; headings: number; outline: { level: number; text: string }[]
  long_paragraphs: number; reading_minutes: number; media: number
}
export interface Business {
  english: boolean; emails: string[]; phone_links: string[]; phones_in_text: string[]; address: boolean; map: boolean; contact_page: string | null
  forms: number; largest_form: number; social: { name: string; url: string }[]; ctas: string[]; cta_count: number
  privacy_page: string | null; terms_page: string | null; about_page: string | null; proof: string[]; headline: string | null
}
export interface Links {
  internal_total: number; external_total: number; checked: number; unverified: number; redirected: number; images_total: number
  broken: { url: string; text: string; internal: boolean; status: number | null; reason: string | null }[]
  images: { url: string; bytes: number | null; type: string | null; status?: number }[]
}
export interface Resource { url: string; type: string; bytes: number; ms: number; status: number | null; third_party: boolean }
export interface Resources { count: number; bytes: number; third_party_count: number; by_type: { type: string; count: number; bytes: number }[]; largest: Resource[]; slowest: Resource[]; text?: { checked: number; uncompressed: number; bytes: number; examples: string[] } }
export interface Screen { label: string; width: number; overflow: number; wide: string[]; small_text_share: number | null; targets: number; tiny_targets: number; tiny_examples: string[] }
export interface Browser {
  layout: { sizes: Screen[] } | null; error: string | null
  axe: { version: string; passes: number; incomplete: number; violations: { id: string; impact: string; help: string; description: string; count: number; target: string }[] } | null
  resources: { mobile: Resources | null; desktop: Resources | null }; screenshots: { mobile: string | null; desktop: string | null }
}
export interface CheckResult { key: string; category: Category; status: 'passed' | 'failed' | 'no_data'; title: string; reason?: string }
export interface Step { key: string; label: string; state: 'waiting' | 'running' | 'done' | 'failed' }
export type ScoreKey = Exclude<Category, 'availability'>
export type Scores = Record<Exclude<ScoreKey, 'business' | 'content'> | 'desktop_performance' | 'overall', number | null> & { business?: number | null; content?: number | null } & { grade: string | null; coverage: number; sources: Partial<Record<ScoreKey, string>> }
export interface PlanItem { key: string; title: string; solution: string; priority: Priority; category: Category; effort: Effort }
export interface Recommendations { summary: string; phases: { name: string; note: string; items: PlanItem[] }[]; strengths: { key: string; title: string; category: Category }[] }
export interface Audit {
  id: string; url: string; status: 'queued' | 'running' | 'completed' | 'failed'; error: string | null; created_at: string
  availability?: { available: boolean; status_code: number | null; response_time_ms: number | null; final_url: string; redirects: { from: string; to: string; status: number }[]; https: boolean; error: string | null }
  seo?: Seo | null; seo_error?: string | null
  performance?: { mobile: Metrics; desktop: Metrics }
  issues?: Issue[]
  scores?: Scores
  site?: Site
  recommendations?: Recommendations
  checks?: { passed: number; failed: number; no_data: number }
  insights?: { provider: string; model?: string; text: string; business_insights?: string[]; recommendations?: string[] } | null
  results?: CheckResult[]; content?: Content | null; business?: Business | null; links?: Links | null; browser?: Browser
  progress?: Step[]; reused_from?: string | null; summary?: boolean
}
