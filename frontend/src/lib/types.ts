export type Priority = 'Critical' | 'High' | 'Medium' | 'Low'
export type Category = 'availability' | 'seo' | 'performance' | 'mobile'
export interface Issue { category: Category; key: string; title: string; description: string; why_it_matters: string; priority: Priority; solution: string }
export interface Metrics { available: boolean; error: string | null; score: number | null; lcp_ms: number | null; cls: number | null; inp_ms: number | null; fcp_ms: number | null; tbt_ms: number | null; tap_target_passed: boolean | null }
export interface Seo {
  title: string | null; meta_description: string | null; h1: string[]; h2: string[]; images_total: number; images_missing_alt: number
  canonical: string | null; open_graph: Record<string, string>; robots_meta: string | null; viewport: string | null
  internal_links: number; external_links: number; truncated?: boolean
  responsive_signals: { srcset_images: number; inline_media_queries: boolean }
}
export interface Advice { text: string; priority: Priority }
export type AI =
  | { available: false; error: string }
  | { available: true; model: string; summary: string; main_problems: Advice[]; seo_suggestions: Advice[]; performance_suggestions: Advice[]; mobile_suggestions: Advice[]; business_recommendations: Advice[]; next_steps: Advice[] }
export interface Audit {
  id: string; url: string; status: 'queued' | 'running' | 'completed' | 'failed'; error: string | null; created_at: string
  availability?: { available: boolean; status_code: number | null; response_time_ms: number | null; final_url: string; redirects: { from: string; to: string; status: number }[]; https: boolean; error: string | null }
  seo?: Seo | null; seo_error?: string | null
  performance?: { mobile: Metrics; desktop: Metrics }
  issues?: Issue[]
  scores?: { performance: number | null; desktop_performance: number | null; seo: number | null; mobile: number | null }
  ai?: AI
}
