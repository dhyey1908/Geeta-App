import { Link } from 'react-router-dom'
import { TOTAL_CHAPTERS, verseCount } from '@shared/constants.ts'
import { BTN_OUTLINE, BTN_PRIMARY } from '../components/ui.tsx'

/**
 * Shown for an unknown address. When it comes from a verse or chapter address, it says what is wrong with
 * the number and offers the nearest real verse.
 */
export default function NotFoundPage({ chapter, verse }: { chapter?: number; verse?: number }) {
  const hasRef = chapter !== undefined
  const chapterOk = hasRef && Number.isInteger(chapter) && chapter >= 1 && chapter <= TOTAL_CHAPTERS
  let title = 'We could not find that page'
  let text = 'The link may be old or mistyped. You can start again from Home or the list of chapters.'
  let primary = { to: '/read', label: 'Browse chapters' }
  if (hasRef && chapterOk) {
    const last = verseCount(chapter)
    title = 'We could not find that verse'
    text = `Chapter ${chapter} has ${last} verses. Check the number and try again.`
    primary = { to: `/verse/${chapter}/${last}`, label: `Go to verse ${chapter}.${last}` }
    if (verse !== undefined && Number.isInteger(verse) && verse < 1) primary = { to: `/verse/${chapter}/1`, label: `Go to verse ${chapter}.1` }
  } else if (hasRef) {
    title = 'We could not find that chapter'
    text = `The Bhagavad Gita has ${TOTAL_CHAPTERS} chapters. Check the number and try again.`
  }
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3.5 px-3 text-center">
      <img src="/logo-full.png" alt="Gita Saarthi logo" width={120} height={120} className="h-[120px] w-[120px] rounded-[28px] object-cover" />
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-base leading-normal text-muted">{text}</p>
      <Link to={primary.to} className={`${BTN_PRIMARY} self-stretch`}>
        {primary.label}
      </Link>
      <Link to="/" className={`${BTN_OUTLINE} self-stretch`}>
        Back to Home
      </Link>
    </div>
  )
}
