import { useLayoutEffect, useRef } from 'react'

/**
 * The shloka as centred lines that always fit the width: a line that is too long for the card makes the
 * text a little smaller (never below `min`); only if it still does not fit is it allowed to wrap.
 */
export function ShlokaText({ lines, size, min = 16, className = '', activeLine }: { lines: readonly string[]; size: number; min?: number; className?: string; activeLine?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const key = lines.join('\n')

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      // Each line is measured on its own, so one very long word does not shrink the whole shloka.
      const avail = el.clientWidth
      el.querySelectorAll<HTMLElement>('[data-l]').forEach((n) => {
        n.dataset.wrap = '0'
        n.style.fontSize = `${size}px`
        const w = n.scrollWidth
        if (avail > 0 && w > avail) {
          const fitted = Math.floor((size * avail) / w)
          n.style.fontSize = `${Math.max(min, fitted)}px`
          if (fitted < min) n.dataset.wrap = '1'
        }
      })
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    void document.fonts?.ready.then(fit)
    return () => ro.disconnect()
  }, [key, size, min])

  return (
    <div ref={ref} className={className} lang="sa">
      {lines.map((l, i) => (
        <div key={i} data-l className={activeLine === undefined ? 'whitespace-nowrap' : `whitespace-nowrap transition-colors ${activeLine < 0 ? 'text-on-hero-body' : i === activeLine ? 'text-gold-text' : 'text-on-hero/70'}`}>
          {l}
        </div>
      ))}
    </div>
  )
}
