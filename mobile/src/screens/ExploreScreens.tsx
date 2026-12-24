import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../theme/Text.tsx';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Info, Play, Search } from 'lucide-react-native';
import { TOPICS, TOPIC_NOTE_LABEL, getTopic } from '@shared/topics.ts';
import type { TopicVerse } from '@shared/topics.ts';
import { shlokaLines } from '@shared/text.ts';
import { primaryTranslation } from '@shared/verseContent.ts';
import { useGujarati, useVerse } from '../hooks/useContent.ts';
import { useSettings } from '../hooks/useStore.ts';
import { audioController } from '../lib/audioController.ts';
import { useRootNav } from '../navigation/types.ts';
import type { RootStackParamList } from '../navigation/types.ts';
import { FONT } from '../theme/fonts.ts';
import { HeroTone, useTheme } from '../theme/ThemeContext.tsx';
import { BookmarkButton, ShareButton } from '../components/common.tsx';
import { ShlokaLines } from '../components/VerseParts.tsx';
import { ErrorState, Screen, Skeleton, Txt } from '../components/ui.tsx';
import NotFound from './NotFound.tsx';

/** "How do you feel today?": a search pill and the life topics as gold, brown and outlined cards. */
export function ExploreScreen() {
  const nav = useRootNav();
  const { colors } = useTheme();
  const skins = [
    { bg: colors.gold, border: 'transparent', title: colors.onGold, sub: colors.onGold },
    { bg: colors.accentSoft, border: 'transparent', title: colors.accent, sub: colors.accent },
    { bg: colors.surface, border: colors.border, title: colors.text, sub: colors.text },
  ];
  return (
    <Screen style={{ gap: 12 }}>
      <Txt variant="title" accessibilityRole="header" style={{ fontSize: 26, lineHeight: 34, fontWeight: '700' }}>
        How do you feel today?
      </Txt>
      <Pressable
        accessibilityRole="search"
        accessibilityLabel="Search all 700 verses"
        onPress={() => nav.navigate('Search')}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, borderRadius: 24, borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surface, paddingHorizontal: 16 }}
      >
        <Search size={20} color={colors.textSecondary} />
        <Text style={{ color: colors.textSecondary, fontSize: 16 }}>Search all 700 verses</Text>
      </Pressable>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {TOPICS.map((t, i) => {
          const skin = skins[i % 3];
          return (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              accessibilityLabel={`${t.title}, ${t.titleHi}`}
              onPress={() => nav.navigate('Topic', { topicId: t.id })}
              style={({ pressed }) => ({ flexBasis: '47%', flexGrow: 1, height: 84, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, borderColor: skin.border, backgroundColor: skin.bg, opacity: pressed ? 0.88 : 1 })}
            >
              <Text numberOfLines={1} style={{ color: skin.title, fontSize: 22, lineHeight: 32, fontFamily: FONT.sanskrit }}>
                {t.titleHi}
              </Text>
              <Text numberOfLines={1} style={{ color: skin.sub, fontSize: 14, fontWeight: '600' }}>
                {t.title}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

function TopicVerseCard({ item, index, topicRefs, texts, onText }: { item: TopicVerse; index: number; topicRefs: readonly string[]; texts: readonly string[]; onText: (i: number, text: string) => void }) {
  const nav = useRootNav();
  const { colors } = useTheme();
  const { verse, loading, error, retry } = useVerse(item.chapter, item.verse);
  const { settings } = useSettings();
  const gu = useGujarati(verse, settings.preferredLanguage === 'gu');
  const ref = `${item.chapter}.${item.verse}`;

  let text = '';
  let lang: 'hi' | 'gu' | 'en' = 'hi';
  if (verse) {
    if (settings.preferredLanguage === 'gu' && gu.state.status === 'ready') {
      text = gu.state.text;
      lang = 'gu';
    } else {
      lang = settings.preferredLanguage === 'en' ? 'en' : 'hi';
      text = primaryTranslation(verse, lang)?.text ?? '';
    }
  }
  // Verses the source explains together share one text: the first card carries it, later ones point to it.
  useEffect(() => onText(index, text), [onText, index, text]);
  const firstIdx = text ? texts.findIndex((t) => t === text) : -1;
  const sharedWith = firstIdx !== -1 && firstIdx < index ? topicRefs[firstIdx] : null;
  let lastIdx = index;
  while (text && !sharedWith && texts[lastIdx + 1] === text) lastIdx++;
  const label = lastIdx > index ? `Verses ${ref} – ${topicRefs[lastIdx]}` : `Verse ${ref}`;
  const lines = verse ? shlokaLines(verse.slok) : [];
  const open = () => nav.navigate('Verse', { chapter: item.chapter, verse: item.verse });
  const listen = () => {
    void audioController.play(item.chapter, item.verse);
    open();
  };

  return (
    <View style={{ gap: 8, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 16, paddingVertical: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '700' }}>{label}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: -8, marginRight: -8 }}>
          <BookmarkButton chapter={item.chapter} verse={item.verse} slok={verse?.slok} />
          <ShareButton chapter={item.chapter} verse={item.verse} />
          <Pressable accessibilityRole="button" accessibilityLabel={`Listen to verse ${ref}`} onPress={listen} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft }}>
            <Play size={16} color={colors.accent} fill={colors.accent} strokeWidth={0} />
          </Pressable>
        </View>
      </View>
      {loading && !verse ? (
        <View style={{ gap: 8 }} accessibilityLabel="Loading verse">
          <Skeleton width="85%" height={20} />
          <Skeleton height={14} />
        </View>
      ) : error || !verse ? (
        <ErrorState message={error ?? 'Could not load this verse.'} onRetry={retry} offline={/offline/i.test(error ?? '')} />
      ) : (
        <Pressable accessibilityRole="link" accessibilityLabel={`Open verse ${ref}`} onPress={open} style={{ gap: 6 }}>
          <View style={{ alignItems: 'flex-start' }}>
            <ShlokaLines lines={lines.slice(0, 2).map((l, i) => (i === 1 && lines.length > 2 ? `${l} ···` : l))} size={18} color={colors.text} />
          </View>
          {sharedWith ? (
            <Text style={{ color: colors.textSecondary, fontSize: 15 }}>Explained together with verse {sharedWith}: the meaning above is for both verses.</Text>
          ) : text ? (
            <Text numberOfLines={3} style={{ color: colors.textSecondary, fontSize: 15, lineHeight: 23, fontFamily: lang === 'gu' ? FONT.gujarati : lang === 'hi' ? FONT.hindi : undefined }}>
              {text}
            </Text>
          ) : null}
        </Pressable>
      )}
      <View style={{ backgroundColor: colors.accentSoft, borderRadius: 12, padding: 12, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Info size={12} color={colors.accent} />
          <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, flex: 1 }}>{TOPIC_NOTE_LABEL}</Text>
        </View>
        <Txt variant="small">{item.note}</Txt>
      </View>
    </View>
  );
}

function TopicHero({ title, summary }: { title: string; summary: string }) {
  return (
    <HeroTone>
      <TopicHeroBody title={title} summary={summary} />
    </HeroTone>
  );
}

function TopicHeroBody({ title, summary }: { title: string; summary: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ borderRadius: 24, backgroundColor: colors.surface, paddingHorizontal: 20, paddingVertical: 16, gap: 2 }}>
      <Text style={{ color: colors.text, fontSize: 34, lineHeight: 46, fontFamily: FONT.sanskrit }}>{title}</Text>
      <Text style={{ color: colors.accent, fontSize: 15, lineHeight: 22 }}>{summary}</Text>
    </View>
  );
}

export function TopicScreen({ route }: NativeStackScreenProps<RootStackParamList, 'Topic'>) {
  const { colors } = useTheme();
  const topic = getTopic(route.params.topicId);
  const [texts, setTexts] = useState<string[]>([]);
  const onText = useCallback((i: number, text: string) => setTexts((prev) => (prev[i] === text ? prev : Object.assign([...prev], { [i]: text }))), []);
  if (!topic) return <NotFound message="That topic does not exist." />;
  const refs = topic.verses.map((v) => `${v.chapter}.${v.verse}`);
  return (
    <Screen style={{ gap: 12 }}>
      <TopicHero title={topic.titleHi} summary={topic.summary} />
      {topic.verses.map((item, i) => (
        <TopicVerseCard key={`${item.chapter}.${item.verse}`} item={item} index={i} topicRefs={refs} texts={texts} onText={onText} />
      ))}
      <View style={{ paddingHorizontal: 4 }}>
        <Txt variant="tiny" style={{ color: colors.textSecondary }}>
          Verses were chosen by hand from the text of the Gita. The reflections are brief editorial notes to help you apply the verse; they are not scripture or translation.
        </Txt>
      </View>
    </Screen>
  );
}
