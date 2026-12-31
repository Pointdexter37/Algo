"use client"

import { useCallback, useEffect, useRef, useState, useTransition } from "react"
import { createPortal } from "react-dom"
import { markProblemAsSolved } from "@/app/actions/problems"
import { calculateSM2 } from "@/lib/sm2"

interface MarkSolvedModalProps {
  problemId: string
  isSolved?: boolean
  isDue?: boolean
  /** Optional title shown in the dialog header. */
  problemTitle?: string
  /** Optional current schedule data, used to tell the user exactly when the problem comes back. */
  repetitions?: number
  easeFactor?: number
  interval?: number
  /** Trigger button size. */
  size?: "sm" | "md"
}

const TIME_PRESETS = [
  { value: "10", label: "10 min" },
  { value: "20", label: "20 min" },
  { value: "30", label: "30 min" },
  { value: "45", label: "45+ min" },
]

const DEFAULT_TIME = "20"

const CHOICES = [
  {
    rating: 0,
    title: "Couldn't solve it",
    sub: "Needed the solution",
    tone: "border-rose-400/25 bg-rose-400/[0.07] hover:bg-rose-400/[0.14] hover:border-rose-400/45",
    dot: "bg-rose-400",
    fallback: "We'll show it again tomorrow",
  },
  {
    rating: 2,
    title: "Hard",
    sub: "Solved it, but struggled",
    tone: "border-amber-400/25 bg-amber-400/[0.07] hover:bg-amber-400/[0.14] hover:border-amber-400/45",
    dot: "bg-amber-400",
    fallback: "We'll show it again tomorrow",
  },
  {
    rating: 4,
    title: "Okay",
    sub: "Some hesitation",
    tone: "border-emerald-400/25 bg-emerald-400/[0.07] hover:bg-emerald-400/[0.14] hover:border-emerald-400/45",
    dot: "bg-emerald-400",
    fallback: "Back in a few days",
  },
  {
    rating: 5,
    title: "Easy",
    sub: "Nailed it",
    tone: "border-sky-400/25 bg-sky-400/[0.07] hover:bg-sky-400/[0.14] hover:border-sky-400/45",
    dot: "bg-sky-400",
    fallback: "Longest gap – about a week or more",
  },
] as const

function daysLabel(days: number) {
  if (days <= 0) return "today"
  if (days === 1) return "tomorrow"
  return `in ${days} days`
}

function formatDay(days: number) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date)
}

export default function MarkSolvedModal({
  problemId,
  isSolved = false,
  isDue = false,
  problemTitle,
  repetitions,
  easeFactor,
  interval,
  size = "sm",
}: MarkSolvedModalProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [timeSpent, setTimeSpent] = useState(DEFAULT_TIME)
  const [confidenceBefore, setConfidenceBefore] = useState("3")
  const [confidenceAfter, setConfidenceAfter] = useState("4")
  const [hintsUsed, setHintsUsed] = useState("0")
  const [notes, setNotes] = useState("")
  const [errorMessage, setErrorMessage] = useState("")
  const [pendingRating, setPendingRating] = useState<number | null>(null)
  const [savedDays, setSavedDays] = useState<number | null | undefined>(undefined)
  const modalRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const firstChoiceRef = useRef<HTMLButtonElement>(null)
  const doneRef = useRef<HTMLButtonElement>(null)

  // Work out the schedule the server will compute so we can say "back in 6 days".
  // When the problem is new we know the starting values; otherwise we need the props.
  const knownSchedule =
    !isSolved
      ? { repetitions: 0, easeFactor: 2.5, interval: 0 }
      : repetitions !== undefined && easeFactor !== undefined && interval !== undefined
        ? { repetitions, easeFactor, interval }
        : null

  const predictDays = useCallback(
    (rating: number) => {
      if (!knownSchedule) return rating < 3 ? 1 : null
      return calculateSM2(rating, knownSchedule.repetitions, knownSchedule.easeFactor, knownSchedule.interval)
        .nextInterval
    },
    [knownSchedule],
  )

  const resetForm = () => {
    setTimeSpent(DEFAULT_TIME)
    setConfidenceBefore("3")
    setConfidenceAfter("4")
    setHintsUsed("0")
    setNotes("")
    setErrorMessage("")
    setPendingRating(null)
    setSavedDays(undefined)
  }

  const close = useCallback(() => {
    if (isPending) return
    setIsOpen(false)
    setErrorMessage("")
    setPendingRating(null)
    setSavedDays(undefined)
    // Return focus to the trigger (if it still exists after re-render).
    requestAnimationFrame(() => triggerRef.current?.focus())
  }, [isPending])

  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        close()
        return
      }
      // Keep keyboard focus inside the dialog.
      if (event.key === "Tab" && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), summary, [href], [tabindex]:not([tabindex="-1"])',
        )
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    document.body.style.overflow = "hidden"

    return () => {
      document.removeEventListener("keydown", handleKeyDown)
      document.body.style.overflow = ""
    }
  }, [isOpen, close])

  // Move focus into the dialog when it opens / when it switches to the success view.
  useEffect(() => {
    if (!isOpen) return
    const id = requestAnimationFrame(() => {
      if (savedDays !== undefined) doneRef.current?.focus()
      else firstChoiceRef.current?.focus()
    })
    return () => cancelAnimationFrame(id)
  }, [isOpen, savedDays])

  const handleRating = (rating: number) => {
    const parsedTimeSpent = Math.round(Number(timeSpent))
    const safeTimeSpent =
      Number.isFinite(parsedTimeSpent) && parsedTimeSpent > 0 ? Math.min(parsedTimeSpent, 1440) : Number(DEFAULT_TIME)
    const parsedBefore = Number(confidenceBefore)
    const parsedAfter = Number(confidenceAfter)
    const parsedHints = Number(hintsUsed)
    const predicted = predictDays(rating)

    setPendingRating(rating)
    setErrorMessage("")
    startTransition(async () => {
      try {
        await markProblemAsSolved(problemId, safeTimeSpent, rating, {
          confidenceBefore: Number.isInteger(parsedBefore) ? parsedBefore : 3,
          confidenceAfter: Number.isInteger(parsedAfter) ? parsedAfter : 4,
          hintsUsed: Number.isInteger(parsedHints) && parsedHints >= 0 ? parsedHints : 0,
          notes,
        })
        setTimeSpent(DEFAULT_TIME)
        setConfidenceBefore("3")
        setConfidenceAfter("4")
        setHintsUsed("0")
        setNotes("")
        setPendingRating(null)
        setSavedDays(predicted)
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Failed to save. Please try again."
        setErrorMessage(message)
        setPendingRating(null)
      }
    })
  }

  const sizeClass = size === "sm" ? "btn-sm" : ""
  const isPresetTime = TIME_PRESETS.some((preset) => preset.value === timeSpent)
  const titleId = `review-title-${problemId}`
  const descId = `review-desc-${problemId}`

  const trigger =
    isSolved && !isDue ? (
      <button
        type="button"
        disabled
        ref={triggerRef}
        className={`btn ${sizeClass} border-emerald-400/25 bg-emerald-400/10 text-emerald-200`}
        title="Already solved – we'll bring it back when it's time to review"
      >
        <span aria-hidden="true">✓</span> Solved
      </button>
    ) : (
      <button
        type="button"
        ref={triggerRef}
        onClick={() => {
          resetForm()
          setIsOpen(true)
        }}
        disabled={isPending}
        aria-haspopup="dialog"
        className={`btn ${sizeClass} ${isDue ? "btn-primary" : "btn-secondary"}`}
      >
        {isPending ? "Saving…" : isDue ? "Log review" : "I solved it"}
      </button>
    )

  return (
    <div className="relative inline-block">
      {trigger}

      {isOpen && typeof window !== "undefined"
        ? createPortal(
            <div
              className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) close()
              }}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={descId}
                ref={modalRef}
                className="animate-fade-up max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--line-strong)] bg-[var(--surface)] p-5 shadow-2xl sm:rounded-2xl sm:p-6"
              >
                {savedDays !== undefined ? (
                  <div className="space-y-5 py-2 text-center" aria-live="polite">
                    <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-400/15 text-2xl text-emerald-300">
                      <span aria-hidden="true">✓</span>
                    </div>
                    <div>
                      <h3 id={titleId} className="text-xl font-bold text-white">
                        Saved – nice work!
                      </h3>
                      <p id={descId} className="mt-2 text-[var(--text-2)]">
                        {savedDays !== null ? (
                          <>
                            We&apos;ll remind you to review it{" "}
                            <strong className="text-white">{daysLabel(savedDays)}</strong>{" "}
                            <span className="muted">({formatDay(savedDays)})</span>.
                          </>
                        ) : (
                          <>We&apos;ll remind you when it&apos;s time to review it. It will show up under Reviews.</>
                        )}
                      </p>
                      <p className="hint">Reviewing right before you&apos;d forget is what makes it stick.</p>
                    </div>
                    <button ref={doneRef} type="button" onClick={close} className="btn btn-primary w-full">
                      Done
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="mb-5 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        {problemTitle ? <p className="eyebrow mb-1 truncate">{problemTitle}</p> : null}
                        <h3 id={titleId} className="text-xl font-bold text-white">
                          How did it feel?
                        </h3>
                        <p id={descId} className="mt-1 text-sm muted">
                          Be honest – this decides when we show it to you again.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={close}
                        aria-label="Close"
                        disabled={isPending}
                        className="btn btn-ghost btn-sm -mr-2 -mt-1 h-8 w-8 p-0 text-lg"
                      >
                        <span aria-hidden="true">×</span>
                      </button>
                    </div>

                    {/* Main question: one tap saves */}
                    <div className="grid gap-2.5 sm:grid-cols-2" role="group" aria-label="How did it feel? Tap one to save">
                      {CHOICES.map((choice, index) => {
                        const days = predictDays(choice.rating)
                        const hint =
                          days !== null
                            ? days === 1
                              ? "We'll show it again tomorrow"
                              : `We'll show it again ${daysLabel(days)}`
                            : choice.fallback
                        const isThisPending = isPending && pendingRating === choice.rating
                        return (
                          <button
                            key={choice.rating}
                            ref={index === 0 ? firstChoiceRef : undefined}
                            type="button"
                            disabled={isPending}
                            onClick={() => handleRating(choice.rating)}
                            className={`group flex min-h-[5.25rem] flex-col items-start justify-center gap-0.5 rounded-xl border p-3.5 text-left transition-colors disabled:cursor-wait disabled:opacity-60 ${choice.tone}`}
                          >
                            <span className="flex items-center gap-2 text-[0.95rem] font-semibold text-white">
                              <span className={`h-2 w-2 shrink-0 rounded-full ${choice.dot}`} aria-hidden="true" />
                              {isThisPending ? "Saving…" : choice.title}
                            </span>
                            <span className="text-sm text-[var(--text-2)]">{choice.sub}</span>
                            <span className="mt-1 text-xs muted">{hint}</span>
                          </button>
                        )
                      })}
                    </div>

                    {errorMessage ? (
                      <p
                        role="alert"
                        className="mt-4 rounded-lg border border-rose-400/25 bg-rose-400/10 px-3 py-2 text-sm text-rose-200"
                      >
                        {errorMessage}
                      </p>
                    ) : null}

                    {/* Time spent – optional, sensible default */}
                    <fieldset className="mt-5">
                      <legend className="label">
                        Time spent <span className="font-normal muted">(optional)</span>
                      </legend>
                      <div className="flex flex-wrap items-center gap-2">
                        {TIME_PRESETS.map((preset) => {
                          const active = timeSpent === preset.value
                          return (
                            <button
                              key={preset.value}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setTimeSpent(preset.value)}
                              className={`btn btn-sm ${
                                active
                                  ? "border-[rgba(215,255,79,0.45)] bg-[var(--accent-soft)] text-[#ecffb0]"
                                  : "btn-secondary"
                              }`}
                            >
                              {preset.label}
                            </button>
                          )
                        })}
                        <label className="flex items-center gap-1.5 text-sm muted">
                          <span className="sr-only">Custom minutes</span>
                          <input
                            id={`timeSpent-${problemId}`}
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={1440}
                            placeholder="Other"
                            value={isPresetTime ? "" : timeSpent}
                            onChange={(event) => setTimeSpent(event.target.value || DEFAULT_TIME)}
                            className="input !min-h-8 w-20 px-2 py-1 text-sm"
                          />
                          min
                        </label>
                      </div>
                    </fieldset>

                    {/* Extra detail, collapsed */}
                    <details className="disclosure mt-4 rounded-xl border border-[var(--line)] bg-[var(--background-soft)] px-4 py-3">
                      <summary className="flex items-center justify-between text-sm font-medium text-[var(--text-2)]">
                        Add a note or more detail (optional)
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          className="disclosure-chevron h-4 w-4 fill-none stroke-current stroke-2 transition-transform"
                        >
                          <path d="m6 9 6 6 6-6" />
                        </svg>
                      </summary>
                      <div className="mt-4 space-y-4">
                        <label className="block">
                          <span className="label">Note to your future self</span>
                          <textarea
                            value={notes}
                            onChange={(event) => setNotes(event.target.value)}
                            rows={3}
                            placeholder="Key idea, trick, or where you got stuck"
                            className="textarea resize-none"
                          />
                        </label>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <ConfidenceScale
                            label="Confidence before"
                            value={confidenceBefore}
                            onChange={setConfidenceBefore}
                          />
                          <ConfidenceScale
                            label="Confidence after"
                            value={confidenceAfter}
                            onChange={setConfidenceAfter}
                          />
                        </div>
                        <label className="block">
                          <span className="label">Hints used</span>
                          <input
                            type="number"
                            min={0}
                            max={50}
                            value={hintsUsed}
                            onChange={(event) => setHintsUsed(event.target.value)}
                            className="input w-28"
                          />
                        </label>
                      </div>
                    </details>

                    <p className="hint mt-4 text-center">Tap how it felt above to save.</p>
                  </>
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}

function ConfidenceScale({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <fieldset>
      <legend className="label">
        {label} <span className="font-normal muted">(1 low – 5 high)</span>
      </legend>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((score) => (
          <button
            key={score}
            type="button"
            aria-label={`${label}: ${score} out of 5`}
            aria-pressed={value === String(score)}
            onClick={() => onChange(String(score))}
            className={`rounded-lg border py-1.5 text-sm font-medium transition-colors ${
              value === String(score)
                ? "border-[rgba(215,255,79,0.45)] bg-[var(--accent-soft)] text-[#ecffb0]"
                : "border-[var(--line)] bg-white/[0.03] text-[var(--muted)] hover:bg-white/[0.08] hover:text-white"
            }`}
          >
            {score}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
