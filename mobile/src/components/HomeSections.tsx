import { Image, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, Flame, Play, Search, Share2, SlidersHorizontal } from 'lucide-react-native';
import { bindClosing, shlokaLines, truncate } from '@shared/text.ts';
import { continueTarget, currentStreak, overallProgress } from '@shared/progress.ts';
import { primaryTranslation } from '@shared/verseContent.ts';
import { SANSKRIT_LABELS as SA, adhyayaLabel, devanagariNumber, verseRefLabel } from '@shared/sanskrit.ts';
import { useChapters, useDailyShloka, useGujarati, useVerse } from '../hooks/useContent.ts';
import { useProgress, useSettings } from '../hooks/useStore.ts';
import { audioController } from '../lib/audioController.ts';
import { useApp } from '../context/AppContext.tsx';
import { useRootNav } from '../navigation/types.ts';
import { Text } from '../theme/Text.tsx';
import { FONT } from '../theme/fonts.ts';
import { HeroTone, useTheme } from '../theme/ThemeContext.tsx';
import { BodyText, ShlokaLines } from './VerseParts.tsx';
import { Skeleton, Txt } from './ui.tsx';

/** (label, topic) pairs for "How do you feel today?"; each opens the matching life topic. */
const FEELINGS = [
  { label: 'Angry', topic: 'anger' },
  { label: 'Afraid', topic: 'fear' },
  { label: 'Stressed', topic: 'stress-anxiety' },
  { label: 'Confused', topic: 'decision-making' },
  { label: 'Low', topic: 'self-confidence' },
] as const;

function RoundAction({ icon: Icon, label, onPress }: { icon: typeof Search; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={22} strokeWidth={2} color={colors.text} />
    </Pressable>
  );
}

/** Logo, app name, reading streak, search and settings. Replaces the native header on Home. */
export function HomeHeader() {
  const { colors } = useTheme();
  const nav = useRootNav();
  const { state } = useProgress();
  const streak = currentStreak(state);
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: insets.top + 8, paddingBottom: 6, paddingHorizontal: 16, backgroundColor: colors.bg }}>
      <Image source={require('../../assets/logo-small.png')} style={{ width: 44, height: 44, borderRadius: 12 }} accessibilityLabel="Gita Saarthi logo" accessibilityIgnoresInvertColors />
      <View style={{ flex: 1, minWidth: 0 }}>
        {/* The whole name always fits on its own line; the streak sits below it instead of squeezing it. */}
        <Text accessibilityRole="header" style={{ color: colors.text, fontFamily: FONT.sanskrit, fontSize: 20, lineHeight: 32, fontWeight: '700' }}>
          {SA.appName}
        </Text>
        {streak > 0 ? (
          <View accessibilityLabel={`${streak} day reading streak`} style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, height: 24, paddingHorizontal: 10, borderRadius: 12, backgroundColor: colors.accentSoft }}>
            <Flame size={13} color={colors.progress} fill={colors.progress} strokeWidth={0} />
            <Text style={{ color: colors.streak, fontSize: 12, fontWeight: '700' }}>
              {streak} {streak === 1 ? 'day' : 'days'} streak
            </Text>
          </View>
        ) : null}
      </View>
      <RoundAction icon={Search} label="Search" onPress={() => nav.navigate('Search')} />
      <RoundAction icon={SlidersHorizontal} label="Settings" onPress={() => nav.navigate('Settings')} />
    </View>
  );
}

function Pill({ children, onPress, filled, label }: { children: string; onPress: () => void; filled?: boolean; label?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? children}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 8,
        opacity: pressed ? 0.85 : 1,
        backgroundColor: filled ? colors.accent : 'transparent',
        borderWidth: filled ? 0 : 1.5,
        borderColor: colors.accent,
      })}
    >
      {filled ? <Play size={16} color={colors.onAccent} fill={colors.onAccent} strokeWidth={0} /> : null}
      <Text numberOfLines={1} style={{ color: filled ? colors.onAccent : colors.text, fontSize: 16, lineHeight: 22, fontWeight: filled ? '700' : '600', includeFontPadding: false }}>
        {children}
      </Text>
    </Pressable>
  );
}

/** Round share button next to Listen and Read meaning (a component of its own so it takes the hero card's colours). */
function ShareCircle({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Share today's shloka"
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.accent, opacity: pressed ? 0.85 : 1 })}
    >
      <Share2 size={18} strokeWidth={2} color={colors.accent} />
    </Pressable>
  );
}

/** Today's shloka on the teal hero card: the verse, a short meaning, Listen and Read meaning. */
export function HomeHero() {
  const nav = useRootNav();
  const { openShare } = useApp();
  const daily = useDailyShloka();
  const { settings } = useSettings();
  const { verse } = useVerse(daily?.chapter ?? 1, daily?.verse ?? 1);
  const ready = !!daily && !!verse && verse.chapter === daily.chapter && verse.verse === daily.verse;
  const { state: gu } = useGujarati(ready ? verse : null, settings.preferredLanguage === 'gu');

  let meaning = '';
  let lang: 'hi' | 'gu' | 'en' = 'hi';
  if (ready) {
    if (settings.preferredLanguage === 'gu' && gu.status === 'ready') {
      meaning = gu.text;
      lang = 'gu';
    } else {
      lang = settings.preferredLanguage === 'en' ? 'en' : 'hi';
      meaning = primaryTranslation(verse, lang)?.text ?? '';
    }
  }

  return (
    <HeroTone>
      <HeroCard>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <HeroLabel>TODAY'S SHLOKA</HeroLabel>
          {daily ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <HeroLabel deva>{`${adhyayaLabel(daily.chapter)} · ${devanagariNumber(daily.verse)}`}</HeroLabel>
              <ShareCircle onPress={() => openShare({ chapter: daily.chapter, verse: daily.verse })} />
            </View>
          ) : null}
        </View>
        {!ready ? (
          <View style={{ gap: 10, alignItems: 'center', paddingVertical: 4 }} accessibilityLabel="Loading today's shloka">
            <Skeleton width="60%" height={20} />
            <Skeleton width="66%" height={20} />
            <Skeleton width="50%" height={20} />
          </View>
        ) : (
          <>
            <ShlokaLines lines={shlokaLines(verse.slok)} size={21} />
            {meaning ? (
              <BodyText lang={lang} size={15}>
                {truncate(bindClosing(meaning), 220)}
              </BodyText>
            ) : null}
          </>
        )}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pill
            filled
            label="Listen to today's shloka"
            onPress={() => {
              if (!daily) return;
              void audioController.play(daily.chapter, daily.verse);
              nav.navigate('Verse', { chapter: daily.chapter, verse: daily.verse });
            }}
          >
            Listen
          </Pill>
          <Pill onPress={() => (daily ? nav.navigate('Verse', { chapter: daily.chapter, verse: daily.verse }) : nav.navigate('Tabs', { screen: 'Read' }))}>Read meaning</Pill>
        </View>
      </HeroCard>
    </HeroTone>
  );
}

function HeroCard({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return <View style={{ backgroundColor: colors.surface, borderRadius: 24, paddingHorizontal: 20, paddingVertical: 18, gap: 10 }}>{children}</View>;
}

function HeroLabel({ children, deva }: { children: string; deva?: boolean }) {
  const { colors } = useTheme();
  return <Text style={{ color: colors.accent, fontSize: 13, fontWeight: '600', fontFamily: deva ? FONT.sanskrit : undefined }}>{children}</Text>;
}

/** One-tap way back to the last verse, with overall progress. */
export function HomeContinue() {
  const nav = useRootNav();
  const { colors } = useTheme();
  const { chapters } = useChapters();
  const { state } = useProgress();
  const target = continueTarget(state);
  const overall = overallProgress(state);
  const chapter = target ? chapters.find((c) => c.chapter_number === target.chapter) : undefined;
  const go = () => nav.navigate('Verse', target ? { chapter: target.chapter, verse: target.verse } : { chapter: 1, verse: 1 });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={target ? `Continue reading ${verseRefLabel(target.chapter, target.verse)}` : 'Start reading chapter 1'}
      onPress={go}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 76, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, opacity: pressed ? 0.9 : 1 })}
    >
      <View style={{ width: 50, height: 50, borderRadius: 25, borderWidth: 5, borderColor: overall.read > 0 ? colors.progress : colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700', fontFamily: FONT.sanskrit }}>{devanagariNumber(target?.chapter ?? 1)}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{target ? 'Continue reading' : 'Start your journey'}</Text>
        <Text numberOfLines={1} style={{ color: colors.text, fontSize: 17, fontWeight: '700', fontFamily: FONT.sanskrit, lineHeight: 26 }}>
          {target ? `${chapter?.name ?? adhyayaLabel(target.chapter)} · ${verseRefLabel(target.chapter, target.verse).replace(/^.*·\s*/, '')}` : 'Begin with Chapter 1'}
        </Text>
      </View>
      <ChevronRight size={20} color={colors.accent} strokeWidth={2.4} />
    </Pressable>
  );
}

/** "How do you feel today?": five feelings that open a life topic, plus All topics. */
export function HomeFeelings() {
  const nav = useRootNav();
  const { colors } = useTheme();
  const chip = { flexBasis: '31%', flexGrow: 1, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' } as const;
  return (
    <View style={{ gap: 8 }}>
      <Txt variant="heading" accessibilityRole="header" style={{ fontSize: 16, fontWeight: '700' }}>
        How do you feel today?
      </Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {FEELINGS.map((f) => (
          <Pressable key={f.topic} accessibilityRole="button" onPress={() => nav.navigate('Topic', { topicId: f.topic })} style={[chip, { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }]}>
            <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600' }}>{f.label}</Text>
          </Pressable>
        ))}
        <Pressable accessibilityRole="button" onPress={() => nav.navigate('Tabs', { screen: 'Explore' })} style={[chip, { backgroundColor: colors.hero }]}>
          <Text style={{ color: colors.onHero, fontSize: 14, fontWeight: '600' }}>All topics</Text>
        </Pressable>
      </View>
    </View>
  );
}
