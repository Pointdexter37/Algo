import Link from "next/link"
import { redirect } from "next/navigation"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { saveUserPreferences } from "@/app/actions/preferences"
import { CURATED_TRACKS } from "@/lib/studyTracks"
import { PageHeader, ProgressBar } from "@/components/ui"

export const metadata = { title: "Roadmap" }

function normalizeRoadmapSelection(value: string | null | undefined) {
  const trimmed = value?.trim()
  if (!trimmed) return ""

  const directMatch = CURATED_TRACKS.find(
    (track) => track.title === trimmed || track.slug === trimmed,
  )
  if (directMatch) return directMatch.title

  const compactValue = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
  const slugMatch = CURATED_TRACKS.find(
    (track) => track.slug.toLowerCase().replace(/-/g, " ") === compactValue,
  )

  return slugMatch?.title ?? trimmed
}

export default async function RoadmapPage() {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    redirect("/signin?callbackUrl=/roadmap")
  }

  const preferences = await prisma.userPreference.findUnique({
    where: { userId: session.user.id },
  })

  const selectedRoadmap = normalizeRoadmapSelection(preferences?.targetRoadmap)
  const now = new Date()
  const daysUntilInterview = preferences?.targetInterviewDate
    ? Math.max(0, Math.ceil((preferences.targetInterviewDate.getTime() - now.getTime()) / 86_400_000))
    : null

  const progress = await prisma.userProgress.findMany({
    where: { userId: session.user.id },
    select: { problemId: true, nextReviewDate: true },
  })

  const solvedProblemIds = new Set(progress.map((item) => item.problemId))
  const dueProblemIds = new Set(
    progress.filter((item) => item.nextReviewDate <= now).map((item) => item.problemId),
  )

  const trackSummaries = await Promise.all(
    CURATED_TRACKS.map(async (track) => {
      const trackMembership = await prisma.studyTrack.findUnique({
        where: { slug: track.slug },
        select: {
          problems: {
            orderBy: { position: "asc" },
            select: {
              problemId: true,
              position: true,
              problem: { select: { id: true, leetcodeId: true, title: true } },
            },
          },
        },
      })

      const problems = trackMembership?.problems ?? []
      const solved = problems.filter((m) => solvedProblemIds.has(m.problemId)).length
      const due = problems.filter((m) => dueProblemIds.has(m.problemId)).length
      const completion = problems.length === 0 ? 0 : Math.round((solved / problems.length) * 100)

      return {
        ...track,
        total: problems.length,
        solved,
        due,
        completion,
        preview: problems.slice(0, 5).map((m) => ({
          id: m.problem.id,
          position: m.position,
          leetcodeId: m.problem.leetcodeId,
          title: m.problem.title,
          solved: solvedProblemIds.has(m.problemId),
          due: dueProblemIds.has(m.problemId),
        })),
      }
    }),
  )

  return (
    <main className="page space-y-8">
      <PageHeader
        eyebrow="Study tracks"
        title="Your roadmap"
        description="Pick one curated sheet to follow in order. You can switch tracks anytime without losing your progress."
        actions={
          daysUntilInterview !== null ? (
            <span className="badge badge-info">
              🎯 {daysUntilInterview === 0 ? "Interview is today" : `${daysUntilInterview} days to interview`}
            </span>
          ) : null
        }
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {trackSummaries.map((item) => {
          const selected = selectedRoadmap === item.title

          return (
            <form key={item.slug} action={saveUserPreferences} className="flex">
              <input type="hidden" name="targetRoadmap" value={item.title} />
              <div className={`card flex w-full flex-col gap-4 ${selected ? "card-accent" : ""}`}>
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-lg font-semibold text-white">{item.title}</h2>
                    {selected ? <span className="badge badge-accent">Active</span> : null}
                  </div>
                  <p className="text-sm muted">{item.description}</p>
                </div>

                <div className="card-inset space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-white">
                      {item.solved} / {item.total} solved
                    </span>
                    <span className="muted">{item.completion}%</span>
                  </div>
                  <ProgressBar value={item.solved} max={item.total || 1} label={`${item.title} progress`} />
                  {item.due > 0 ? (
                    <p className="text-xs text-amber-300">{item.due} due for review</p>
                  ) : null}
                </div>

                {item.preview.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider muted">First few problems</p>
                    <ol className="space-y-1.5 text-sm">
                      {item.preview.map((p) => (
                        <li key={p.id} className="flex items-center justify-between gap-2">
                          <Link href={`/problems/${p.id}`} className="truncate text-[var(--text-2)] hover:text-white">
                            <span className="mr-1.5 muted">{p.position}.</span>
                            {p.title}
                          </Link>
                          {p.due ? (
                            <span className="badge badge-due shrink-0">Due</span>
                          ) : p.solved ? (
                            <span className="text-xs font-semibold text-emerald-300 shrink-0">✓</span>
                          ) : null}
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : null}

                <div className="mt-auto pt-2">
                  {selected ? (
                    <Link href={`/problems?track=${item.slug}&sort=recommended`} className="btn btn-primary w-full">
                      Continue this track →
                    </Link>
                  ) : (
                    <button type="submit" className="btn btn-secondary w-full">
                      Switch to this track
                    </button>
                  )}
                </div>
              </div>
            </form>
          )
        })}
      </section>
    </main>
  )
}
