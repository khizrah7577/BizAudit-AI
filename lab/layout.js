const WIDTHS = [[360, 800, 'Small phone'], [390, 844, 'Phone'], [768, 1024, 'Tablet']]

/** Measures the page as a phone and a tablet draw it. Runs inside the page. */
export function measure() {
  const width = document.documentElement.clientWidth
  const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) !== 0 }
  const name = (el) => (el.tagName.toLowerCase() + (el.id ? `#${el.id}` : typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/)[0]}` : '')).slice(0, 80)
  // A page can hide its overflow; only count it when a visitor could actually scroll sideways.
  const clips = [document.documentElement, document.body].some((e) => e && ['hidden', 'clip'].includes(getComputedStyle(e).overflowX))
  const overflow = clips ? 0 : Math.max(0, document.documentElement.scrollWidth - width)
  const wide = []
  if (overflow > 1) for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect()
    if (r.right > width + 1 && r.width > 0 && visible(el)) { wide.push({ el: name(el), by: Math.round(r.right - width) }); if (wide.length >= 200) break }
  }
  let small = 0, total = 0
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = 0; walker.nextNode() && n < 6000; n++) {
    const length = walker.currentNode.nodeValue.trim().length
    const parent = walker.currentNode.parentElement
    if (!length || !parent || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(parent.tagName) || !visible(parent)) continue
    total += length
    if (parseFloat(getComputedStyle(parent).fontSize) < 12) small += length
  }
  // WCAG 2.5.8 exempts links inside a sentence: the text around the link must hold words that are not links themselves.
  const inSentence = (el) => {
    if (el.tagName !== 'A' || getComputedStyle(el).display !== 'inline') return false
    let block = el.parentElement
    while (block?.parentElement && getComputedStyle(block).display === 'inline') block = block.parentElement
    if (!block) return false
    const words = (node) => [...node.childNodes].map((n) => n.nodeType === 3 ? n.nodeValue : n.nodeType === 1 && n.tagName !== 'A' && getComputedStyle(n).display === 'inline' ? words(n) : ' ').join('')
    return /\p{L}{2}/u.test(words(block))
  }
  const targets = [...document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, [role=button]')].filter(visible)
    .filter((el) => !inSentence(el))
  const tiny = targets.filter((el) => { const r = el.getBoundingClientRect(); return r.width < 24 || r.height < 24 })
  return {
    overflow: Math.round(overflow), wide: wide.sort((a, b) => b.by - a.by).slice(0, 3).map((w) => w.el),
    small_text_share: total ? Math.round((100 * small) / total) : null, targets: targets.length, tiny_targets: tiny.length, tiny_examples: tiny.slice(0, 3).map(name),
  }
}

export async function inspectLayout(page) {
  const sizes = []
  for (const [width, height, label] of WIDTHS) {
    await page.setViewport({ width, height, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
    await new Promise((r) => setTimeout(r, 350))
    sizes.push({ label, width, ...(await page.evaluate(measure)) })
  }
  return { sizes }
}
