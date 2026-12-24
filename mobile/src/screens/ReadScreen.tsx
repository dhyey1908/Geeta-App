import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { parseGoTo } from '@shared/parseGoTo.ts';
import { useChapters } from '../hooks/useContent.ts';
import { useRootNav } from '../navigation/types.ts';
import { Text } from '../theme/Text.tsx';
import { useTheme } from '../theme/ThemeContext.tsx';
import { ChaptersSkeleton, ReadChapterCard } from '../components/HomeCards.tsx';
import { HomeContinue } from '../components/HomeSections.tsx';
import { ErrorState, Screen, Txt } from '../components/ui.tsx';

export default function ReadScreen() {
  const { chapters, loading, error, retry } = useChapters();
  const { colors } = useTheme();
  const nav = useRootNav();
  const [goto, setGoto] = useState('');
  const [bad, setBad] = useState(false);
  const hasLetters = /[^\d\u0966-\u096F.\s:,-]/u.test(goto);

  const submit = () => {
    const ref = parseGoTo(goto);
    if (!ref) return setBad(true);
    setBad(false);
    if (ref.verse === null) nav.navigate('Chapter', { chapter: ref.chapter });
    else nav.navigate('Verse', { chapter: ref.chapter, verse: ref.verse });
  };

  return (
    <Screen style={{ gap: 10 }}>
      <HomeContinue />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput
          accessibilityLabel="Go to verse"
          value={goto}
          onChangeText={(t) => {
            setGoto(t);
            setBad(false);
          }}
          onSubmitEditing={submit}
          returnKeyType="go"
          keyboardType="numbers-and-punctuation"
          placeholder="Go to verse, e.g. 2.47"
          placeholderTextColor={colors.textSecondary}
          style={{ flex: 1, height: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surface, paddingHorizontal: 14, fontSize: 16, color: colors.text }}
        />
        <Pressable accessibilityRole="button" onPress={submit} style={{ width: 64, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent }}>
          <Text style={{ color: colors.onAccent, fontSize: 16, fontWeight: '700' }}>Go</Text>
        </Pressable>
      </View>
      {bad || hasLetters ? (
        <Txt variant="small" accessibilityRole="alert" style={{ color: colors.danger, paddingHorizontal: 4 }}>
          {hasLetters ? 'Use numbers only: chapter, a dot, then verse, like 2.47. To look up words, use Search.' : 'Type a chapter and verse with a dot, like 2.47.'}
        </Txt>
      ) : null}
      <View style={{ gap: 8, marginTop: 4 }}>
        {loading ? <ChaptersSkeleton count={6} /> : error ? <ErrorState message={error} onRetry={retry} offline /> : chapters.map((c) => <ReadChapterCard key={c.chapter_number} chapter={c} />)}
      </View>
    </Screen>
  );
}
