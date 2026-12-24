import { bindClosing } from '@shared/text.ts';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Text } from '../theme/Text.tsx';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Info, Search } from 'lucide-react-native';
import { TOPICS, TOPIC_NOTE_LABEL, getTopic } from '@shared/topics.ts';
import type { TopicVerse } from '@shared/topics.ts';
import { normalizeText } from '@shared/text.ts';
import { primaryTranslation } from '@shared/verseContent.ts';
import { useGujarati, useVerse } from '../hooks/useContent.ts';
import { useSettings } from '../hooks/useStore.ts';
import { useRootNav } from '../navigation/types.ts';
import type { RootStackParamList } from '../navigation/types.ts';
import { FONT } from '../theme/fonts.ts';
import { useTheme } from '../theme/ThemeContext.tsx';
import { TopicIcon } from '../components/TopicIcon.tsx';
import { BookmarkButton, ShareButton } from '../components/common.tsx';
import { BodyText, SanskritText } from '../components/VerseParts.tsx';
import { Card, EmptyState, ErrorState, PageHeader, Screen, Skeleton, Txt } from '../components/ui.tsx';
import NotFound from './NotFound.tsx';

export function ExploreScreen() {
  const nav = useRootNav();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const topics = useMemo(() => {
    const q = normalizeText(query);
    if (!q) return TOPICS;
    return TOPICS.filter((t) => normalizeText(`${t.title} ${t.titleHi} ${t.summary} ${t.keywords.join(' ')}`).includes(q));
  }, [query]);

  return (
    <Screen>
      <PageHeader title="Gita for every life situation" subtitle="Verses chosen for the questions we all face. Pick a theme to begin." />
      <View style={{ justifyContent: 'center' }}>
        <Search size={18} color={colors.textSecondary} style={{ position: 'absolute', left: 12, zIndex: 1 }} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search topics: anger, fear, कर्म…"
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel="Filter topics"
          returnKeyType="search"
          autoCorrect={false}
          style={{ minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingLeft: 40, paddingRight: 12, fontSize: 16, fontFamily: FONT.body, color: colors.text }}
        />
      </View>
      {topics.length === 0 ? (
        <EmptyState icon={Search} title="No matching topics" description="Try a different word, or use Search to look inside the verses." />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {topics.map((t) => (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              accessibilityLabel={`${t.title}, ${t.titleHi}`}
              onPress={() => nav.navigate('Topic', { topicId: t.id })}
              style={({ pressed }) => ({
                flexBasis: '47%',
                flexGrow: 1,
                minHeight: 112,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: 12,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft }}>
                <TopicIcon name={t.icon} color={colors.accent} />
              </View>
              <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600', textAlign: 'center' }}>{t.title}</Text>
              <Txt variant="tiny">{t.titleHi}</Txt>
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

function TopicVerseCard({ item }: { item: TopicVerse }) {
  const nav = useRootNav();
  const { colors } = useTheme();
  const { verse, loading, error, retry } = useVerse(item.chapter, item.verse);
  const { settings } = useSettings();
  const gu = useGujarati(verse, settings.preferredLanguage === 'gu');
  let text = '';
  let who = '';
  if (verse) {
    if (settings.preferredLanguage === 'gu' && gu.state.status === 'ready') {
      text = gu.state.text;
      who = 'Gujarati (machine translated)';
    } else {
      text = primaryTranslation(verse, settings.preferredLanguage === 'en' ? 'en' : 'hi')?.text ?? '';
    }
  }

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable accessibilityRole="link" onPress={() => nav.navigate('Verse', { chapter: item.chapter, verse: item.verse })} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 14 }}>
            Bhagavad Gita {item.chapter}.{item.verse}
          </Text>
        </Pressable>
        <View style={{ flexDirection: 'row', marginRight: -8 }}>
          <BookmarkButton chapter={item.chapter} verse={item.verse} slok={verse?.slok} />
          <ShareButton chapter={item.chapter} verse={item.verse} />
        </View>
      </View>
      {loading && !verse ? (
        <View style={{ gap: 8, alignItems: 'center' }} accessibilityLabel="Loading verse">
          <Skeleton width="85%" height={20} />
          <Skeleton height={14} />
        </View>
      ) : error || !verse ? (
        <ErrorState message={error ?? 'Could not load this verse.'} onRetry={retry} offline={/offline/i.test(error ?? '')} />
      ) : (
        <View style={{ gap: 12 }}>
          <SanskritText>{bindClosing(verse.slok)}</SanskritText>
          {text ? (
            <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, gap: 4 }}>
              <BodyText size={14}>{text}</BodyText>
              {who ? <Txt variant="tiny">— {who}</Txt> : null}
            </View>
          ) : null}
        </View>
      )}
      <View style={{ backgroundColor: colors.accentSoft, borderRadius: 12, padding: 12, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Info size={12} color={colors.accent} />
          <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, flex: 1 }}>{TOPIC_NOTE_LABEL}</Text>
        </View>
        <Txt variant="small">{item.note}</Txt>
      </View>
    </Card>
  );
}

export function TopicScreen({ route }: NativeStackScreenProps<RootStackParamList, 'Topic'>) {
  const { colors } = useTheme();
  const topic = getTopic(route.params.topicId);
  if (!topic) return <NotFound message="That topic does not exist." />;
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft }}>
          <TopicIcon name={topic.icon} size={28} color={colors.accent} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="title" style={{ fontSize: 22, lineHeight: 28 }}>
            {topic.title} · {topic.titleHi}
          </Txt>
          <Txt variant="muted">{topic.summary}</Txt>
        </View>
      </View>
      {topic.verses.map((item) => (
        <TopicVerseCard key={`${item.chapter}.${item.verse}`} item={item} />
      ))}
      <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12 }}>
        <Txt variant="tiny">
          Verses were chosen by hand from the text of the Gita. The reflections above are brief editorial notes to help you apply the verse; they are not scripture or translation.
        </Txt>
      </View>
    </Screen>
  );
}
