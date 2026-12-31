import Link from "next/link"
import type { ReactNode } from "react"

/* Shared, server-safe UI primitives. Styling lives in app/globals.css. */

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
        <h1 className="page-title">{title}</h1>
        {description ? <p className="page-subtitle">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  )
}

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
  href,
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  tone?: "default" | "accent" | "due" | "overdue" | "done"
  href?: string
}) {
  const toneClass = {
    default: "text-white",
    accent: "text-[var(--accent)]",
    due: "text-amber-300",
    overdue: "text-rose-300",
    done: "text-emerald-300",
  }[tone]

  const body = (
    <>
      <p className="text-sm font-medium muted">{label}</p>
      <p className={`mt-1 text-3xl font-bold tracking-tight ${toneClass}`}>{value}</p>
      {hint ? <p className="mt-1 text-sm muted">{hint}</p> : null}
    </>
  )

  if (href) {
    return (
      <Link href={href} className="card card-hover block">
        {body}
      </Link>
    )
  }

  return <div className="card">{body}</div>
}

export function DifficultyBadge({ difficulty }: { difficulty: string }) {
  const cls =
    difficulty === "Easy" ? "badge-easy" : difficulty === "Medium" ? "badge-medium" : difficulty === "Hard" ? "badge-hard" : ""
  return <span className={`badge ${cls}`}>{difficulty}</span>
}

export function ProgressBar({
  value,
  max = 100,
  label,
  colorClass,
}: {
  value: number
  max?: number
  label?: string
  colorClass?: string
}) {
  const percent = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0
  return (
    <div
      className="progress-track"
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className={`progress-fill ${colorClass ?? ""}`} style={{ width: `${percent}%` }} />
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode
  title: string
  description?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[var(--radius)] border border-dashed border-white/10 px-6 py-10 text-center">
      {icon ? <div className="text-3xl" aria-hidden="true">{icon}</div> : null}
      <p className="font-semibold text-white">{title}</p>
      {description ? <p className="max-w-md text-sm muted">{description}</p> : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  )
}

/** A small "What is this?" explainer using native <details>, works without JS. */
export function Explainer({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="disclosure card-inset text-sm">
      <summary className="flex items-center justify-between gap-3 font-medium text-[var(--text-2)]">
        <span className="flex items-center gap-2">
          <span className="grid h-5 w-5 place-items-center rounded-full bg-white/10 text-xs font-bold text-white">?</span>
          {title}
        </span>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="disclosure-chevron h-4 w-4 fill-none stroke-current stroke-2 transition-transform">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="mt-3 space-y-2 leading-6 muted">{children}</div>
    </details>
  )
}

/** Turn SM-2 numbers into words a newcomer understands. */
export function memoryStrength(repetitions: number, easeFactor: number) {
  if (repetitions <= 0) return { label: "New", cls: "badge-info" }
  if (repetitions === 1 || easeFactor < 1.8) return { label: "Shaky", cls: "badge-overdue" }
  if (repetitions === 2 || easeFactor < 2.3) return { label: "Getting there", cls: "badge-due" }
  return { label: "Strong", cls: "badge-done" }
}

/** "today", "tomorrow", "in 6 days", "3 days ago" */
export function relativeDay(date: Date, now = new Date()) {
  const key = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d)
  const a = new Date(`${key(date)}T00:00:00Z`).getTime()
  const b = new Date(`${key(now)}T00:00:00Z`).getTime()
  const diff = Math.round((a - b) / 86_400_000)
  if (diff === 0) return "today"
  if (diff === 1) return "tomorrow"
  if (diff === -1) return "yesterday"
  return diff > 0 ? `in ${diff} days` : `${-diff} days ago`
}
