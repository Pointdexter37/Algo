import Link from "next/link"
import { redirect } from "next/navigation"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { CURATED_TRACKS } from "@/lib/studyTracks"
import MarkSolvedModal from "@/components/MarkSolvedModal"
import {
  DifficultyBadge,
  EmptyState,
  Explainer,
  PageHeader,
  StatCard,
  memoryStrength,
  relativeDay,
} from "@/components/ui"

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
  }).format(date)
}

function getDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(date)
}

function buildReviewsQuery(params: {
  difficulty?: string
  track?: string
  status?: string
}) {
  const searchParams = new URLSearchParams()

  if (params.difficulty) searchParams.set("difficulty", params.difficulty)
  if (params.track) searchParams.set("track", params.track)
  if (params.status) searchParams.set("status", params.status)

  const query = searchParams.toString()
  return query ? `/reviews?${query}` : "/reviews"
}

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "due", label: "Due now" },
  { value: "overdue", label: "Overdue" },
  { value: "upcoming", label: "Upcoming" },
] as const

const UPCOMING_LIMIT = 12

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams?: Promise<{
    difficulty?: string | string[]
    track?: string | string[]
    status?: string | string[]
  }>
}) {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    redirect("/api/auth/signin?callbackUrl=/reviews")
  }

  const userId = session.user.id
  const params = (await searchParams) ?? {}
  const rawDifficulty = typeof params.difficulty === "string" ? params.difficulty : ""
  const rawTrack = typeof params.track === "string" ? params.track : ""
  const rawStatus = typeof params.status === "string" ? params.status : ""
  const selectedDifficulty =
    rawDifficulty === "Easy" || rawDifficulty === "Medium" || rawDifficulty === "Hard"
      ? rawDifficulty
      : ""
  const selectedTrack =
    CURATED_TRACKS.find((track) => track.slug === rawTrack)?.slug ?? ""
  const selectedStatus =
    rawStatus === "all" || rawStatus === "due" || rawStatus === "upcoming" || rawStatus === "overdue"
      ? rawStatus
      : "all"

  const progress = await prisma.userProgress.findMany({
    where: { userId },
    select: {
      nextReviewDate: true,
      interval: true,
      repetitions: true,
      easeFactor: true,
      problem: {
        select: {
          id: true,
          leetcodeId: true,
          title: true,
          difficulty: true,
          url: true,
          studyTrackMemberships: {
            select: {
              track: {
                select: {
                  slug: true,
                  title: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: { nextReviewDate: "asc" },
  })

  const now = new Date()
  const todayKey = getDateKey(now)
  const startOfToday = new Date(`${todayKey}T00:00:00+05:30`)

  // Difficulty + track filters apply to everything (including the summary counts).
  const scopedProgress = progress.filter((item) => {
    const matchesDifficulty =
      selectedDifficulty.length === 0 || item.problem.difficulty === selectedDifficulty
    const matchesTrack =
      selectedTrack.length === 0 ||
      item.problem.studyTrackMemberships.some((membership) => membership.track.slug === selectedTrack)
    return matchesDifficulty && matchesTrack
  })

  const allDue = scopedProgress.filter((item) => item.nextReviewDate <= now)
  const allOverdue = allDue.filter((item) => item.nextReviewDate < startOfToday)
  const allDueToday = allDue.filter((item) => item.nextReviewDate >= startOfToday)
  const allUpcoming = scopedProgress.filter((item) => item.nextReviewDate > now)

  // The status tab decides which lists are shown.
  const dueReviews =
    selectedStatus === "upcoming" ? [] : selectedStatus === "overdue" ? allOverdue : allDue
  const showDueSection = selectedStatus !== "upcoming"
  const showUpcomingSection = selectedStatus === "all" || selectedStatus === "upcoming"
  const upcomingReviews = allUpcoming.slice(0, UPCOMING_LIMIT)

  // Group upcoming by "Review today / tomorrow / in N days".
  const upcomingGroups: { label: string; items: typeof upcomingReviews }[] = []
  for (const item of upcomingReviews) {
    const rel = relativeDay(item.nextReviewDate, now)
    const label = rel === "today" ? "Later today" : `Review ${rel}`
    const last = upcomingGroups[upcomingGroups.length - 1]
    if (last && last.label === label) {
      last.items.push(item)
    } else {
      upcomingGroups.push({ label, items: [item] })
    }
  }

  const hasFilters = Boolean(selectedDifficulty || selectedTrack)
  const hasAnyProgress = progress.length > 0

  return (
    <main className="page space-y-8">
      <PageHeader
        eyebrow="Reviews"
        title="What should I revisit?"
        description="Problems come back here right before you're likely to forget them. Re-solve them, then rate how it felt."
        actions={
          <Link href="/session" className="btn btn-primary">
            Start today&apos;s session
          </Link>
        }
      />

      <Explainer title="How does AlgoPilot decide when?">
        <p>
          Every time you finish a review you rate how it felt. AlgoPilot uses that rating to pick
          the next date:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <span className="text-emerald-300">Easy</span> → it waits longer before showing you the
            problem again.
          </li>
          <li>
            <span className="text-rose-300">Hard or forgot</span> → it brings the problem back
            sooner.
          </li>
          <li>Each successful review makes the next gap longer, so strong problems appear rarely.</li>
        </ul>
        <p>
          The memory badge on each card (New → Shaky → Getting there → Strong) shows how well a
          problem has stuck so far.
        </p>
      </Explainer>

      <section className="grid gap-4 sm:grid-cols-3" aria-label="Review summary">
        <StatCard
          label="Overdue"
          value={allOverdue.length}
          hint="Missed earlier — do these first"
          tone={allOverdue.length > 0 ? "overdue" : "default"}
          href={buildReviewsQuery({
            status: "overdue",
            difficulty: selectedDifficulty || undefined,
            track: selectedTrack || undefined,
          })}
        />
        <StatCard
          label="Due today"
          value={allDueToday.length}
          hint="Scheduled for today"
          tone={allDueToday.length > 0 ? "due" : "default"}
          href={buildReviewsQuery({
            status: "due",
            difficulty: selectedDifficulty || undefined,
            track: selectedTrack || undefined,
          })}
        />
        <StatCard
          label="Coming up"
          value={allUpcoming.length}
          hint="Scheduled for later"
          href={buildReviewsQuery({
            status: "upcoming",
            difficulty: selectedDifficulty || undefined,
            track: selectedTrack || undefined,
          })}
        />
      </section>

      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <nav aria-label="Filter by status" className="flex flex-wrap gap-1 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-1">
          {STATUS_TABS.map((tab) => {
            const active = selectedStatus === tab.value
            return (
              <Link
                key={tab.value}
                href={buildReviewsQuery({
                  status: tab.value === "all" ? undefined : tab.value,
                  difficulty: selectedDifficulty || undefined,
                  track: selectedTrack || undefined,
                })}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-white/10 text-white"
                    : "text-[var(--muted)] hover:bg-white/5 hover:text-white"
                }`}
              >
                {tab.label}
              </Link>
            )
          })}
        </nav>

        <form method="get" className="flex flex-wrap items-end gap-3">
          {selectedStatus !== "all" ? (
            <input type="hidden" name="status" value={selectedStatus} />
          ) : null}
          <div className="grid gap-1">
            <label htmlFor="difficulty" className="label">
              Difficulty
            </label>
            <select
              id="difficulty"
              name="difficulty"
              defaultValue={selectedDifficulty}
              className="select"
            >
              <option value="">Any</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
          </div>
          <div className="grid gap-1">
            <label htmlFor="track" className="label">
              Track
            </label>
            <select id="track" name="track" defaultValue={selectedTrack} className="select">
              <option value="">All tracks</option>
              {CURATED_TRACKS.map((track) => (
                <option key={track.slug} value={track.slug}>
                  {track.title}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn btn-secondary">
            Apply
          </button>
          {hasFilters ? (
            <Link
              href={buildReviewsQuery({
                status: selectedStatus === "all" ? undefined : selectedStatus,
              })}
              className="btn btn-ghost"
            >
              Clear
            </Link>
          ) : null}
        </form>
      </section>

      {!hasAnyProgress ? (
        <EmptyState
          icon="🧠"
          title="Your review queue is empty"
          description="Solve your first problem and mark it as solved. AlgoPilot will bring it back here right before you're likely to forget it."
          action={
            <Link href="/problems" className="btn btn-primary">
              Pick a problem to solve
            </Link>
          }
        />
      ) : (
        <>
          {showDueSection ? (
            <section className="space-y-4" aria-labelledby="due-heading">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id="due-heading" className="section-title">
                  {selectedStatus === "overdue" ? "Overdue reviews" : "Review now"}
                </h2>
                <span className="text-sm muted">
                  {dueReviews.length} problem{dueReviews.length === 1 ? "" : "s"}
                </span>
              </div>

              {dueReviews.length > 0 ? (
                <ul className="space-y-3">
                  {dueReviews.map((item) => {
                    const strength = memoryStrength(item.repetitions, item.easeFactor)
                    const isOverdue = item.nextReviewDate < startOfToday
                    const tracks = item.problem.studyTrackMemberships
                      .slice(0, 2)
                      .map((membership) => membership.track.title)
                    return (
                      <li
                        key={item.problem.id}
                        className={`card flex flex-col gap-4 md:flex-row md:items-center md:justify-between ${
                          isOverdue ? "border-rose-400/20" : ""
                        }`}
                      >
                        <div className="min-w-0 space-y-2">
                          <Link
                            href={`/problems/${item.problem.id}`}
                            className="block font-semibold text-white hover:underline"
                          >
                            {item.problem.leetcodeId}. {item.problem.title}
                          </Link>
                          <div className="flex flex-wrap items-center gap-2">
                            <DifficultyBadge difficulty={item.problem.difficulty} />
                            <span className={`badge ${strength.cls}`} title="How well this problem has stuck">
                              Memory: {strength.label}
                            </span>
                            {isOverdue ? (
                              <span className="badge badge-overdue">
                                Overdue since {formatDate(item.nextReviewDate)}
                              </span>
                            ) : (
                              <span className="badge badge-due">Due today</span>
                            )}
                          </div>
                          {tracks.length > 0 ? (
                            <p className="text-sm muted">{tracks.join(" · ")}</p>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={item.problem.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary btn-sm"
                          >
                            Open on LeetCode ↗
                          </a>
                          <MarkSolvedModal problemId={item.problem.id} isSolved isDue />
                        </div>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <EmptyState
                  icon="✅"
                  title={selectedStatus === "overdue" ? "Nothing overdue" : "Nothing due — nice!"}
                  description={
                    hasFilters
                      ? "No reviews match these filters right now. Try clearing them, or solve a new problem to grow your review queue."
                      : "You're all caught up. Solve a new problem to grow your review queue."
                  }
                  action={
                    <Link href="/problems" className="btn btn-primary">
                      Solve a new problem
                    </Link>
                  }
                />
              )}
            </section>
          ) : null}

          {showUpcomingSection ? (
            <section className="space-y-4" aria-labelledby="upcoming-heading">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id="upcoming-heading" className="section-title">
                  Coming up
                </h2>
                {allUpcoming.length > UPCOMING_LIMIT ? (
                  <span className="text-sm muted">
                    Showing next {UPCOMING_LIMIT} of {allUpcoming.length}
                  </span>
                ) : null}
              </div>

              {upcomingGroups.length > 0 ? (
                <div className="space-y-6">
                  {upcomingGroups.map((group) => (
                    <div key={group.label} className="space-y-2">
                      <p className="eyebrow">{group.label}</p>
                      <ul className="card divide-y divide-[var(--line)] p-0">
                        {group.items.map((item) => {
                          const strength = memoryStrength(item.repetitions, item.easeFactor)
                          return (
                            <li
                              key={`${item.problem.id}-${item.nextReviewDate.toISOString()}`}
                              className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <Link
                                href={`/problems/${item.problem.id}`}
                                className="min-w-0 truncate text-sm font-medium text-[var(--text-2)] hover:text-white"
                              >
                                {item.problem.leetcodeId}. {item.problem.title}
                              </Link>
                              <div className="flex flex-wrap items-center gap-2">
                                <DifficultyBadge difficulty={item.problem.difficulty} />
                                <span className={`badge ${strength.cls}`}>{strength.label}</span>
                                <span className="text-xs muted">{formatDate(item.nextReviewDate)}</span>
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon="📭"
                  title="Nothing scheduled yet"
                  description={
                    hasFilters
                      ? "No upcoming reviews match these filters."
                      : "Once you review a problem, its next visit will show up here."
                  }
                  action={
                    <Link href="/problems" className="btn btn-secondary">
                      Browse problems
                    </Link>
                  }
                />
              )}
            </section>
          ) : null}
        </>
      )}
    </main>
  )
}
