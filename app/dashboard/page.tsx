import Link from "next/link"
import { redirect } from "next/navigation"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { CURATED_TRACKS } from "@/lib/studyTracks"
import { DifficultyBadge, EmptyState, Explainer, ProgressBar, StatCard, relativeDay } from "@/components/ui"

export const metadata = { title: "Today" }

function getDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(date)
}

function shiftDateKey(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() - days)
  return date.toISOString().slice(0, 10)
}

function getCurrentStreak(submittedAtList: Date[], todayKey: string) {
  const uniqueDays = new Set(submittedAtList.map(getDateKey))
  if (uniqueDays.size === 0) {
    return { currentStreak: 0, activeToday: false }
  }

  // A streak is still "alive" if the user practised today or yesterday.
  const activeToday = uniqueDays.has(todayKey)
  let cursor = activeToday ? todayKey : shiftDateKey(todayKey, 1)
  let currentStreak = 0

  while (uniqueDays.has(cursor)) {
    currentStreak += 1
    cursor = shiftDateKey(cursor, 1)
  }

  return { currentStreak, activeToday }
}

function getTopTopics(items: { topicTags: string }[], limit = 5) {
  const counts = new Map<string, number>()

  for (const item of items) {
    for (const tag of item.topicTags.split(",").map((t) => t.trim()).filter(Boolean)) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
}

function getTimeKey(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date)
}

function getGreeting(date: Date) {
  const hour = Number(getTimeKey(date).slice(0, 2))
  if (hour < 12) return "Good morning"
  if (hour < 17) return "Good afternoon"
  return "Good evening"
}

function formatShortDate(date: Date) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" }).format(date)
}

function getTrackSlug(targetRoadmap: string | null | undefined) {
  return CURATED_TRACKS.find((track) => track.title === targetRoadmap)?.slug
}

export default async function DashboardPage() {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    redirect("/signin?callbackUrl=/dashboard")
  }

  const userId = session.user.id
  const now = new Date()
  const todayKey = getDateKey(now)
  const startOfToday = new Date(`${todayKey}T00:00:00+05:30`)
  const weekStart = new Date(now)
  weekStart.setDate(weekStart.getDate() - 7)
  const streakWindowStart = new Date(now)
  streakWindowStart.setDate(streakWindowStart.getDate() - 120)

  const [preferences, progress, recentSubmissions, weeklySubmissions, streakSubmissions, todaySubmissions] =
    await Promise.all([
      prisma.userPreference.findUnique({ where: { userId } }),
      prisma.userProgress.findMany({
        where: { userId },
        select: {
          problemId: true,
          nextReviewDate: true,
          problem: {
            select: {
              id: true,
              leetcodeId: true,
              title: true,
              url: true,
              difficulty: true,
              topicTags: true,
            },
          },
        },
      }),
      prisma.submission.findMany({
        where: { userId },
        select: {
          submittedAt: true,
          status: true,
          timeSpent: true,
          problem: { select: { id: true, leetcodeId: true, title: true, difficulty: true } },
        },
        orderBy: { submittedAt: "desc" },
        take: 5,
      }),
      prisma.submission.count({ where: { userId, submittedAt: { gte: weekStart } } }),
      prisma.submission.findMany({
        where: { userId, submittedAt: { gte: streakWindowStart } },
        select: { submittedAt: true },
      }),
      prisma.submission.findMany({
        where: { userId, submittedAt: { gte: startOfToday } },
        select: { problemId: true },
      }),
    ])

  const trackSlug = getTrackSlug(preferences?.targetRoadmap)
  const selectedTrack = trackSlug
    ? await prisma.studyTrack.findUnique({
        where: { slug: trackSlug },
        select: {
          problems: {
            orderBy: { position: "asc" },
            select: {
              problem: {
                select: { id: true, leetcodeId: true, title: true, url: true, difficulty: true, topicTags: true },
              },
            },
          },
        },
      })
    : null
  const planProblems =
    selectedTrack?.problems.map((item) => item.problem) ??
    (await prisma.problem.findMany({
      orderBy: { leetcodeId: "asc" },
      take: 250,
      select: { id: true, leetcodeId: true, title: true, url: true, difficulty: true, topicTags: true },
    }))

  const progressByProblem = new Map(progress.map((item) => [item.problemId, item]))
  const planProblemIds = new Set(planProblems.map((problem) => problem.id))
  const completedToday = new Set(todaySubmissions.map((submission) => submission.problemId))
  const dueProgress = progress
    .filter((item) => item.nextReviewDate <= now)
    .sort((a, b) => a.nextReviewDate.getTime() - b.nextReviewDate.getTime())
  const dueCount = dueProgress.length
  const overdueCount = dueProgress.filter((item) => item.nextReviewDate < startOfToday).length
  const solvedCount = progress.length
  const isNewUser = solvedCount === 0
  const streak = getCurrentStreak(streakSubmissions.map((item) => item.submittedAt), todayKey)
  const dailyGoal = Math.max(1, preferences?.dailyGoal ?? 3)
  const weeklyGoal = dailyGoal * 7
  const dailyGoalCompleted = Array.from(completedToday).filter((id) => planProblemIds.has(id) || progressByProblem.has(id)).length
  const dailyGoalMet = dailyGoalCompleted >= dailyGoal
  const reminderTime = preferences?.studyReminderTime ?? ""
  const shouldShowReminder =
    Boolean(preferences?.studyReminderEnabled && reminderTime) && !streak.activeToday && getTimeKey(now) >= reminderTime
  const difficultyCounts = progress.reduce(
    (acc, item) => {
      acc[item.problem.difficulty] = (acc[item.problem.difficulty] ?? 0) + 1
      return acc
    },
    { Easy: 0, Medium: 0, Hard: 0 } as Record<string, number>,
  )
  const topWeakTopics = getTopTopics(dueProgress.map((item) => item.problem))

  const lastSolvedPlanIndex = planProblems.reduce(
    (lastIndex, problem, index) => (progressByProblem.has(problem.id) ? index : lastIndex),
    -1,
  )
  const nextNewProblem =
    planProblems.find((problem, index) => index > lastSolvedPlanIndex && !progressByProblem.has(problem.id)) ??
    planProblems.find((problem) => !progressByProblem.has(problem.id)) ??
    null
  const trackSolved = planProblems.filter((problem) => progressByProblem.has(problem.id)).length

  const upcoming = progress
    .filter((item) => item.nextReviewDate > now)
    .sort((a, b) => a.nextReviewDate.getTime() - b.nextReviewDate.getTime())
  const nextUpcoming = upcoming[0]

  const daysToInterview = preferences?.targetInterviewDate
    ? Math.ceil((preferences.targetInterviewDate.getTime() - now.getTime()) / 86_400_000)
    : null

  const firstName = session.user.name?.split(" ")[0]
  const problemsQuery = trackSlug ? `?track=${trackSlug}&status=unsolved` : "?status=unsolved"

  return (
    <main className="page space-y-8">
      {/* Greeting */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm muted">
            {new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long" }).format(now)}
          </p>
          <h1 className="page-title mt-1">
            {getGreeting(now)}
            {firstName ? `, ${firstName}` : ""} 👋
          </h1>
          <p className="page-subtitle">
            {isNewUser
              ? "Welcome to AlgoPilot. Let's get your first problem done."
              : dueCount > 0
                ? `You have ${dueCount} problem${dueCount === 1 ? "" : "s"} to review. Start there — it only takes a few minutes.`
                : "No reviews due. A great day to learn something new."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {preferences?.targetRoadmap ? <span className="badge">📚 {preferences.targetRoadmap}</span> : null}
          {daysToInterview !== null && daysToInterview >= 0 ? (
            <span className="badge badge-info">🎯 {daysToInterview} days to interview</span>
          ) : null}
        </div>
      </header>

      {shouldShowReminder ? (
        <div className="flex items-start gap-3 rounded-[var(--radius)] border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
          <span aria-hidden="true">⏰</span>
          <p>
            It&apos;s past your {reminderTime} study time and you haven&apos;t practised yet today. Even one review keeps your
            streak alive.
          </p>
        </div>
      ) : null}

      {/* Primary action */}
      {isNewUser ? (
        <section className="card card-accent p-6 sm:p-8 animate-fade-up">
          <p className="eyebrow">Getting started</p>
          <h2 className="mt-2 text-2xl font-bold text-white">How AlgoPilot works</h2>
          <p className="mt-1 max-w-2xl muted">
            Most people forget a problem a few weeks after solving it. AlgoPilot brings each one back right before you
            would forget, so the pattern sticks for your interviews.
          </p>
          <ol className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { n: 1, title: "Solve a problem", body: "Open it on LeetCode and solve it like you normally would." },
              { n: 2, title: "Tell us how it felt", body: "Come back and click “I solved it”. Pick Easy, Okay, Hard or Couldn’t solve." },
              { n: 3, title: "Review when reminded", body: "It shows up in Reviews later. Harder problems come back sooner." },
            ].map((step) => (
              <li key={step.n} className="card-inset">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-[var(--accent)] text-sm font-bold text-[var(--accent-ink)]">
                  {step.n}
                </span>
                <p className="mt-3 font-semibold text-white">{step.title}</p>
                <p className="mt-1 text-sm muted">{step.body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {nextNewProblem ? (
              <Link href="/session" className="btn btn-primary btn-lg">
                Start my first problem →
              </Link>
            ) : null}
            <Link href={`/problems${problemsQuery}`} className="btn btn-secondary btn-lg">
              Browse problems
            </Link>
            {!preferences ? (
              <Link href="/onboarding" className="btn btn-ghost">
                Set my study goals first
              </Link>
            ) : null}
          </div>
        </section>
      ) : (
        <section className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <div className="card card-accent p-6 animate-fade-up">
            <p className="eyebrow">{dueCount > 0 ? "Step 1 · Review" : "Next up · New problem"}</p>
            <h2 className="mt-2 text-2xl font-bold text-white">
              {dueCount > 0
                ? `Review ${dueCount} problem${dueCount === 1 ? "" : "s"}`
                : nextNewProblem
                  ? nextNewProblem.title
                  : "You've finished your track 🎉"}
            </h2>
            <p className="mt-1 muted">
              {dueCount > 0
                ? overdueCount > 0
                  ? `${overdueCount} ${overdueCount === 1 ? "is" : "are"} overdue. Re-solve each one, then rate how it felt.`
                  : "These are fading from memory. Re-solve each one, then rate how it felt."
                : nextNewProblem
                  ? "Your review queue is clear, so the best move now is a fresh problem from your track."
                  : "Every problem in your track is solved. Pick another track or keep up with reviews."}
            </p>

            {dueCount > 0 ? (
              <ul className="mt-5 space-y-2">
                {dueProgress.slice(0, 3).map((item) => (
                  <li key={item.problemId} className="card-inset flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-white">
                        {item.problem.leetcodeId}. {item.problem.title}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <DifficultyBadge difficulty={item.problem.difficulty} />
                        <span className={`badge ${item.nextReviewDate < startOfToday ? "badge-overdue" : "badge-due"}`}>
                          {item.nextReviewDate < startOfToday ? `Overdue · ${relativeDay(item.nextReviewDate, now)}` : "Due today"}
                        </span>
                      </div>
                    </div>
                    <a href={item.problem.url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm shrink-0">
                      Open ↗
                    </a>
                  </li>
                ))}
                {dueCount > 3 ? <li className="pl-1 text-sm muted">+ {dueCount - 3} more</li> : null}
              </ul>
            ) : nextNewProblem ? (
              <div className="mt-5 flex flex-wrap gap-1.5">
                <DifficultyBadge difficulty={nextNewProblem.difficulty} />
                {nextNewProblem.topicTags
                  .split(",")
                  .map((t) => t.trim())
                  .filter(Boolean)
                  .slice(0, 3)
                  .map((tag) => (
                    <span key={tag} className="badge">
                      {tag}
                    </span>
                  ))}
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/session" className="btn btn-primary btn-lg">
                {dueCount > 0 ? "Start reviewing →" : "Start today's session →"}
              </Link>
              <Link href={dueCount > 0 ? "/reviews?status=due" : `/problems${problemsQuery}`} className="btn btn-secondary btn-lg">
                {dueCount > 0 ? "See all reviews" : "Browse problems"}
              </Link>
            </div>
          </div>

          {/* Daily goal */}
          <div className="card flex flex-col">
            <div className="flex items-center justify-between">
              <h2 className="section-title">Today&apos;s goal</h2>
              {dailyGoalMet ? <span className="badge badge-done">Done ✓</span> : null}
            </div>
            <p className="mt-4 text-4xl font-bold text-white">
              {Math.min(dailyGoalCompleted, dailyGoal)}
              <span className="text-xl font-medium muted"> / {dailyGoal}</span>
            </p>
            <p className="text-sm muted">problems practised today</p>
            <div className="mt-4">
              <ProgressBar value={dailyGoalCompleted} max={dailyGoal} label="Daily goal progress" />
            </div>
            <p className="mt-4 text-sm muted">
              {dailyGoalMet
                ? "Goal reached. Anything more is a bonus!"
                : `${dailyGoal - dailyGoalCompleted} more to hit your goal. Reviews count too.`}
            </p>
            <div className="mt-auto pt-4">
              <Link href="/onboarding" className="text-sm font-medium text-[var(--accent)] hover:underline">
                Change daily goal
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Stats */}
      {!isNewUser ? (
        <section aria-label="Your stats" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard
            label="Due for review"
            value={dueCount}
            tone={dueCount > 0 ? "due" : "default"}
            hint={dueCount > 0 ? "Tap to review" : nextUpcoming ? `Next ${relativeDay(nextUpcoming.nextReviewDate, now)}` : "All caught up"}
            href="/reviews"
          />
          <StatCard
            label="Day streak"
            value={`${streak.currentStreak} 🔥`}
            hint={streak.activeToday ? "You practised today" : streak.currentStreak > 0 ? "Practise today to keep it" : "Solve one to start"}
          />
          <StatCard label="Problems solved" value={solvedCount} hint={trackSlug ? `${trackSolved} / ${planProblems.length} in your track` : "Total tracked"} href="/analytics" />
          <StatCard label="This week" value={`${weeklySubmissions}`} hint={`of ${weeklyGoal} goal · last 7 days`} />
        </section>
      ) : null}

      {/* Details */}
      {!isNewUser ? (
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="card">
            <div className="flex items-center justify-between">
              <h2 className="section-title">Recent activity</h2>
              <Link href="/analytics" className="text-sm muted hover:text-white">
                See progress →
              </Link>
            </div>
            {recentSubmissions.length > 0 ? (
              <ul className="mt-4 divide-y divide-white/[0.06]">
                {recentSubmissions.map((submission) => (
                  <li key={`${submission.problem.id}-${submission.submittedAt.toISOString()}`} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">
                        {submission.problem.leetcodeId}. {submission.problem.title}
                      </p>
                      <p className="text-xs muted">
                        {submission.problem.difficulty}
                        {submission.timeSpent ? ` · ${submission.timeSpent} min` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs muted">
                      {relativeDay(submission.submittedAt, now) === "today" ? "Today" : formatShortDate(submission.submittedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm muted">Nothing yet.</p>
            )}
          </div>

          <div className="card space-y-6">
            <div>
              <h2 className="section-title">Solved by difficulty</h2>
              <div className="mt-4 space-y-3">
                {(["Easy", "Medium", "Hard"] as const).map((difficulty) => (
                  <div key={difficulty}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span className="text-[var(--text-2)]">{difficulty}</span>
                      <span className="muted">{difficultyCounts[difficulty]}</span>
                    </div>
                    <ProgressBar
                      value={difficultyCounts[difficulty]}
                      max={solvedCount || 1}
                      label={`${difficulty} solved`}
                      colorClass={difficulty === "Easy" ? "!bg-emerald-400" : difficulty === "Medium" ? "!bg-amber-400" : "!bg-rose-400"}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h2 className="section-title">Topics slipping right now</h2>
              <p className="mt-1 text-sm muted">Topics that appear most in your due reviews.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {topWeakTopics.length > 0 ? (
                  topWeakTopics.map(([topic, count]) => (
                    <span key={topic} className="badge badge-due">
                      {topic} · {count}
                    </span>
                  ))
                ) : (
                  <span className="text-sm muted">None — your memory is in good shape.</span>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : (
        <EmptyState
          icon="📈"
          title="Your stats will appear here"
          description="After your first solve you'll see your streak, problems due for review and which topics need more practice."
        />
      )}

      <Explainer title="Why do problems come back for review?">
        <p>
          AlgoPilot uses <strong className="text-white">spaced repetition</strong>: each time you solve a problem and rate
          how it felt, it schedules the next review.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Couldn&apos;t solve it → it comes back tomorrow.</li>
          <li>Easy → it waits longer (a week, then weeks, then months).</li>
          <li>Every successful review makes the next gap longer.</li>
        </ul>
        <p>Result: you spend minutes a day and still remember patterns months later.</p>
      </Explainer>
    </main>
  )
}
