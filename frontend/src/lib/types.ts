export type Priority = 'Critical' | 'High' | 'Medium' | 'Low'
export type Category = 'availability' | 'seo' | 'performance' | 'mobile' | 'accessibility' | 'security'
export type Effort = 'Quick' | 'Moderate' | 'Involved'
export interface Issue { category: Category; key: string; title: string; description: string; why_it_matters: string; priority: Priority; solution: string; effort: Effort }
export interface Metrics { available: boolean; error: string | null; score: number | null; lcp_ms: number | null; cls: number | null; inp_ms: number | null; fcp_ms: number | null; tbt_ms: number | null; tap_target_passed: boolean | null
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
}
export interface Site { headers: Record<string, string | null> | null; robots_txt: boolean | null; sitemap_xml: boolean | null; sitemap_url: string | null }
export type ScoreKey = 'performance' | 'seo' | 'mobile' | 'accessibility' | 'security'
export type Scores = Record<ScoreKey | 'desktop_performance' | 'overall', number | null> & { grade: string | null; coverage: number; sources: Partial<Record<ScoreKey, string>> }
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
  insights?: { provider: string; text: string } | null
}
