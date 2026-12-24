import { bindClosing } from '@shared/text.ts';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Text } from '../theme/Text.tsx';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { Bookmark, Search, StickyNote, Trash2 } from 'lucide-react-native';
import type { Bookmark as BookmarkItem, Note } from '@shared/types.ts';
import { filterBookmarks, sortBookmarks } from '@shared/bookmarks.ts';
import type { BookmarkSort } from '@shared/bookmarks.ts';
import { filterNotes, sortNotes } from '@shared/notes.ts';
import type { NoteSort } from '@shared/notes.ts';
import { content } from '../services/index.ts';
import { useBookmarks, useNotes } from '../hooks/useStore.ts';
import { useRootNav } from '../navigation/types.ts';
import type { TabParamList } from '../navigation/types.ts';
import { FONT } from '../theme/fonts.ts';
import { verseRefLabel } from '@shared/sanskrit.ts';
import { useTheme } from '../theme/ThemeContext.tsx';
import { formatDate } from '../components/common.tsx';
import { NoteCard, NoteEditor } from '../components/Notes.tsx';
import { Button, Card, ConfirmDialog, EmptyState, IconButton, PageHeader, Screen, Segmented, Select, Txt } from '../components/ui.tsx';

type Tab = 'bookmarks' | 'notes';

function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ justifyContent: 'center' }}>
      <Search size={18} color={colors.textSecondary} style={{ position: 'absolute', left: 12, zIndex: 1 }} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={label}
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel={label}
        autoCorrect={false}
        style={{ minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingLeft: 40, paddingRight: 12, fontSize: 16, fontFamily: FONT.body, color: colors.text }}
      />
    </View>
  );
}

export default function SavedScreen({ route }: BottomTabScreenProps<TabParamList, 'Saved'>) {
  const [active, setActive] = useState<Tab>(route.params?.tab ?? 'bookmarks');
  // Quick links on Home deep-link into a specific tab.
  useEffect(() => {
    if (route.params?.tab) setActive(route.params.tab);
  }, [route.params?.tab]);

  return (
    <Screen>
      <PageHeader title="Saved" subtitle="Your bookmarks and personal notes, stored on this device" />
      <Segmented
        label="Saved section"
        value={active}
        onChange={setActive}
        options={[
          { value: 'bookmarks', label: 'Bookmarks' },
          { value: 'notes', label: 'My Notes' },
        ]}
      />
      {active === 'bookmarks' ? <BookmarksTab /> : <NotesTab />}
    </Screen>
  );
}

function StartReading() {
  const nav = useRootNav();
  return <Button onPress={() => nav.navigate('Tabs', { screen: 'Read' })}>Start reading</Button>;
}

function BookmarkRow({ item, onRemove }: { item: BookmarkItem; onRemove: () => void }) {
  const nav = useRootNav();
  const { colors } = useTheme();
  const [slok, setSlok] = useState<string | undefined>(item.slok);
  useEffect(() => {
    if (item.slok) return;
    let cancelled = false;
    content.getStoredVerse(item.chapter, item.verse).then((v) => !cancelled && v && setSlok(v.slok));
    return () => {
      cancelled = true;
    };
  }, [item]);

  return (
    <Card style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Open verse ${item.chapter}.${item.verse}`}
        onPress={() => nav.navigate('Verse', { chapter: item.chapter, verse: item.verse })}
        style={{ flex: 1, gap: 2 }}
      >
        <Txt variant="accent" style={{ fontSize: 14, lineHeight: 20, fontFamily: FONT.sanskrit }}>
          {verseRefLabel(item.chapter, item.verse)}
        </Txt>
        <Txt variant="tiny">Saved {formatDate(item.timestamp)}</Txt>
        {slok ? (
          <Text numberOfLines={3} style={{ marginTop: 8, fontSize: 17, lineHeight: 28, fontWeight: '600', color: colors.text }}>
            {bindClosing(slok)}
          </Text>
        ) : (
          <Txt variant="muted" style={{ marginTop: 8 }}>
            Open this verse to read it.
          </Txt>
        )}
      </Pressable>
      <View style={{ marginTop: -8, marginRight: -8 }}>
        <IconButton icon={Trash2} label={`Remove bookmark ${item.chapter}.${item.verse}`} onPress={onRemove} />
      </View>
    </Card>
  );
}

function BookmarksTab() {
  const { items, remove } = useBookmarks();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<BookmarkSort>('newest');
  const [removing, setRemoving] = useState<BookmarkItem | null>(null);
  const shown = useMemo(() => sortBookmarks(filterBookmarks(items, query), sort), [items, query, sort]);

  if (items.length === 0) {
    return <EmptyState icon={Bookmark} title="No bookmarks yet" description="Tap the bookmark icon on any verse to keep it here for quick access." action={<StartReading />} />;
  }
  return (
    <View style={{ gap: 16 }}>
      <SearchBox value={query} onChange={setQuery} label="Search bookmarks (2.47 or Sanskrit text)" />
      <Select
        label="Sort by"
        value={sort}
        onChange={setSort}
        options={[
          { value: 'newest', label: 'Newest first' },
          { value: 'oldest', label: 'Oldest first' },
          { value: 'chapter', label: 'Chapter & verse' },
        ]}
      />
      {shown.length === 0 ? (
        <EmptyState icon={Search} title="No matching bookmarks" description={`Nothing matches “${query}”.`} />
      ) : (
        shown.map((b) => <BookmarkRow key={`${b.chapter}.${b.verse}`} item={b} onRemove={() => setRemoving(b)} />)
      )}
      <ConfirmDialog
        open={removing !== null}
        title="Remove bookmark?"
        message={removing ? `Remove the bookmark for verse ${removing.chapter}.${removing.verse}?` : ''}
        confirmLabel="Remove"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) remove(removing.chapter, removing.verse);
          setRemoving(null);
        }}
      />
    </View>
  );
}

function NotesTab() {
  const nav = useRootNav();
  const { colors } = useTheme();
  const { items, update, remove } = useNotes();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<NoteSort>('recent');
  const [editing, setEditing] = useState<Note | null>(null);
  const [deleting, setDeleting] = useState<Note | null>(null);
  const shown = useMemo(() => sortNotes(filterNotes(items, query), sort), [items, query, sort]);

  if (items.length === 0) {
    return <EmptyState icon={StickyNote} title="No notes yet" description="Open any verse and add a personal note to record what it means to you." action={<StartReading />} />;
  }
  return (
    <View style={{ gap: 16 }}>
      <SearchBox value={query} onChange={setQuery} label="Search notes" />
      <Select
        label="Sort by"
        value={sort}
        onChange={setSort}
        options={[
          { value: 'recent', label: 'Recently edited' },
          { value: 'oldest', label: 'Oldest first' },
          { value: 'verse', label: 'Chapter & verse' },
        ]}
      />
      {shown.length === 0 ? (
        <EmptyState icon={Search} title="No matching notes" description={`Nothing matches “${query}”.`} />
      ) : (
        shown.map((n) => (
          <View key={n.id} style={{ gap: 4 }}>
            <NoteCard note={n} showRef onEdit={() => setEditing(n)} onDelete={() => setDeleting(n)} />
            <Pressable accessibilityRole="link" onPress={() => nav.navigate('Verse', { chapter: n.chapter, verse: n.verse })} style={{ minHeight: 44, justifyContent: 'center', marginLeft: 4 }}>
              <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 14 }}>
                Open verse {n.chapter}.{n.verse}
              </Text>
            </Pressable>
          </View>
        ))
      )}
      <NoteEditor
        open={editing !== null}
        title={editing ? `Edit note · ${editing.chapter}.${editing.verse}` : 'Edit note'}
        initialText={editing?.text ?? ''}
        onClose={() => setEditing(null)}
        onSave={(text) => editing && update(editing.id, text)}
      />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this note?"
        message="This note will be permanently deleted from this device."
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) remove(deleting.id);
          setDeleting(null);
        }}
      />
    </View>
  );
}
