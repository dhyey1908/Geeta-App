import { Pressable, View } from 'react-native';
import { Text } from '../theme/Text.tsx';
import { useChapters } from '../hooks/useContent.ts';
import { useRootNav } from '../navigation/types.ts';
import { useTheme } from '../theme/ThemeContext.tsx';
import { SANSKRIT_LABELS } from '@shared/sanskrit.ts';
import { FONT } from '../theme/fonts.ts';
import { ChapterCard, ChaptersSkeleton, ContinueReadingCard, DailyShlokaCard, ProgressSummary, QuickLinks } from '../components/HomeCards.tsx';
import { ErrorState, Screen, SectionTitle } from '../components/ui.tsx';

export default function HomeScreen() {
  const nav = useRootNav();
  const { colors } = useTheme();
  const { chapters, loading, error, retry } = useChapters();
  return (
    <Screen style={{ gap: 24 }}>
      <DailyShlokaCard />
      <ContinueReadingCard chapters={chapters} />
      <ProgressSummary />
      <QuickLinks />
      <View style={{ gap: 8 }}>
        <SectionTitle
          action={
            <Pressable accessibilityRole="link" onPress={() => nav.navigate('Tabs', { screen: 'Read' })} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
              <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 14 }}>View all</Text>
            </Pressable>
          }
        >
          <Text style={{ fontFamily: FONT.sanskrit }}>{SANSKRIT_LABELS.allChapters}</Text>
        </SectionTitle>
        {loading ? (
          <ChaptersSkeleton />
        ) : error ? (
          <ErrorState message={error} onRetry={retry} offline />
        ) : (
          chapters.map((c) => <ChapterCard key={c.chapter_number} chapter={c} />)
        )}
      </View>
    </Screen>
  );
}
