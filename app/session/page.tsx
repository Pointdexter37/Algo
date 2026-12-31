import Link from "next/link"
import { redirect } from "next/navigation"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { CURATED_TRACKS } from "@/lib/studyTracks"
import MarkSolvedModal from "@/components/MarkSolvedModal"
import { DifficultyBadge, EmptyState, PageHeader, ProgressBar } from "@/components/ui"

export const metadata = { title: "Today's session" }

export default async function StudySessionPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    redirect("/signin?callbackUrl=/session")
  }

  const userId = session.user.id
  const preferences = await prisma.userPreference.findUnique({ where: { userId } })
  const track = CURATED_TRACKS.find((item) => item.title === preferences?.targetRoadmap)
  const now = new Date()
  const todayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now)
  const startOfToday = new Date(`${todayKey}T00:00:00+05:30`)

  const [progress, trackProblems, todaySubmissions] = await Promise.all([
    prisma.userProgress.findMany({
      where: { userId },
      select: { problemId: true, nextReviewDate: true },
    }),
    track
      ? prisma.studyTrackProblem.findMany({
          where: { track: { slug: track.slug } },
          orderBy: { position: "asc" },
          select: {
            problem: {
              select: { id: true, leetcodeId: true, title: true, difficulty: true, url: true, topicTags: true },
            },
          },
        })
      : prisma.problem.findMany({
          orderBy: { leetcodeId: "asc" },
          take: 250,
          select: { id: true, leetcodeId: true, title: true, difficulty: true, url: true, topicTags: true },
        }),
    prisma.submission.findMany({
      where: { userId, submittedAt: { gte: startOfToday } },
      select: { problemId: true },
    }),
  ])

  const problems = trackProblems.map((item) => ("problem" in item ? item.problem : item))
  const progressByProblem = new Map(progress.map((item) => [item.problemId, item]))
  const doneToday = new Set(todaySubmissions.map((s) => s.problemId)).size
  const due = problems.filter((problem) => {
    const itemProgress = progressByProblem.get(problem.id)
    return itemProgress && itemProgress.nextReviewDate <= now
  })
  const fresh = problems.filter((problem) => !progressByProblem.has(problem.id))
  const dailyGoal = Math.max(1, preferences?.dailyGoal ?? 3)
  const remainingTarget = Math.max(1, dailyGoal - doneToday)
  const queue = [...due, ...fresh].slice(0, Math.max(remainingTarget, Math.min(due.length, dailyGoal)))
  const current = queue[0] ?? null
  const upNext = queue.slice(1)

  return (
    <main className="page page-narrow space-y-8">
      <PageHeader
        eyebrow="Guided session"
        title="Today's practice"
        description="Work through one problem at a time: due reviews first, then fresh problems from your track."
        actions={
          <Link href="/dashboard" className="btn btn-secondary btn-sm">
            ← Back to Today
          </Link>
        }
      />

      {/* Session progress */}
      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-medium text-white">
            {doneToday >= dailyGoal
              ? `Daily goal complete (${doneToday} of ${dailyGoal})`
              : `${doneToday} of ${dailyGoal} done today`}
          </span>
          <span className="muted">{track?.title ?? "All problems"}</span>
        </div>
        <ProgressBar value={doneToday} max={dailyGoal} label="Today's session progress" />
      </section>

      {/* Current problem */}
      {current ? (
        (() => {
          const itemProgress = progressByProblem.get(current.id)
          const isDue = Boolean(itemProgress && itemProgress.nextReviewDate <= now)
          const topics = current.topicTags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 3)

          return (
            <section className="card card-accent space-y-5 p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="eyebrow">Up now · 1 of {queue.length}</span>
                <span className={`badge ${isDue ? "badge-due" : "badge-info"}`}>
                  {isDue ? "Review due" : "New problem"}
                </span>
              </div>

              <div>
                <h2 className="text-2xl font-bold text-white">
                  {current.leetcodeId}. {current.title}
                </h2>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <DifficultyBadge difficulty={current.difficulty} />
                  {topics.map((topic) => (
                    <span key={topic} className="badge">
                      {topic}
                    </span>
                  ))}
                </div>
              </div>

              <p className="text-sm muted">
                {isDue
                  ? "Try solving this from memory on LeetCode without looking at your old notes, then log how it felt."
                  : "Open this on LeetCode and give it a try. When you're done, click 'I solved it' so we can schedule your review."}
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <a href={current.url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                  Open on LeetCode ↗
                </a>
                <MarkSolvedModal problemId={current.id} isSolved={Boolean(itemProgress)} isDue={isDue} />
                <Link href={`/problems/${current.id}`} className="btn btn-ghost btn-sm">
                  Notes & history
                </Link>
              </div>
            </section>
          )
        })()
      ) : (
        <EmptyState
          icon="🎉"
          title="You're all caught up!"
          description="There are no due reviews or unsolved problems left in your current track. Switch tracks or pick any problem from the library."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/roadmap" className="btn btn-primary">
                Pick another track
              </Link>
              <Link href="/problems" className="btn btn-secondary">
                Browse all problems
              </Link>
            </div>
          }
        />
      )}

      {/* Next in queue */}
      {upNext.length > 0 ? (
        <section className="space-y-3">
          <h2 className="section-title">Next in your session</h2>
          <ul className="space-y-2.5">
            {upNext.map((problem, index) => {
              const itemProgress = progressByProblem.get(problem.id)
              const isDue = Boolean(itemProgress && itemProgress.nextReviewDate <= now)
              return (
                <li key={problem.id} className="card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs muted">
                      Step {index + 2} · {isDue ? "Review due" : "New problem"}
                    </p>
                    <p className="mt-0.5 truncate font-semibold text-white">
                      {problem.leetcodeId}. {problem.title}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <DifficultyBadge difficulty={problem.difficulty} />
                      {problem.topicTags
                        .split(",")
                        .map((t) => t.trim())
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((tag) => (
                          <span key={tag} className="badge">
                            {tag}
                          </span>
                        ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a href={problem.url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
                      Open ↗
                    </a>
                    <MarkSolvedModal problemId={problem.id} isSolved={Boolean(itemProgress)} isDue={isDue} />
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}
    </main>
  )
}
