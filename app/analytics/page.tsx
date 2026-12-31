import Link from "next/link"
import { redirect } from "next/navigation"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { EmptyState, PageHeader, ProgressBar, StatCard } from "@/components/ui"

export const metadata = { title: "Your progress" }

function getDayKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date)
}

function getDateLabel(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date)
}

export default async function AnalyticsPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    redirect("/signin?callbackUrl=/analytics")
  }

  const userId = session.user.id
  const now = new Date()
  const since = new Date(now)
  since.setDate(since.getDate() - 29)

  const [submissions, attempts, progress] = await Promise.all([
    prisma.submission.findMany({
      where: { userId, submittedAt: { gte: since } },
      select: {
        submittedAt: true,
        timeSpent: true,
        problem: { select: { difficulty: true, topicTags: true } },
      },
      orderBy: { submittedAt: "asc" },
    }),
    prisma.reviewAttempt.findMany({
      where: { userId, reviewedAt: { gte: since } },
      select: { rating: true, outcome: true, confidenceBefore: true, confidenceAfter: true },
    }),
    prisma.userProgress.findMany({
      where: { userId },
      select: {
        nextReviewDate: true,
        easeFactor: true,
        problem: { select: { topicTags: true } },
      },
    }),
  ])

  const activityByDay = new Map<string, number>()
  const topicCounts = new Map<string, number>()
  const difficultyCounts = new Map<string, number>()
  let totalMinutes = 0
  let timedCount = 0

  for (const submission of submissions) {
    const day = getDayKey(submission.submittedAt)
    activityByDay.set(day, (activityByDay.get(day) ?? 0) + 1)
    if (submission.timeSpent) {
      totalMinutes += submission.timeSpent
      timedCount += 1
    }
    difficultyCounts.set(
      submission.problem.difficulty,
      (difficultyCounts.get(submission.problem.difficulty) ?? 0) + 1,
    )
    for (const topic of submission.problem.topicTags.split(",").map((t) => t.trim()).filter(Boolean)) {
      topicCounts.set(topic, (topicCounts.get(topic) ?? 0) + 1)
    }
  }

  // Weak topics = topics appearing in due or low-ease problems
  const weakTopicCounts = new Map<string, number>()
  for (const item of progress) {
    if (item.nextReviewDate <= now || item.easeFactor < 2.1) {
      for (const topic of item.problem.topicTags.split(",").map((t) => t.trim()).filter(Boolean)) {
        weakTopicCounts.set(topic, (weakTopicCounts.get(topic) ?? 0) + 1)
      }
    }
  }
  const weakTopics = Array.from(weakTopicCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)

  const activeDays = activityByDay.size
  const solvedCount = submissions.length
  const averageMinutes = timedCount > 0 ? Math.round(totalMinutes / timedCount) : 0
  const successfulReviews = attempts.filter((attempt) => attempt.rating >= 3).length
  const retention = attempts.length > 0 ? Math.round((successfulReviews / attempts.length) * 100) : null
  const topTopics = Array.from(topicCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
  const reviewQueue = progress.filter((item) => item.nextReviewDate <= now).length
  const recentDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now)
    date.setDate(date.getDate() - (6 - index))
    return { date, count: activityByDay.get(getDayKey(date)) ?? 0 }
  })
  const maxDayCount = Math.max(1, ...recentDays.map((d) => d.count))

  return (
    <main className="page space-y-8">
      <PageHeader
        eyebrow="Last 30 days"
        title="Your progress"
        description="See how consistently you're practising and which topics need more review."
        actions={
          <Link href="/session" className="btn btn-primary">
            Start today&apos;s session →
          </Link>
        }
      />

      {solvedCount === 0 && progress.length === 0 ? (
        <EmptyState
          icon="📊"
          title="No progress data yet"
          description="Solve and log your first problem to start tracking your consistency, recall rate, and weak topics."
          action={
            <Link href="/problems" className="btn btn-primary">
              Browse problems →
            </Link>
          }
        />
      ) : (
        <>
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Solves logged" value={solvedCount} hint="In the last 30 days" />
            <StatCard label="Active days" value={activeDays} hint="Days with at least 1 solve" />
            <StatCard
              label="Recall rate"
              value={retention !== null ? `${retention}%` : "—"}
              tone={retention !== null && retention >= 75 ? "done" : "default"}
              hint="Reviews rated Okay or Easy"
            />
            <StatCard
              label="Avg time"
              value={averageMinutes > 0 ? `${averageMinutes} min` : "—"}
              hint="Per logged solve"
            />
          </section>

          <section className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <div className="card">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="section-title">Last 7 days</h2>
                  <p className="mt-0.5 text-sm muted">Solves and reviews logged each day.</p>
                </div>
                {reviewQueue > 0 ? (
                  <Link href="/reviews?status=due" className="badge badge-due">
                    {reviewQueue} due now
                  </Link>
                ) : (
                  <span className="badge badge-done">All caught up</span>
                )}
              </div>

              <div className="mt-6 grid grid-cols-7 items-end gap-2 sm:gap-3">
                {recentDays.map((item) => {
                  const pct = item.count === 0 ? 6 : Math.max(18, Math.round((item.count / maxDayCount) * 100))
                  return (
                    <div key={item.date.toISOString()} className="flex flex-col items-center gap-2">
                      <span className="text-xs font-semibold text-white">{item.count}</span>
                      <div className="flex h-28 w-full items-end rounded-lg bg-white/[0.04] p-1">
                        <div
                          className={`w-full rounded-md transition-all ${
                            item.count > 0 ? "bg-[var(--accent)]" : "bg-white/10"
                          }`}
                          style={{ height: `${pct}%` }}
                          title={`${item.count} solve${item.count === 1 ? "" : "s"} on ${getDateLabel(item.date)}`}
                        />
                      </div>
                      <span className="text-[11px] muted">{getDateLabel(item.date)}</span>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="card space-y-4">
              <div>
                <h2 className="section-title">Topics to focus on</h2>
                <p className="mt-0.5 text-sm muted">
                  Topics you forget most often or currently have due for review — practise these next.
                </p>
              </div>
              {weakTopics.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {weakTopics.map(([topic, count]) => (
                    <span key={topic} className="badge badge-due">
                      {topic} · {count}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-sm muted">Nothing slipping right now — your memory looks solid.</p>
              )}
            </div>
          </section>

          <section className="grid gap-4 md:grid-cols-2">
            <div className="card space-y-4">
              <h2 className="section-title">Difficulty mix (30 days)</h2>
              <div className="space-y-3">
                {(["Easy", "Medium", "Hard"] as const).map((difficulty) => {
                  const count = difficultyCounts.get(difficulty) ?? 0
                  return (
                    <div key={difficulty}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span className="text-[var(--text-2)]">{difficulty}</span>
                        <span className="muted">{count}</span>
                      </div>
                      <ProgressBar
                        value={count}
                        max={solvedCount || 1}
                        label={`${difficulty} solves`}
                        colorClass={
                          difficulty === "Easy"
                            ? "!bg-emerald-400"
                            : difficulty === "Medium"
                              ? "!bg-amber-400"
                              : "!bg-rose-400"
                        }
                      />
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="card space-y-4">
              <h2 className="section-title">Most practised topics</h2>
              {topTopics.length > 0 ? (
                <div className="space-y-3">
                  {topTopics.map(([topic, count]) => (
                    <div key={topic}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span className="text-[var(--text-2)]">{topic}</span>
                        <span className="muted">{count}</span>
                      </div>
                      <ProgressBar value={count} max={topTopics[0][1] || 1} label={topic} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm muted">Solve problems to see your topic breakdown.</p>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  )
}
