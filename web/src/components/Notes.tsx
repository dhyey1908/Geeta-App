import { useEffect, useState } from 'react'
import { Pencil, Plus, StickyNote, Trash2 } from 'lucide-react'
import type { Note } from '@shared/types.ts'
import { notesForVerse } from '@shared/notes.ts'
import { useNotes } from '../hooks/useStore.ts'
import { notesStore } from '../services/index.ts'
import { Button, Card, ConfirmDialog, IconButton, Modal } from './ui.tsx'
import { formatDate } from './common.tsx'

export function NoteEditor({
  open,
  title,
  initialText,
  onSave,
  onClose,
}: {
  open: boolean
  title: string
  initialText: string
  onSave: (text: string) => void
  onClose: () => void
}) {
  const [text, setText] = useState(initialText)
  useEffect(() => {
    if (open) setText(initialText)
  }, [open, initialText])

  const valid = text.trim().length > 0
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!valid}
            onClick={() => {
              onSave(text)
              onClose()
            }}
          >
            Save note
          </Button>
        </>
      }
    >
      <label htmlFor="note-text" className="sr-only">
        Note text
      </label>
      <textarea
        id="note-text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={7}
        autoFocus
        maxLength={5000}
        placeholder="What does this verse mean to you?"
        className="w-full resize-y rounded-xl border border-line bg-bg p-3 text-base"
      />
      <p className="mt-1 text-right text-xs text-muted">{text.length}/5000</p>
    </Modal>
  )
}

export function NoteCard({ note, onEdit, onDelete, showRef }: { note: Note; onEdit: () => void; onDelete: () => void; showRef?: boolean }) {
  const edited = note.updatedAt > note.createdAt
  return (
    <Card className="animate-fade-up">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 text-xs text-muted">
          {showRef && <span className="mr-2 font-bold text-accent">Verse {note.chapter}.{note.verse}</span>}
          <span>Created {formatDate(note.createdAt)}</span>
          {edited && <span> · Edited {formatDate(note.updatedAt)}</span>}
        </div>
        <div className="-mr-2 -mt-2 flex shrink-0">
          <IconButton icon={Pencil} label="Edit note" onClick={onEdit} />
          <IconButton icon={Trash2} label="Delete note" onClick={onDelete} />
        </div>
      </div>
      <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">{note.text}</p>
    </Card>
  )
}

/** Notes for a single verse with add / edit / delete (delete requires confirmation). */
export function VerseNotes({ chapter, verse }: { chapter: number; verse: number }) {
  const { add, update, remove } = useNotes()
  const items = notesForVerse(notesStore.get(), chapter, verse)
  const [editing, setEditing] = useState<Note | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Note | null>(null)

  return (
    <section aria-labelledby="notes-heading" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 id="notes-heading" className="font-serif text-lg font-bold">
          My notes
        </h2>
        <Button variant="secondary" icon={Plus} onClick={() => setEditing('new')}>
          Add note
        </Button>
      </div>
      {items.length === 0 ? (
        <Card className="flex items-center gap-3 text-sm text-muted">
          <StickyNote size={18} aria-hidden /> No notes for this verse yet.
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
          if (deleting) remove(deleting.id)
          setDeleting(null)
        }}
      />
    </section>
  )
}
