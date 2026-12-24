import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { FONT } from '../theme/fonts.ts';
import { Text } from '../theme/Text.tsx';
import { Pencil, Plus, StickyNote, Trash2 } from 'lucide-react-native';
import type { Note } from '@shared/types.ts';
import { notesForVerse } from '@shared/notes.ts';
import { useNotes } from '../hooks/useStore.ts';
import { notesStore } from '../services/index.ts';
import { useTheme } from '../theme/ThemeContext.tsx';
import { Button, Card, ConfirmDialog, IconButton, Modal, Txt } from './ui.tsx';
import { formatDate } from './common.tsx';

export function NoteEditor({
  open,
  title,
  initialText,
  onSave,
  onClose,
}: {
  open: boolean;
  title: string;
  initialText: string;
  onSave: (text: string) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const [text, setText] = useState(initialText);
  useEffect(() => {
    if (open) setText(initialText);
  }, [open, initialText]);

  const valid = text.trim().length > 0;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!valid}
            onPress={() => {
              onSave(text);
              onClose();
            }}
          >
            Save note
          </Button>
        </>
      }
    >
      <TextInput
        accessibilityLabel="Note text"
        value={text}
        onChangeText={setText}
        multiline
        autoFocus
        maxLength={5000}
        textAlignVertical="top"
        placeholder="What does this verse mean to you?"
        placeholderTextColor={colors.textSecondary}
        style={{
          minHeight: 160,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 12,
          padding: 12,
          fontSize: 16,
          fontFamily: FONT.body,
          color: colors.text,
          backgroundColor: colors.bg,
        }}
      />
      <Text style={{ color: colors.textSecondary, fontSize: 12, textAlign: 'right' }}>{text.length}/5000</Text>
    </Modal>
  );
}

export function NoteCard({ note, onEdit, onDelete, showRef }: { note: Note; onEdit: () => void; onDelete: () => void; showRef?: boolean }) {
  const edited = note.updatedAt > note.createdAt;
  return (
    <Card style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <Txt variant="tiny" style={{ flex: 1, marginTop: 4 }}>
          {showRef ? <Txt variant="accent">{`Verse ${note.chapter}.${note.verse}  `}</Txt> : null}
          Created {formatDate(note.createdAt)}
          {edited ? ` · Edited ${formatDate(note.updatedAt)}` : ''}
        </Txt>
        <View style={{ flexDirection: 'row', marginTop: -8, marginRight: -8 }}>
          <IconButton icon={Pencil} label="Edit note" onPress={onEdit} />
          <IconButton icon={Trash2} label="Delete note" onPress={onDelete} />
        </View>
      </View>
      <Txt variant="body">{note.text}</Txt>
    </Card>
  );
}

/** Notes for a single verse with add / edit / delete (delete requires confirmation). */
export function VerseNotes({ chapter, verse }: { chapter: number; verse: number }) {
  const { colors } = useTheme();
  const { add, update, remove } = useNotes();
  const items = notesForVerse(notesStore.get(), chapter, verse);
  const [editing, setEditing] = useState<Note | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Note | null>(null);

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt variant="heading" accessibilityRole="header">
          My notes
        </Txt>
        <Button variant="secondary" icon={Plus} onPress={() => setEditing('new')}>
          Add note
        </Button>
      </View>
      {items.length === 0 ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <StickyNote size={18} color={colors.textSecondary} />
          <Txt variant="muted">No notes for this verse yet.</Txt>
        </Card>
      ) : (
        items.map((n) => <NoteCard key={n.id} note={n} onEdit={() => setEditing(n)} onDelete={() => setDeleting(n)} />)
      )}
      <NoteEditor
        open={editing !== null}
        title={editing && editing !== 'new' ? `Edit note · ${chapter}.${verse}` : `New note · ${chapter}.${verse}`}
        initialText={editing && editing !== 'new' ? editing.text : ''}
        onClose={() => setEditing(null)}
        onSave={(text) => (editing && editing !== 'new' ? update(editing.id, text) : add(chapter, verse, text))}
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
