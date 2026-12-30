import { useRef, useState, type PointerEvent, type ReactNode } from 'react'

/**
 * A card with two faces. Pressing it (mouse, touch or keyboard) turns it over; hovering only tilts it a little.
 * The hidden face is inert, so it can't be reached by keyboard or screen reader.
 */
export default function FlipCard({ label, tone, front, back, className = '' }: { label: string; tone: string; front: ReactNode; back: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const frontButton = useRef<HTMLButtonElement>(null)
  const backButton = useRef<HTMLButtonElement>(null)

  /** Browsers draw text on a turned layer slightly soft, so a card that has finished turning is laid flat. */
  function flatten(on: boolean) {
    const inner = box.current?.firstElementChild as HTMLElement | undefined
    if (!inner) return
    inner.style.transition = 'none'
    inner.toggleAttribute('data-flat', on)
    void inner.offsetHeight // apply before transitions come back
    inner.style.transition = ''
  }
  function turn(next: boolean) {
    if (!next) flatten(false)
    setOpen(next)
    // Move focus to the face that is now visible.
    requestAnimationFrame(() => (next ? backButton : frontButton).current?.focus({ preventScroll: true }))
  }
  function tilt(e: PointerEvent) {
    if (e.pointerType !== 'mouse' || open || !box.current) return
    const r = box.current.getBoundingClientRect()
    box.current.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 9}deg`)
    box.current.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 7}deg`)
  }
  function level() {
    box.current?.style.removeProperty('--ry')
    box.current?.style.removeProperty('--rx')
  }

  return (
    <div ref={box} onPointerMove={tilt} onPointerLeave={level} className={`flip ${open ? 'is-open' : ''} ${className}`}>
      <div className="flip-inner" onTransitionEnd={(e) => { if (open && e.target === e.currentTarget) flatten(true) }}>
        <div className={`flip-face bg-gradient-to-br ${tone}`} inert={open}>
          <button ref={frontButton} type="button" onClick={() => turn(true)} aria-expanded={open} aria-label={label} className="flex h-full w-full flex-col p-5 text-left sm:p-6">{front}</button>
        </div>
        <div className="flip-face flip-back bg-paper" inert={!open} onKeyDown={(e) => { if (e.key === 'Escape') turn(false) }}>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6" tabIndex={0} role="region" aria-label={`${label} details`}>{back}</div>
          <button ref={backButton} type="button" onClick={() => turn(false)} className={`bg-gradient-to-r ${tone} px-6 py-3.5 text-sm font-semibold`}>Turn back</button>
        </div>
      </div>
    </div>
  )
}
