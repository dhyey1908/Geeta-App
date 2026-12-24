import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Bookmark, Search, StickyNote, Trash2 } from 'lucide-react'
import type { Bookmark as BookmarkItem, Note } from '@shared/types.ts'
import { filterBookmarks, sortBookmarks } from '@shared/bookmarks.ts'
import type { BookmarkSort } from '@shared/bookmarks.ts'
import { filterNotes, sortNotes } from '@shared/notes.ts'
import type { NoteSort } from '@shared/notes.ts'
import { content } from '../services/index.ts'
import { useBookmarks, useNotes } from '../hooks/useStore.ts'
import { formatDate } from '../components/common.tsx'
import { NoteCard, NoteEditor } from '../components/Notes.tsx'
import { Card, ConfirmDialog, EmptyState, IconButton, PageHeader, Segmented, Select } from '../components/ui.tsx'
import { verseRefLabel } from '@shared/sanskrit.ts'

function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="relative flex-1">
      <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        aria-label={label}
        className="min-h-11 w-full rounded-xl border border-line bg-surface pl-10 pr-3 text-base"
      />
    </div>
  )
}

export default function SavedPage() {
  const { tab } = useParams()
  const navigate = useNavigate()
  const active = tab === 'notes' ? 'notes' : 'bookmarks'
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader tab title="Saved" subtitle="Your bookmarks and personal notes, stored on this device" />
      <div className="mb-4">
        <Segmented
          label="Saved section"
          value={active}
          onChange={(v) => navigate(`/saved/${v}`, { replace: true })}
          options={[
            { value: 'bookmarks', label: 'Bookmarks' },
            { value: 'notes', label: 'My Notes' },
          ]}
        />
      </div>
      {active === 'bookmarks' ? <BookmarksTab /> : <NotesTab />}
    </div>
  )
}

function BookmarkRow({ item, onRemove }: { item: BookmarkItem; onRemove: () => void }) {
  const [slok, setSlok] = useState<string | undefined>(item.slok)
  useEffect(() => {
    if (item.slok) return
    let cancelled = false
    content.getStoredVerse(item.chapter, item.verse).then((v) => !cancelled && v && setSlok(v.slok))
    return () => {
      cancelled = true
    }
  }, [item])

  return (
    <Card className="animate-fade-up">
      <div className="flex items-start justify-between gap-2">
        <Link to={`/verse/${item.chapter}/${item.verse}`} className="min-w-0 flex-1">
          <p className="font-deva text-sm font-bold text-accent">
            {verseRefLabel(item.chapter, item.verse)}
          </p>
          <p className="text-xs text-muted">Saved {formatDate(item.timestamp)}</p>
          {slok ? (
            <p className="sanskrit mt-2 line-clamp-3 text-base font-semibold" lang="sa" style={{ fontSize: '1.05rem' }}>
              {slok}
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted">Open this verse to read it.</p>
          )}
        </Link>
        <IconButton icon={Trash2} label={`Remove bookmark ${item.chapter}.${item.verse}`} onClick={onRemove} className="-mr-2 -mt-2" />
      </div>
    </Card>
  )
}

function BookmarksTab() {
  const { items, remove } = useBookmarks()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<BookmarkSort>('newest')
  const [removing, setRemoving] = useState<BookmarkItem | null>(null)
  const shown = useMemo(() => sortBookmarks(filterBookmarks(items, query), sort), [items, query, sort])

  if (items.length === 0) {
    return (
      <EmptyState
        icon={Bookmark}
        title="No bookmarks yet"
        description="Tap the bookmark icon on any verse to keep it here for quick access."
        action={
          <Link to="/read" className="inline-flex min-h-11 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent">
            Start reading
          </Link>
        }
      />
    )
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <SearchBox value={query} onChange={setQuery} label="Search bookmarks (2.47 or Sanskrit text)" />
        <Select label="Sort by" value={sort} onChange={(v) => setSort(v as BookmarkSort)} className="w-44">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="chapter">Chapter & verse</option>
        </Select>
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={Search} title="No matching bookmarks" description={`Nothing matches “${query}”.`} />
      ) : (
        <div className="space-y-3">
          {shown.map((b) => (
            <BookmarkRow key={`${b.chapter}.${b.verse}`} item={b} onRemove={() => setRemoving(b)} />
          ))}
        </div>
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
  const { items, update, remove } = useNotes()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<NoteSort>('recent')
  const [editing, setEditing] = useState<Note | null>(null)
  const [deleting, setDeleting] = useState<Note | null>(null)
  const shown = useMemo(() => sortNotes(filterNotes(items, query), sort), [items, query, sort])

  if (items.length === 0) {
    return (
      <EmptyState
        icon={StickyNote}
        title="No notes yet"
        description="Open any verse and add a personal note to record what it means to you."
        action={
          <Link to="/read" className="inline-flex min-h-11 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent">
            Start reading
          </Link>
        }
      />
    )
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <SearchBox value={query} onChange={setQuery} label="Search notes" />
        <Select label="Sort by" value={sort} onChange={(v) => setSort(v as NoteSort)} className="w-44">
          <option value="recent">Recently edited</option>
          <option value="oldest">Oldest first</option>
          <option value="verse">Chapter & verse</option>
        </Select>
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={Search} title="No matching notes" description={`Nothing matches “${query}”.`} />
      ) : (
        <div className="space-y-3">
          {shown.map((n) => (
            <div key={n.id} className="space-y-1">
              <NoteCard note={n} showRef onEdit={() => setEditing(n)} onDelete={() => setDeleting(n)} />
              <Link to={`/verse/${n.chapter}/${n.verse}`} className="ml-1 inline-flex min-h-9 items-center text-sm font-semibold text-accent">
                Open verse {n.chapter}.{n.verse}
              </Link>
            </div>
          ))}
        </div>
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
          if (deleting) remove(deleting.id)
          setDeleting(null)
        }}
      />
    </div>
  )
}
