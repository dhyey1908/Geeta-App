import { CARD_SIZES, CARD_TEMPLATES, limitCardTranslation } from '@shared/share.ts'
import type { CardContent, CardFormat, CardTemplate, CardTemplateId } from '@shared/share.ts'
import { devanagariNumber } from '@shared/sanskrit.ts'
import { shlokaLines } from '@shared/text.ts'

/** The app logo, drawn at the top of every card. */
async function loadLogo(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = '/icon-192.png'
  })
}

const DEVA_SERIF = '"Tiro Devanagari Sanskrit", "Mukta", serif'
const DEVA_SANS = '"Mukta", sans-serif'
const GUJ_SANS = '"Noto Sans Gujarati", "Mukta", sans-serif'
const LATIN_SERIF = '"Mukta", system-ui, sans-serif'
const LATIN_SANS = '"Mukta", system-ui, sans-serif'

/** Wait (briefly) for the web fonts the card needs so canvas text is shaped correctly. */
export async function ensureCardFonts(): Promise<void> {
  if (!('fonts' in document)) return
  const loads = [
    document.fonts.load('400 40px "Tiro Devanagari Sanskrit"', 'कर्म'),
    document.fonts.load('400 30px "Mukta"', 'कर्म Karma'),
    document.fonts.load('700 30px "Mukta"', 'कर्म Karma'),
    document.fonts.load('400 30px "Noto Sans Gujarati"', 'કર્મ'),
  ]
  await Promise.race([Promise.allSettled(loads), new Promise((r) => setTimeout(r, 2500))])
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    const trimmed = paragraph.trim()
    if (!trimmed) continue
    let line = ''
    for (const word of trimmed.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word
      if (ctx.measureText(candidate).width <= maxWidth) {
        line = candidate
        continue
      }
      if (line) lines.push(line)
      if (ctx.measureText(word).width <= maxWidth) {
        line = word
      } else {
        // A single very long token: break it by characters.
        let chunk = ''
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            lines.push(chunk)
            chunk = ch
          } else chunk += ch
        }
        line = chunk
      }
    }
    if (line) lines.push(line)
  }
  return lines
}

interface FitResult {
  lines: string[]
  size: number
  lineHeight: number
}

function fitText(ctx: CanvasRenderingContext2D, text: string, family: string, weight: number, maxW: number, maxH: number, maxSize: number, minSize: number, lh: number): FitResult {
  for (let size = maxSize; size >= minSize; size -= 2) {
    ctx.font = `${weight} ${size}px ${family}`
    const lines = wrapLines(ctx, text, maxW)
    if (lines.length * size * lh <= maxH) return { lines, size, lineHeight: size * lh }
  }
  // Still too long at the minimum size: keep as many lines as fit and end with an ellipsis.
  ctx.font = `${weight} ${minSize}px ${family}`
  const all = wrapLines(ctx, text, maxW)
  const fit = Math.max(1, Math.floor(maxH / (minSize * lh)))
  const lines = all.slice(0, fit)
  if (all.length > fit) lines[lines.length - 1] = `${lines[lines.length - 1].replace(/[\s,;.।]+$/, '')}…`
  return { lines, size: minSize, lineHeight: minSize * lh }
}

function drawLines(ctx: CanvasRenderingContext2D, fit: FitResult, family: string, weight: number, cx: number, top: number, boxH: number, color: string) {
  ctx.font = `${weight} ${fit.size}px ${family}`
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const blockH = fit.lines.length * fit.lineHeight
  let y = top + (boxH - blockH) / 2 + fit.lineHeight / 2
  for (const line of fit.lines) {
    ctx.fillText(line, cx, y)
    y += fit.lineHeight
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function translationFont(content: CardContent, template: CardTemplate): string {
  if (content.language === 'hi') return DEVA_SANS
  if (content.language === 'gu') return GUJ_SANS
  return template.serif ? LATIN_SERIF : LATIN_SANS
}

/** Draw a share card at the exact export size (1080 × 1920 or 1080 × 1080). */
export function drawShareCard(canvas: HTMLCanvasElement, content: CardContent, templateId: CardTemplateId, format: CardFormat, logo: HTMLImageElement | null = null): void {
  const template = CARD_TEMPLATES[templateId]
  const { width: W, height: H } = CARD_SIZES[format]
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not supported in this browser.')

  // Background
  if (template.backgroundEnd) {
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, template.background)
    g.addColorStop(1, template.backgroundEnd)
    ctx.fillStyle = g
  } else ctx.fillStyle = template.background
  ctx.fillRect(0, 0, W, H)

  const portrait = format === 'portrait'
  const margin = portrait ? 64 : 48
  const pad = portrait ? 56 : 44

  // Panel
  const px = margin
  const py = margin
  const pw = W - margin * 2
  const ph = H - margin * 2
  roundRect(ctx, px, py, pw, ph, 36)
  ctx.fillStyle = template.panel
  ctx.fill()
  ctx.lineWidth = 3
  ctx.globalAlpha = 0.45
  ctx.strokeStyle = template.border
  ctx.stroke()
  ctx.globalAlpha = 1

  const innerX = px + pad
  const innerW = pw - pad * 2
  const cx = W / 2
  const headerH = portrait ? 120 : 84
  const footerH = portrait ? 130 : 96
  const gap = portrait ? 36 : 22
  const innerTop = py + pad
  const innerH = ph - pad * 2
  const bodyH = innerH - headerH - footerH - gap * 2
  const slokH = bodyH * (portrait ? 0.4 : 0.42)
  const hasTranslation = Boolean(content.translation.trim())
  const transH = bodyH - slokH - gap

  // Header
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = template.accent
  if (logo) {
    const size = portrait ? 76 : 56
    roundRect(ctx, cx - size / 2, innerTop + (portrait ? 36 : 26) - size / 2, size, size, size * 0.25)
    ctx.save()
    ctx.clip()
    ctx.drawImage(logo, cx - size / 2, innerTop + (portrait ? 36 : 26) - size / 2, size, size)
    ctx.restore()
  }
  ctx.font = `600 ${portrait ? 34 : 28}px ${template.serif ? LATIN_SERIF : LATIN_SANS}`
  ctx.fillText(content.reference.toUpperCase(), cx, innerTop + (portrait ? 98 : 70))

  const divider = (y: number) => {
    ctx.strokeStyle = template.border
    ctx.globalAlpha = 0.5
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(innerX + innerW * 0.25, y)
    ctx.lineTo(innerX + innerW * 0.75, y)
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  // Sanskrit
  const slokTop = innerTop + headerH + gap / 2
  divider(innerTop + headerH)
  const slokText = shlokaLines(content.slok, devanagariNumber(content.verse)).join('\n')
  const slokFit = fitText(ctx, slokText, DEVA_SERIF, 400, innerW, slokH, portrait ? 62 : 46, 26, 1.6)
  drawLines(ctx, slokFit, DEVA_SERIF, 400, cx, slokTop, slokH, template.slokColor)

  // Translation
  const transTop = slokTop + slokH + gap / 2
  divider(transTop - gap / 4)
  if (hasTranslation) {
    const family = translationFont(content, template)
    const labelH = portrait ? 78 : 58
    const text = limitCardTranslation(content.translation, format)
    const fit = fitText(ctx, text, family, 400, innerW, transH - labelH, portrait ? 40 : 30, 20, 1.55)
    drawLines(ctx, fit, family, 400, cx, transTop, transH - labelH, template.textColor)

    ctx.fillStyle = template.mutedColor
    ctx.font = `500 ${portrait ? 26 : 21}px ${LATIN_SANS}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const attribution = content.translationLabel
    ctx.fillText(attribution, cx, transTop + transH - labelH + (content.note ? labelH * 0.3 : labelH * 0.5))
    if (content.note) ctx.fillText(content.note, cx, transTop + transH - labelH + labelH * 0.72)
  }

  // Footer / brand
  const footerTop = innerTop + innerH - footerH
  divider(footerTop)
  ctx.fillStyle = template.accent
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `700 ${portrait ? 40 : 32}px ${template.serif ? LATIN_SERIF : LATIN_SANS}`
  ctx.fillText(content.brand, cx, footerTop + footerH * 0.42)
  ctx.fillStyle = template.mutedColor
  ctx.font = `500 ${portrait ? 24 : 20}px ${LATIN_SANS}`
  ctx.fillText('Bhagavad Gita · Read, reflect, share', cx, footerTop + footerH * 0.76)
}

export async function renderShareBlob(content: CardContent, templateId: CardTemplateId, format: CardFormat): Promise<Blob> {
  await ensureCardFonts()
  const logo = await loadLogo()
  const canvas = document.createElement('canvas')
  drawShareCard(canvas, content, templateId, format, logo)
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create the image.'))), 'image/png')
  })
}
