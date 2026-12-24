import { useChapters } from '../hooks/useContent.ts'
import { ChaptersSkeleton, ReadChapterCard, ReadingProgressStrip } from '../components/HomeCards.tsx'
import { ErrorState, PageHeader } from '../components/ui.tsx'

export default function ReadPage() {
  const { chapters, loading, error, retry } = useChapters()
  return (
    <div>
      <PageHeader tab title="Read" subtitle="The 18 chapters, 700 verses" />
      <div className="mb-4">
        <ReadingProgressStrip />
      </div>
      {loading ? (
        <ChaptersSkeleton count={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={retry} offline />
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {chapters.map((c) => (
            <ReadChapterCard key={c.chapter_number} chapter={c} />
          ))}
        </div>
      )}
    </div>
  )
}
