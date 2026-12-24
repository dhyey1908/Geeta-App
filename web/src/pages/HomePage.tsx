import { Link } from 'react-router-dom'
import { useChapters } from '../hooks/useContent.ts'
import { ChapterCard, ChaptersSkeleton, ContinueReadingCard, DailyShlokaCard, ProgressSummary, QuickLinks } from '../components/HomeCards.tsx'
import { ErrorState, SectionTitle } from '../components/ui.tsx'
import { SANSKRIT_LABELS } from '@shared/sanskrit.ts'

export default function HomePage() {
  const { chapters, loading, error, retry } = useChapters()
  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <DailyShlokaCard />
        <div className="space-y-6">
          <ContinueReadingCard chapters={chapters} />
          <ProgressSummary />
        </div>
      </div>
      <QuickLinks />
      <section aria-labelledby="chapters-heading">
        <SectionTitle
          action={
            <Link to="/read" className="inline-flex min-h-11 items-center text-sm font-semibold text-accent">
              View all
            </Link>
          }
        >
          <span id="chapters-heading" className="font-deva">{SANSKRIT_LABELS.allChapters}</span>
        </SectionTitle>
        {loading ? (
          <ChaptersSkeleton />
        ) : error ? (
          <ErrorState message={error} onRetry={retry} offline />
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {chapters.map((c) => (
              <ChapterCard key={c.chapter_number} chapter={c} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
