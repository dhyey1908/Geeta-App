import { useChapters } from '../hooks/useContent.ts';
import { ChaptersSkeleton, ReadChapterCard, ReadingProgressStrip } from '../components/HomeCards.tsx';
import { ErrorState, Screen, Txt } from '../components/ui.tsx';

export default function ReadScreen() {
  const { chapters, loading, error, retry } = useChapters();
  return (
    <Screen style={{ gap: 8 }}>
      <Txt variant="muted" style={{ marginBottom: 8 }}>
        The 18 chapters, 700 verses
      </Txt>
      <ReadingProgressStrip />
      {loading ? <ChaptersSkeleton count={6} /> : error ? <ErrorState message={error} onRetry={retry} offline /> : chapters.map((c) => <ReadChapterCard key={c.chapter_number} chapter={c} />)}
    </Screen>
  );
}
