import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import type { Note } from '@shared/types.ts'
import { isValidVerseRef } from '@shared/constants.ts'
import { shlokaLines } from '@shared/text.ts'
import { notesForVerse } from '@shared/notes.ts'
import { useVerse } from '../hooks/useContent.ts'
import { useNotes } from '../hooks/useStore.ts'
import { notesStore } from '../services/index.ts'
import { parseGoTo } from '../lib/parseGoTo.ts'
import { BTN_PRIMARY, ConfirmDialog, Modal } from './ui.tsx'
import { formatDate } from './common.tsx'

/** First lines of the shloka, shown in the accent colour above the note box. */
function FirstLine({ chapter, verse }: { chapter: number; verse: number }) {
  const { verse: v } = useVerse(chapter, verse)
  const lines = v ? shlokaLines(v.slok).slice(0, 2) : []
  return (
    <p className="min-h-6 font-deva text-base text-accent" lang="sa">
      {lines.map((l, i) => (
        <span key={i} className="block">
          {l}
        </span>
      ))}
    </p>
  )
}

/**
 * Bottom sheet for writing or editing a note. With `askVerse` it also asks which verse the note is about
 * (used from the Saved screen, where no verse is open).
 */
export function NoteEditor({
  open,
  title,
  initialText,
  chapter,
  verse,
  askVerse,
  onSave,
  onClose,
  onDelete,
}: {
  open: boolean
  title: string
  initialText: string
  chapter?: number
  verse?: number
  askVerse?: boolean
  onSave: (text: string, ref: { chapter: number; verse: number }) => void
  onClose: () => void
  onDelete?: () => void
}) {
  const [text, setText] = useState(initialText)
  const [verseText, setVerseText] = useState(chapter && verse ? `${chapter}.${verse}` : '')
  useEffect(() => {
    if (open) {
      setText(initialText)
      setVerseText(chapter && verse ? `${chapter}.${verse}` : '')
    }
  }, [open, initialText, chapter, verse])

  const parsed = askVerse ? parseGoTo(verseText) : chapter && verse ? { chapter, verse } : null
  const ref = parsed && parsed.verse !== null && isValidVerseRef(parsed.chapter, parsed.verse) ? { chapter: parsed.chapter, verse: parsed.verse } : null
  const valid = text.trim().length > 0 && ref !== null
  const heading = askVerse ? (ref ? `${title} · ${ref.chapter}.${ref.verse}` : title) : title

  return (
    <Modal open={open} onClose={onClose} title={heading}>
      <div className="flex flex-col gap-3">
        {askVerse && (
          <div className="flex flex-col gap-1">
            <label htmlFor="note-verse" className="text-sm text-muted">
              Which verse is this about?
            </label>
            <input
              id="note-verse"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={verseText}
              onChange={(e) => setVerseText(e.target.value)}
              placeholder="For example 2.47"
              aria-invalid={verseText !== '' && !ref}
              className="box-border h-12 rounded-[14px] border border-outline bg-surface px-3.5 text-base"
            />
            {verseText !== '' && !ref && (
              <p role="alert" className="text-sm text-danger">
                That verse does not exist. Type a chapter and verse like 2.47.
              </p>
            )}
          </div>
        )}
        {ref && <FirstLine chapter={ref.chapter} verse={ref.verse} />}
        <label htmlFor="note-text" className="text-sm text-muted">
          What does this verse tell you today?
        </label>
        <textarea
          id="note-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoFocus={!askVerse}
          maxLength={5000}
          placeholder="Write your thought"
          className="box-border h-[150px] resize-none rounded-2xl border-2 border-accent bg-surface px-3.5 py-3 text-[17px] leading-normal text-fg placeholder:text-muted"
        />
        <button
          type="button"
          disabled={!valid}
          onClick={() => {
            if (!ref) return
            onSave(text, ref)
            onClose()
          }}
          className={BTN_PRIMARY}
        >
          Save note
        </button>
        {onDelete && (
          <div className="flex items-center justify-between">
            {ref && (
              <Link to={`/verse/${ref.chapter}/${ref.verse}`} className="flex min-h-11 items-center text-sm font-semibold text-accent underline">
                Open verse {ref.chapter}.{ref.verse}
              </Link>
            )}
            <button type="button" onClick={onDelete} className="min-h-11 px-2 text-sm font-bold text-danger">
              Delete note
            </button>
          </div>
        )}
      </div>
    </Modal>
  )
}

/** A saved note as a card; the whole card opens the editor. */
export function NoteCard({ note, onOpen, showRef }: { note: Note; onOpen: () => void; showRef?: boolean }) {
  const edited = note.updatedAt > note.createdAt
  return (
    <button type="button" onClick={onOpen} aria-label={`Edit note on verse ${note.chapter}.${note.verse}`} className="animate-fade-up flex w-full flex-col gap-1.5 rounded-[18px] border border-line bg-surface px-4 py-3.5 text-left">
      <span className="flex justify-between gap-2 text-sm">
        <span className="font-bold text-accent">{showRef ? `Verse ${note.chapter}.${note.verse}` : edited ? 'Edited' : 'Note'}</span>
        <span className="text-muted">{formatDate(note.updatedAt || note.createdAt)}</span>
      </span>
      <span className="whitespace-pre-wrap break-words text-[17px] leading-[1.55]">{note.text}</span>
    </button>
  )
}

/** Notes for a single verse: the existing ones, and the "Add a note" row that opens the sheet. */
export function VerseNotes({ chapter, verse }: { chapter: number; verse: number }) {
  const { add, update, remove } = useNotes()
  const items = notesForVerse(notesStore.get(), chapter, verse)
  const [editing, setEditing] = useState<Note | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Note | null>(null)
  const current = editing && editing !== 'new' ? editing : null

  return (
    <section aria-label="My notes" className="flex flex-col gap-3.5">
      {items.map((n) => (
        <NoteCard key={n.id} note={n} onOpen={() => setEditing(n)} />
      ))}
      <button type="button" onClick={() => setEditing('new')} className="flex min-h-[52px] items-center justify-between rounded-2xl border border-line bg-surface px-4 text-base font-semibold">
        Add a note
        <Plus size={18} strokeWidth={2.4} aria-hidden />
      </button>
      <NoteEditor
        open={editing !== null}
        title={current ? 'Edit note' : 'New note'}
        initialText={current ? current.text : ''}
        chapter={chapter}
        verse={verse}
        onClose={() => setEditing(null)}
        onSave={(text) => (current ? update(current.id, text) : add(chapter, verse, text))}
        onDelete={current ? () => setDeleting(current) : undefined}
      />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this note?"
        message="This note will be permanently deleted from this device."
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) remove(deleting.id)
          setDeleting(null)
          setEditing(null)
        }}
      />
    </section>
  )
}
