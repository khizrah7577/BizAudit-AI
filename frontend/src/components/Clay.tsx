import type { ReactNode } from 'react'
import type { CardKey } from '../lib/cards'

/** Small clay-style drawings, one per card. Light comes from the top left in all of them. */
const ART: Record<CardKey, ReactNode> = {
  health: <><path d="M50 84C20 64 14 47 18 34c5-14 24-15 32-1 8-14 27-13 32 1 4 13-2 30-32 50z" className="fa" /><path d="M21 50h16l6-13 10 25 7-12h19" fill="none" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" /></>,
  seo: <><rect x="63" y="58" width="13" height="34" rx="6.5" transform="rotate(-45 69 75)" className="fb" /><circle cx="43" cy="43" r="29" className="fa" /><circle cx="43" cy="43" r="18" fill="#fff" fillOpacity=".92" /><path d="M35 49v-6M43 49V36M51 49v-9" stroke="#e2702a" strokeWidth="5" strokeLinecap="round" /></>,
  performance: <><circle cx="50" cy="52" r="36" className="fa" /><path d="M56 22L32 56h16l-5 26 25-36H52z" fill="#fff" /></>,
  mobile: <><rect x="27" y="10" width="46" height="80" rx="13" className="fa" /><rect x="33" y="19" width="34" height="58" rx="6" fill="#fff" fillOpacity=".94" /><rect x="38" y="25" width="24" height="17" rx="4" fill="#93caff" /><path d="M40 51h20M40 59h13" stroke="#2f7fd0" strokeOpacity=".5" strokeWidth="4.5" strokeLinecap="round" /><circle cx="50" cy="83.5" r="2.6" fill="#fff" /></>,
  security: <><path d="M50 10l32 11v24c0 22-13 36-32 45-19-9-32-23-32-45V21z" className="fa" /><path d="M36 50l10 11 19-22" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /></>,
  accessibility: <><circle cx="50" cy="50" r="38" className="fa" /><circle cx="50" cy="28" r="6.5" fill="#fff" /><path d="M29 40l21 5 21-5M50 45v13M50 57l-9 20M50 57l9 20" fill="none" stroke="#fff" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" /></>,
  business: <><path d="M20 46h60v34a8 8 0 0 1-8 8H28a8 8 0 0 1-8-8z" className="fb" /><path d="M20 16h60l8 24a10 10 0 0 1-19 3 10 10 0 0 1-19 0 10 10 0 0 1-19 0 10 10 0 0 1-19-3z" className="fa" /><rect x="42" y="60" width="17" height="28" rx="5" fill="#fff" fillOpacity=".95" /><path d="M37 16l-5 26M63 16l5 26" stroke="#fff" strokeOpacity=".6" strokeWidth="4" /></>,
  content: <><rect x="27" y="17" width="52" height="66" rx="11" transform="rotate(8 53 50)" className="fb" /><rect x="20" y="13" width="54" height="70" rx="11" className="fa" /><path d="M32 31h22M32 45h30M32 57h30M32 69h17" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" /></>,
}

export default function Clay({ name, color, size = 76 }: { name: CardKey; color: string; size?: number }) {
  // Gradient ids must be unique per drawing on the page.
  const id = `clay-${name}`
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="shrink-0 overflow-visible" style={{ filter: `drop-shadow(0 9px 8px ${color}55)` }}>
      <defs>
        <radialGradient id={`${id}-a`} cx=".3" cy=".2" r=".95"><stop stopColor={`color-mix(in srgb, ${color} 52%, white)`} /><stop offset=".55" stopColor={color} /><stop offset="1" stopColor={`color-mix(in srgb, ${color} 84%, black)`} /></radialGradient>
        <linearGradient id={`${id}-b`} x2="0" y2="1"><stop stopColor={`color-mix(in srgb, ${color} 40%, white)`} /><stop offset="1" stopColor={`color-mix(in srgb, ${color} 72%, white)`} /></linearGradient>
      </defs>
      <g style={{ ['--a' as string]: `url(#${id}-a)`, ['--b' as string]: `url(#${id}-b)` }} className="clay">{ART[name]}</g>
    </svg>
  )
}
