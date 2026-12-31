import Link from "next/link"
import { notFound } from "next/navigation"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import MarkSolvedModal from "@/components/MarkSolvedModal"
import { DifficultyBadge, EmptyState, Explainer, StatCard, memoryStrength, relativeDay } from "@/components/ui"

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date)
}

function ratingLabel(rating: number) {
  if (rating <= 1) return { label: "Couldn't solve", cls: "badge-overdue" }
  if (rating === 2) return { label: "Hard", cls: "badge-hard" }
  if (rating === 3) return { label: "Okay", cls: "badge-due" }
  return { label: "Easy", cls: "badge-done" }
}

export default async function ProblemDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const session = await getServerSession(authOptions)
  const problem = await prisma.problem.findUnique({
    where: { id },
    select: {
      id: true,
      leetcodeId: true,
      title: true,
      difficulty: true,
      topicTags: true,
      url: true,
      isPremium: true,
    },
  })

  if (!problem) notFound()

  const [progress, attempts] = session?.user?.id
    ? await Promise.all([
        prisma.userProgress.findUnique({
          where: { userId_problemId: { userId: session.user.id, problemId: problem.id } },
          select: {
            nextReviewDate: true,
            interval: true,
            repetitions: true,
            easeFactor: true,
            difficultyRating: true,
          },
        }),
        prisma.reviewAttempt.findMany({
          where: { userId: session.user.id, problemId: problem.id },
          orderBy: { reviewedAt: "desc" },
          take: 10,
          select: {
            reviewedAt: true,
            rating: true,
            confidenceBefore: true,
            confidenceAfter: true,
            hintsUsed: true,
            notes: true,
            timeSpent: true,
            outcome: true,
          },
        }),
      ])
    : [null, []]

  const now = new Date()
  const isDue = Boolean(progress && progress.nextReviewDate <= now)
  const strength = progress ? memoryStrength(progress.repetitions, progress.easeFactor) : null
  const topics = problem.topicTags
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)

  return (
    <main className="page page-narrow space-y-8">
      <Link href="/problems" className="inline-flex items-center gap-1.5 text-sm muted hover:text-white">
        ← Back to problems
      </Link>

      <section className="card card-accent p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <DifficultyBadge difficulty={problem.difficulty} />
          {problem.isPremium ? <span className="badge badge-medium">LeetCode Premium</span> : null}
          {progress ? (
            isDue ? (
              <span className="badge badge-due">Due for review</span>
            ) : (
              <span className="badge badge-done">Review {relativeDay(progress.nextReviewDate, now)}</span>
            )
          ) : (
            <span className="badge">Not started</span>
          )}
          {strength ? <span className={`badge ${strength.cls}`}>Memory: {strength.label}</span> : null}
        </div>

        <h1 className="page-title mt-3">
          {problem.leetcodeId}. {problem.title}
        </h1>

        {topics.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {topics.map((topic) => (
              <span key={topic} className="badge">
                {topic}
              </span>
            ))}
          </div>
        ) : null}

        <p className="mt-4 text-sm muted">
          Solve this problem on LeetCode, then come back and log how it felt. AlgoPilot will remind you to revisit it
          right before you&apos;d forget.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a href={problem.url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
            Open on LeetCode ↗
          </a>
          {session?.user?.id ? (
            <MarkSolvedModal problemId={problem.id} isSolved={Boolean(progress)} isDue={isDue} />
          ) : (
            <Link href="/signin" className="btn btn-primary">
              Sign in to track
            </Link>
          )}
        </div>
      </section>

      {progress ? (
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <StatCard
            label="Next review"
            value={isDue ? "Now" : relativeDay(progress.nextReviewDate, now)}
            tone={isDue ? "due" : "default"}
            hint={formatDate(progress.nextReviewDate)}
          />
          <StatCard
            label="Memory strength"
            value={strength?.label ?? "New"}
            tone={strength?.label === "Strong" ? "done" : strength?.label === "Shaky" ? "overdue" : "default"}
            hint={`Current gap: ${progress.interval} day${progress.interval === 1 ? "" : "s"}`}
          />
          <StatCard
            label="Times reviewed"
            value={progress.repetitions}
            hint={progress.repetitions === 0 ? "First review coming up" : "Successful recalls in a row"}
          />
        </section>
      ) : null}

      <section className="card space-y-4">
        <div>
          <h2 className="section-title">Your past attempts</h2>
          <p className="mt-0.5 text-sm muted">Notes and ratings from previous solves stay here for quick reference.</p>
        </div>

        {attempts.length > 0 ? (
          <div className="space-y-3">
            {attempts.map((attempt) => {
              const badge = ratingLabel(attempt.rating)
              return (
                <article key={`${attempt.reviewedAt.toISOString()}-${attempt.rating}`} className="card-inset space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`badge ${badge.cls}`}>{badge.label}</span>
                      {attempt.timeSpent ? <span className="text-xs muted">{attempt.timeSpent} min</span> : null}
                      {attempt.hintsUsed > 0 ? (
                        <span className="text-xs muted">
                          · {attempt.hintsUsed} hint{attempt.hintsUsed === 1 ? "" : "s"}
                        </span>
                      ) : null}
                    </div>
                    <span className="text-xs muted">{formatDate(attempt.reviewedAt)}</span>
                  </div>
                  {attempt.notes ? (
                    <p className="whitespace-pre-wrap text-sm leading-6 text-[var(--text-2)]">{attempt.notes}</p>
                  ) : null}
                </article>
              )
            })}
          </div>
        ) : (
          <EmptyState
            icon="📝"
            title="No attempts logged yet"
            description="Open the problem on LeetCode, try solving it, and click 'I solved it' to record your first attempt and any notes you want to remember."
          />
        )}
      </section>

      <Explainer title="What does memory strength mean?">
        <p>
          Each time you review a problem without struggling, its memory strength rises from{" "}
          <strong className="text-white">Shaky</strong> to <strong className="text-white">Getting there</strong> to{" "}
          <strong className="text-white">Strong</strong>, and AlgoPilot waits longer before showing it again.
        </p>
      </Explainer>
    </main>
  )
}
