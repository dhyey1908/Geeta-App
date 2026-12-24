import { useMemo } from 'react';
import type { StyleProp, TextStyle } from 'react-native';
import { Text } from '../theme/Text.tsx';
import { Bookmark, Share2 } from 'lucide-react-native';
import { splitByMatches } from '@shared/text.ts';
import { useBookmarks } from '../hooks/useStore.ts';
import { useApp } from '../context/AppContext.tsx';
import { useTheme } from '../theme/ThemeContext.tsx';
import { IconButton } from './ui.tsx';

export function HighlightText({ text, tokens, style, numberOfLines }: { text: string; tokens: readonly string[]; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const { colors } = useTheme();
  const parts = useMemo(() => splitByMatches(text, tokens), [text, tokens]);
  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {parts.map((p, i) => (p.match ? (
        <Text key={i} style={{ backgroundColor: colors.highlight, color: colors.text }}>
          {p.text}
        </Text>
      ) : (
        p.text
      )))}
    </Text>
  );
}

export function BookmarkButton({ chapter, verse, slok, outlined }: { chapter: number; verse: number; slok?: string; outlined?: boolean }) {
  const { isBookmarked, toggle } = useBookmarks();
  const active = isBookmarked(chapter, verse);
  return (
    <IconButton
      icon={Bookmark}
      active={active}
      outlined={outlined}
      label={active ? `Remove bookmark ${chapter}.${verse}` : `Bookmark ${chapter}.${verse}`}
      onPress={() => toggle({ chapter, verse, slok })}
    />
  );
}

export function ShareButton({ chapter, verse, outlined }: { chapter: number; verse: number; outlined?: boolean }) {
  const { openShare } = useApp();
  return <IconButton icon={Share2} outlined={outlined} label={`Share verse ${chapter}.${verse}`} onPress={() => openShare({ chapter, verse })} />;
}

export function formatDate(timestamp: number): string {
  if (!timestamp) return '';
  return new Date(timestamp).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
