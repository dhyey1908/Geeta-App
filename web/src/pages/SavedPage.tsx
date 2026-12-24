import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Bookmark, Plus, Search, StickyNote } from 'lucide-react'
import type { Bookmark as BookmarkItem, Note } from '@shared/types.ts'
import { filterBookmarks, sortBookmarks } from '@shared/bookmarks.ts'
import type { BookmarkSort } from '@shared/bookmarks.ts'
import { filterNotes, sortNotes } from '@shared/notes.ts'
import type { NoteSort } from '@shared/notes.ts'
import { shlokaLines } from '@shared/text.ts'
import { content } from '../services/index.ts'
import { useChapters } from '../hooks/useContent.ts'
import { useBookmarks, useNotes, useProgress } from '../hooks/useStore.ts'
import { formatDate } from '../components/common.tsx'
import { NoteCard, NoteEditor } from '../components/Notes.tsx'
import { BTN_PRIMARY, ConfirmDialog, EmptyState, Segmented } from '../components/ui.tsx'

function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="relative">
      <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        aria-label={label}
        className="box-border h-11 w-full rounded-full border border-outline bg-surface pl-10 pr-3 text-[15px] placeholder:text-muted"
      />
    </div>
  )
}

export default function SavedPage() {
  const { tab } = useParams()
  const navigate = useNavigate()
  const active = tab === 'notes' ? 'notes' : 'bookmarks'
  return (
    <div className="flex flex-col gap-3">
      <h1 className="pt-1 text-[28px] font-bold leading-tight">Saved</h1>
      <Segmented
        label="Saved section"
        value={active}
        onChange={(v) => navigate(`/saved/${v}`, { replace: true })}
        options={[
          { value: 'bookmarks', label: 'Bookmarks' },
          { value: 'notes', label: 'My notes' },
        ]}
      />
      {active === 'bookmarks' ? <BookmarksTab /> : <NotesTab />}
    </div>
  )
}

const BOOKMARK_SORTS: Array<{ value: BookmarkSort; label: string }> = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'chapter', label: 'Chapter & verse' },
]
const NOTE_SORTS: Array<{ value: NoteSort; label: string }> = [
  { value: 'recent', label: 'Recently edited' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'verse', label: 'Chapter & verse' },
]

/** A text button that steps through the sort orders. */
function SortButton<T extends string>({ options, value, onChange }: { options: Array<{ value: T; label: string }>; value: T; onChange: (v: T) => void }) {
  const i = options.findIndex((o) => o.value === value)
  return (
    <button type="button" aria-label={`Sorted: ${options[i].label}. Tap to change`} onClick={() => onChange(options[(i + 1) % options.length].value)} className="h-11 px-1 text-sm font-bold text-accent">
      {options[i].label}
    </button>
  )
}

function BookmarkRow({ item, name, onRemove }: { item: BookmarkItem; name?: string; onRemove: () => void }) {
  const [slok, setSlok] = useState<string | undefined>(item.slok)
  useEffect(() => {
    if (item.slok) return
    let cancelled = false
    content.getStoredVerse(item.chapter, item.verse).then((v) => !cancelled && v && setSlok(v.slok))
    return () => {
      cancelled = true
    }
  }, [item])
  const lines = slok ? shlokaLines(slok) : []

  return (
    <article className="animate-fade-up flex items-center gap-2 rounded-[18px] border border-line bg-surface py-3 pl-4 pr-2.5">
      <Link to={`/verse/${item.chapter}/${item.verse}`} className="flex min-w-0 flex-1 flex-col gap-1 text-fg">
        <span className="text-sm font-bold text-accent">
          {item.chapter}.{item.verse}
          {name ? <span className="font-deva"> · {name}</span> : null}
        </span>
        {lines.length > 0 ? (
          <span className="font-deva text-[17px] leading-[1.6]" lang="sa">
            {lines.slice(0, 2).map((l, i) => (
              <span key={i} className="block">
                {l}
              </span>
            ))}
          </span>
        ) : (
          <span className="text-sm text-muted">Open this verse to read it.</span>
        )}
        <span className="text-[13px] text-muted">Saved {formatDate(item.timestamp).toLowerCase() === 'today' ? 'today' : formatDate(item.timestamp)}</span>
      </Link>
      <button type="button" aria-label={`Remove bookmark ${item.chapter}.${item.verse}${name ? ` ${name}` : ''}`} onClick={onRemove} className="flex h-11 w-11 shrink-0 items-center justify-center text-accent">
        <Bookmark size={22} fill="currentColor" strokeLinejoin="round" aria-hidden />
      </button>
    </article>
  )
}

function BookmarksTab() {
  const { items, remove } = useBookmarks()
  const { chapters } = useChapters()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<BookmarkSort>('newest')
  const [removing, setRemoving] = useState<BookmarkItem | null>(null)
  const shown = useMemo(() => sortBookmarks(filterBookmarks(items, query), sort), [items, query, sort])
  const names = useMemo(() => new Map(chapters.map((c) => [c.chapter_number, c.name])), [chapters])

  if (items.length === 0) {
    return (
      <EmptyState
        icon={Bookmark}
        title="No bookmarks yet"
        description="Tap Save on any verse to keep it here for quick access."
        action={
          <Link to="/read" className={`${BTN_PRIMARY} mt-2`}>
            Start reading
          </Link>
        }
      />
    )
  }
  return (
    <div className="flex flex-col gap-2.5">
      <SearchBox value={query} onChange={setQuery} label="Search bookmarks (2.47 or Sanskrit text)" />
      <div className="flex items-center justify-between text-sm text-muted">
        <span>
          {shown.length} {shown.length === 1 ? 'bookmark' : 'bookmarks'}
        </span>
        <SortButton options={BOOKMARK_SORTS} value={sort} onChange={setSort} />
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={Search} title="No matching bookmarks" description={`Nothing matches “${query}”.`} />
      ) : (
        shown.map((b) => <BookmarkRow key={`${b.chapter}.${b.verse}`} item={b} name={names.get(b.chapter)} onRemove={() => setRemoving(b)} />)
      )}
      <ConfirmDialog
        open={removing !== null}
        title="Remove bookmark?"
        message={removing ? `Remove the bookmark for verse ${removing.chapter}.${removing.verse}?` : ''}
        confirmLabel="Remove"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) remove(removing.chapter, removing.verse)
          setRemoving(null)
        }}
      />
    </div>
  )
}

function NotesTab() {
  const { items, add, update, remove } = useNotes()
  const { state: progress } = useProgress()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<NoteSort>('recent')
  const [editing, setEditing] = useState<Note | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Note | null>(null)
  const shown = useMemo(() => sortNotes(filterNotes(items, query), sort), [items, query, sort])
  const current = editing && editing !== 'new' ? editing : null
  const last = progress.last

  return (
    <div className="flex flex-col gap-2.5">
      {items.length === 0 ? (
        <EmptyState icon={StickyNote} title="No notes yet" description="Write what a verse means to you. Your notes stay on this phone." />
      ) : (
        <>
          <SearchBox value={query} onChange={setQuery} label="Search notes" />
          <div className="flex items-center justify-between text-sm text-muted">
            <span>
              {shown.length} {shown.length === 1 ? 'note' : 'notes'}
            </span>
            <SortButton options={NOTE_SORTS} value={sort} onChange={setSort} />
          </div>
          {shown.length === 0 ? (
            <EmptyState icon={Search} title="No matching notes" description={`Nothing matches “${query}”.`} />
          ) : (
            shown.map((n) => <NoteCard key={n.id} note={n} showRef onOpen={() => setEditing(n)} />)
          )}
        </>
      )}
      <button type="button" onClick={() => setEditing('new')} className={`${BTN_PRIMARY} mt-1 self-end`}>
        <Plus size={18} strokeWidth={2.4} aria-hidden /> New note
      </button>
      <NoteEditor
        open={editing !== null}
        title={current ? 'Edit note' : 'New note'}
        initialText={current?.text ?? ''}
        chapter={current?.chapter ?? last?.chapter}
        verse={current?.verse ?? last?.verse}
        askVerse={!current}
        onClose={() => setEditing(null)}
        onSave={(text, ref) => (current ? update(current.id, text) : add(ref.chapter, ref.verse, text))}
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
    </div>
  )
}
