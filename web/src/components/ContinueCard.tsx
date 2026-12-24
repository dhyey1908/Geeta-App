import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { CHAPTER_VERSE_COUNTS } from '@shared/constants.ts'
import { continueTarget } from '@shared/progress.ts'
import { adhyayaLabel, devanagariNumber } from '@shared/sanskrit.ts'
import { useChapters } from '../hooks/useContent.ts'
import { useProgress } from '../hooks/useStore.ts'

function Ring({ done, total, label, children }: { done: number; total: number; label: string; children: string }) {
  const r = 22
  const c = 2 * Math.PI * r
  const ratio = total > 0 ? Math.min(1, done / total) : 0
  return (
    <svg width="52" height="52" viewBox="0 0 52 52" role="img" aria-label={label} className="shrink-0">
      <circle cx="26" cy="26" r={r} fill="none" stroke="var(--c-border)" strokeWidth="6" />
      <circle cx="26" cy="26" r={r} fill="none" stroke="var(--c-progress)" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${c * ratio} ${c}`} transform="rotate(-90 26 26)" />
      <text x="26" y="31" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--c-text)" className="font-deva">
        {children}
      </text>
    </svg>
  )
}

export function ContinueCard({ hideWhenNew }: { hideWhenNew?: boolean } = {}) {
  const { state } = useProgress()
  const { chapters } = useChapters()
  const target = continueTarget(state)
  const chapter = target ? chapters.find((c) => c.chapter_number === target.chapter) : undefined
  const total = target ? CHAPTER_VERSE_COUNTS[target.chapter - 1] : 0
  if (hideWhenNew && !target) return null
  return (
    <Link to={target ? `/verse/${target.chapter}/${target.verse}` : '/verse/1/1'} className="flex items-center gap-3.5 rounded-[18px] border border-line bg-surface px-3.5 py-3">
      {target ? (
        <Ring done={target.verse} total={total} label={`Chapter ${target.chapter}, verse ${target.verse} of ${total}`}>
          {devanagariNumber(target.chapter)}
        </Ring>
      ) : (
        <Ring done={0} total={1} label="Not started yet">
          १
        </Ring>
      )}
      <div className="min-w-0 flex-1 leading-snug">
        <div className="text-[13px] text-muted">{target ? (target.atEnd ? 'Read again' : 'Continue reading') : 'Start your journey'}</div>
        <div className="truncate font-deva text-[17px] font-semibold">
          {target ? `${chapter?.name ?? adhyayaLabel(target.chapter)} · श्लोक ${devanagariNumber(target.verse)}` : 'अध्याय १ · श्लोक १'}
        </div>
      </div>
      <ChevronRight size={20} strokeWidth={2.4} className="shrink-0 text-accent" aria-hidden />
    </Link>
  )
}

