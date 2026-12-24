import { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Text } from '../theme/Text.tsx';
import { ArrowRight, BookOpen, Clock, CloudDownload, Search as SearchIcon, X } from 'lucide-react-native';
import { TOTAL_CHAPTERS, TOTAL_VERSES } from '@shared/constants.ts';
import { SEARCH_LANG_LABEL, chaptersMissingFromIndex, pushSearchHistory, saveSearchHistory, search } from '@shared/search.ts';
import type { SearchLang } from '@shared/search.ts';
import { kv, loadSearchHistory, searchIndex } from '../services/index.ts';
import { adhyayaLabel } from '@shared/sanskrit.ts';
import { useChapters } from '../hooks/useContent.ts';
import { useDebounced, useDownloads, useSearchIndexVersion } from '../hooks/useStore.ts';
import { useRootNav } from '../navigation/types.ts';
import { GUJARATI_MEANING, OFFLINE_DOWNLOADS } from '../lib/features.ts';
import { FONT } from '../theme/fonts.ts';
import { useTheme } from '../theme/ThemeContext.tsx';
import { HighlightText } from '../components/common.tsx';
import { TopicIcon } from '../components/TopicIcon.tsx';
import { Card, Chip, EmptyState, IconButton, Screen, Select, Skeleton, Txt } from '../components/ui.tsx';

const LANGS = (Object.keys(SEARCH_LANG_LABEL) as SearchLang[]).filter((l) => GUJARATI_MEANING || l !== 'gu');
const FIELD_LABEL = { sa: 'Sanskrit', tr: 'Roman', hi: 'Hindi', gu: 'Gujarati', en: 'English' } as const;

export default function SearchScreen() {
  const nav = useRootNav();
  const { colors } = useTheme();
  const { chapters } = useChapters();
  const [query, setQuery] = useState('');
  const [chapter, setChapter] = useState<number | null>(null);
  const [lang, setLang] = useState<SearchLang>('all');
  const [history, setHistory] = useState<string[]>([]);
  const debounced = useDebounced(query, 250);
  const indexVersion = useSearchIndexVersion();
  const { state: dl } = useDownloads();

  useEffect(() => {
    void loadSearchHistory(kv).then(setHistory);
  }, []);

  const remember = (q: string) => {
    setHistory((prev) => {
      const next = pushSearchHistory(prev, q);
      void saveSearchHistory(kv, next);
      return next;
    });
  };

  const results = useMemo(
    () => search(debounced, searchIndex, chapters, { chapter, lang }),
    // indexVersion makes results refresh as verses are cached/downloaded in the background
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [debounced, chapter, lang, chapters, indexVersion],
  );

  const pending = query.trim() !== debounced.trim();
  const hasQuery = debounced.trim().length > 0;
  const chapterNames = new Map(chapters.map((c) => [c.chapter_number, c.name]));
  const total = results.chapters.length + results.topics.length + results.verses.length + (results.reference ? 1 : 0);
  const missing = chaptersMissingFromIndex(searchIndex);
  const covered = TOTAL_CHAPTERS - missing.length;

  const chapterOptions = [{ value: '', label: 'All chapters' }, ...Array.from({ length: TOTAL_CHAPTERS }, (_, i) => ({ value: String(i + 1), label: adhyayaLabel(i + 1) }))];

  return (
    <Screen>
      <View style={{ justifyContent: 'center' }}>
        <SearchIcon size={18} color={colors.textSecondary} style={{ position: 'absolute', left: 12, zIndex: 1 }} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => remember(query)}
          placeholder="Search: 2.47, karma, fear…"
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel="Search the Bhagavad Gita"
          returnKeyType="search"
          autoFocus
          autoCorrect={false}
          style={{ minHeight: 48, borderRadius: 24, borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.surface, paddingLeft: 40, paddingRight: 44, fontSize: 16, fontFamily: FONT.body, color: colors.text }}
        />
        {query ? (
          <View style={{ position: 'absolute', right: 0 }}>
            <IconButton icon={X} label="Clear search" onPress={() => setQuery('')} />
          </View>
        ) : null}
      </View>

      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityLabel="Language filter">
          {LANGS.map((l) => (
            <Chip key={l} selected={lang === l} onPress={() => setLang(l)}>
              {SEARCH_LANG_LABEL[l]}
            </Chip>
          ))}
        </View>
        <Select label="Chapter" value={chapter ? String(chapter) : ''} options={chapterOptions} onChange={(v) => setChapter(v ? Number(v) : null)} />
      </View>

      {missing.length > 0 ? (
        <Card style={{ backgroundColor: colors.accentSoft, gap: 8 }}>
          <Txt variant="small">
            {dl.running
              ? `Getting ready to search every verse: ${searchIndex.size()} of ${TOTAL_VERSES} verses are on this device so far. Results improve as this fills in.`
              : `Verse search covers ${searchIndex.size()} of ${TOTAL_VERSES} verses on this device (${covered} of ${TOTAL_CHAPTERS} chapters fully). It fills in by itself when you are online. Chapter names, references and topics are always searchable.`}
          </Txt>
          {OFFLINE_DOWNLOADS && !dl.running ? (
            <Pressable accessibilityRole="link" onPress={() => nav.navigate('Offline')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}>
              <CloudDownload size={16} color={colors.accent} />
              <Text style={{ color: colors.accent, fontWeight: '600' }}>Download now</Text>
            </Pressable>
          ) : null}
        </Card>
      ) : null}

      {!hasQuery ? (
        history.length > 0 ? (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Clock size={14} color={colors.textSecondary} />
                <Txt variant="small" style={{ fontWeight: '700', color: colors.textSecondary }}>
                  Recent searches
                </Txt>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setHistory([]);
                  void saveSearchHistory(kv, []);
                }}
                style={{ minHeight: 44, justifyContent: 'center' }}
              >
                <Text style={{ color: colors.accent, fontWeight: '600' }}>Clear</Text>
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {history.map((h) => (
                <Chip key={h} onPress={() => setQuery(h)}>
                  {h}
                </Chip>
              ))}
            </View>
          </View>
        ) : (
          <EmptyState icon={SearchIcon} title="Search the Gita" description="Try a chapter name, a verse like 2.47, a Sanskrit word, an English meaning, or a theme such as anger or peace." />
        )
      ) : pending ? (
        <View style={{ gap: 12 }} accessibilityLabel="Searching">
          <Skeleton height={80} radius={16} />
          <Skeleton height={80} radius={16} />
        </View>
      ) : total === 0 ? (
        <EmptyState
          icon={SearchIcon}
          title="No results"
          description={`Nothing matched “${debounced}”. Check the spelling, change the filters${missing.length ? ', or download more chapters to widen verse search' : ''}.`}
        />
      ) : (
        <View style={{ gap: 20 }}>
          {results.reference ? (
            <Pressable
              accessibilityRole="link"
              onPress={() => {
                remember(debounced);
                nav.navigate('Verse', { chapter: results.reference!.chapter, verse: results.reference!.verse });
              }}
              style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 16, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.accentSoft, paddingHorizontal: 16 }}
            >
              <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 15 }}>
                Go to verse {results.reference.chapter}.{results.reference.verse}
              </Text>
              <ArrowRight size={18} color={colors.accent} />
            </Pressable>
          ) : null}

          {results.chapters.length > 0 ? (
            <View style={{ gap: 8 }}>
              <Txt variant="small" style={{ fontWeight: '700', color: colors.textSecondary }}>
                Chapters
              </Txt>
              {results.chapters.map(({ chapter: c }) => (
                <Card
                  key={c.chapter_number}
                  accessibilityLabel={`Chapter ${c.chapter_number}, ${c.name}`}
                  onPress={() => {
                    remember(debounced);
                    nav.navigate('Chapter', { chapter: c.chapter_number });
                  }}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}
                >
                  <BookOpen size={18} color={colors.accent} />
                  <View style={{ flex: 1 }}>
                    <HighlightText text={`${c.chapter_number}. ${c.name}`} tokens={results.tokens} style={{ color: colors.text, fontWeight: '600', fontSize: 15 }} />
                    <HighlightText text={`${c.translation} · ${c.meaning.en}`} tokens={results.tokens} style={{ color: colors.textSecondary, fontSize: 12 }} />
                  </View>
                </Card>
              ))}
            </View>
          ) : null}

          {results.topics.length > 0 ? (
            <View style={{ gap: 8 }}>
              <Txt variant="small" style={{ fontWeight: '700', color: colors.textSecondary }}>
                Life topics
              </Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {results.topics.map(({ topic }) => (
                  <Pressable
                    key={topic.id}
                    accessibilityRole="link"
                    onPress={() => {
                      remember(debounced);
                      nav.navigate('Topic', { topicId: topic.id });
                    }}
                    style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 12 }}
                  >
                    <TopicIcon name={topic.icon} size={16} color={colors.accent} />
                    <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14 }}>
                      {topic.title} · {topic.titleHi}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {results.verses.length > 0 ? (
            <View style={{ gap: 12 }}>
              <Txt variant="small" style={{ color: colors.textSecondary }}>
                {results.verses.length}
                {results.truncated ? '+' : ''} {results.verses.length === 1 && !results.truncated ? 'verse' : 'verses'} found
              </Txt>
              {results.verses.map((hit) => (
                <Card
                  key={`${hit.chapter}.${hit.verse}`}
                  accessibilityLabel={`Verse ${hit.chapter}.${hit.verse}`}
                  onPress={() => {
                    remember(debounced);
                    nav.navigate('Verse', { chapter: hit.chapter, verse: hit.verse });
                  }}
                  style={{ gap: 4 }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text numberOfLines={1} style={{ flex: 1, color: colors.accent, fontWeight: '700', fontSize: 14 }}>
                      {hit.chapter}.{hit.verse}
                      {chapterNames.get(hit.chapter) ? <Text style={{ fontFamily: FONT.sanskrit }}> · {chapterNames.get(hit.chapter)}</Text> : null}
                    </Text>
                    <View style={{ backgroundColor: colors.accentSoft, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 }}>
                      <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 12 }}>{FIELD_LABEL[hit.field]}</Text>
                    </View>
                  </View>
                  <HighlightText text={hit.slok} tokens={results.tokens} numberOfLines={2} style={{ color: colors.text, fontFamily: FONT.sanskrit, fontSize: 17, lineHeight: 28 }} />
                  {hit.field !== 'sa' ? <HighlightText text={hit.snippet} tokens={results.tokens} style={{ color: colors.textSecondary, fontSize: 15, lineHeight: 22 }} /> : null}
                </Card>
              ))}
              {results.truncated ? (
                <Txt variant="tiny" center>
                  Showing the best 100 matches. Narrow the search with a filter.
                </Txt>
              ) : null}
            </View>
          ) : null}
        </View>
      )}
    </Screen>
  );
}
