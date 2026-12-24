import { useGoBack } from '../lib/useGoBack.ts'
import { useEffect, useId, useRef } from 'react'
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ChevronLeft, Loader2, WifiOff, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('rounded-card border border-line bg-surface p-4', className)} {...rest} />
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  icon?: LucideIcon
  loading?: boolean
}

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent hover:opacity-90',
  secondary: 'bg-surface text-accent border border-outline hover:border-accent',
  ghost: 'text-accent hover:bg-surface-alt',
  danger: 'bg-danger text-white hover:opacity-90',
}

export function Button({ variant = 'primary', icon: Icon, loading, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={cx(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 py-2 text-sm font-semibold transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none',
        VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 size={16} className="animate-spin" aria-hidden /> : Icon ? <Icon size={16} aria-hidden /> : null}
      {children}
    </button>
  )
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon
  label: string
  active?: boolean
}

export function IconButton({ icon: Icon, label, active, className, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cx(
        'inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-surface-alt disabled:opacity-40',
        active ? 'text-accent' : 'text-muted',
        className,
      )}
      {...rest}
    >
      <Icon size={20} strokeWidth={1.75} fill={active ? 'currentColor' : 'none'} aria-hidden />
    </button>
  )
}

export function Chip({ selected, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cx(
        'inline-flex min-h-11 items-center rounded-full border px-3.5 py-1 text-sm font-medium transition-colors',
        selected ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface text-fg hover:border-accent',
        className,
      )}
      {...rest}
    />
  )
}

export function ProgressBar({ value, label, className }: { value: number; label: string; className?: string }) {
  const pct = Math.max(0, Math.min(1, value))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct * 100)}
      className={cx('h-1.5 w-full overflow-hidden rounded-full bg-surface-high', className)}
    >
      <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${pct * 100}%` }} />
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('skeleton', className)} aria-hidden />
}

export function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-alt text-accent">
        <Icon size={26} aria-hidden />
      </div>
      <h2 className="font-serif text-xl font-semibold">{title}</h2>
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {action}
    </div>
  )
}

export function ErrorState({ message, onRetry, offline }: { message: string; onRetry?: () => void; offline?: boolean }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-alt text-danger">
        {offline ? <WifiOff size={26} aria-hidden /> : <AlertTriangle size={26} aria-hidden />}
      </div>
      <p className="max-w-md text-sm">{message}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="font-serif text-xl font-semibold">{children}</h2>
      {action}
    </div>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: ReadonlyArray<{ value: T; label: string }>
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex w-full flex-wrap gap-1 rounded-2xl bg-surface-alt p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            'min-h-11 flex-1 rounded-xl px-3 text-[15px] font-semibold transition-colors',
            o.value === value ? 'bg-seg text-accent shadow-sm' : 'text-muted hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string; disabled?: boolean }) {
  const id = useId()
  return (
    <label htmlFor={id} className={cx('flex min-h-11 cursor-pointer items-center justify-between gap-4 py-1', disabled && 'cursor-not-allowed opacity-60')}>
      <span className="min-w-0 flex-1">
        <span className="block text-sm">{label}</span>
        {description && <span className="block text-xs text-muted">{description}</span>}
      </span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className="relative h-7 w-12 shrink-0 rounded-full bg-outline transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-6 after:w-6 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-accent peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
      />
    </label>
  )
}

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      previous?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ background: 'var(--c-overlay)' }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cx('animate-fade-up flex max-h-[92vh] w-full flex-col rounded-t-[28px] bg-surface shadow-xl outline-none', wide ? 'max-w-3xl' : 'max-w-[480px]')}
      >
        <div aria-hidden className="mx-auto mt-2.5 h-1.5 w-11 rounded-full bg-outline" />
        <div className="flex items-center justify-between px-5 pb-1 pt-2">
          <h2 id={titleId} className="text-xl font-bold">
            {title}
          </h2>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </div>
        <div className="scroll-thin overflow-y-auto px-5 py-3">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 px-5 pb-5 pt-2">{footer}</div>}
      </div>
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  danger = true,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm">{message}</p>
    </Modal>
  )
}

export function PageHeader({ title, subtitle, back, actions, tab }: { title: string; subtitle?: string; back?: ReactNode; actions?: ReactNode; tab?: boolean }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        {back}
        {/* Tab roots already show their title in the phone app bar, so keep it for screen readers only there. */}
        <h1 className={cx('font-serif text-2xl font-semibold leading-tight sm:text-3xl', tab && 'max-md:sr-only')}>{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions}
    </div>
  )
}

export function Select({ label, value, onChange, children, className }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode; className?: string }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-10 w-full rounded-tile border border-line bg-bg px-3 text-sm text-fg"
      >
        {children}
      </select>
    </div>
  )
}

/**
 * Contextual page header from the design (back arrow, centred title, optional trailing action).
 * Sticky under the app shell on phones; a plain row beside the desktop top bar on wide screens.
 */
export function ContextHeader({ left, center, right }: { left?: ReactNode; center?: ReactNode; right?: ReactNode }) {
  return (
    <div className="sticky top-0 z-20 -mx-4 -mt-4 mb-4 flex h-16 items-center justify-between border-b border-line bg-bg px-2">
      <div className="flex min-w-11 justify-start">{left}</div>
      <div className="flex min-w-0 items-center justify-center">{center}</div>
      <div className="flex min-w-11 justify-end">{right}</div>
    </div>
  )
}

/** Class names for the design's big rounded actions (52 px high). */
export const BTN_PRIMARY = 'flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-accent px-5 text-base font-bold text-on-accent disabled:pointer-events-none disabled:opacity-50'
export const BTN_OUTLINE = 'box-border flex min-h-[52px] items-center justify-center gap-2 rounded-full border-[1.5px] border-accent px-5 text-base font-bold text-accent disabled:pointer-events-none disabled:opacity-50'

/**
 * Header for inner screens: a back arrow, the title and a small line under it, and room for one
 * action on the right (kept the same width as the arrow so the title stays centred).
 */
export function BackHeader({ to, label = 'Back', title, subtitle, right, titleLang }: { to: string; label?: string; title: string; subtitle?: string; right?: ReactNode; titleLang?: string }) {
  const { onLinkClick } = useGoBack(to)
  return (
    <header className="sticky top-0 z-20 -mx-4 -mt-4 mb-2 flex items-center gap-2 bg-bg px-2 pb-2 pt-2.5">
      <Link to={to} onClick={onLinkClick} aria-label={label} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg hover:bg-surface-alt">
        <ChevronLeft size={22} strokeWidth={2.4} aria-hidden />
      </Link>
      <div className="min-w-0 flex-1 text-center leading-tight">
        <h1 className="truncate text-[19px] font-bold" lang={titleLang}>
          {title}
        </h1>
        {subtitle && <p className="text-[13px] text-muted">{subtitle}</p>}
      </div>
      <div className="flex w-11 shrink-0 justify-end">{right}</div>
    </header>
  )
}

/** White list card used for rows (radius 18, hairline border). */
export const LIST_CARD = 'rounded-[18px] border border-line bg-surface'
