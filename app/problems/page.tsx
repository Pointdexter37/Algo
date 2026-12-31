import { prisma } from "@/lib/prisma"
import Link from "next/link"
import MarkSolvedModal from "@/components/MarkSolvedModal"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { CURATED_TRACKS } from "@/lib/studyTracks"
import { DifficultyBadge, EmptyState, PageHeader, relativeDay } from "@/components/ui"

export const metadata = { title: "Problems" }

function getDifficultyRank(difficulty: string) {
  if (difficulty === "Easy") return 0
  if (difficulty === "Medium") return 1
  return 2
}

function buildProblemsQuery(params: {
  q?: string
  difficulty?: string
  track?: string
  status?: string
  sort?: string
  topic?: string
  page?: number
}) {
  const searchParams = new URLSearchParams()

  if (params.q) searchParams.set("q", params.q)
  if (params.difficulty) searchParams.set("difficulty", params.difficulty)
  if (params.track) searchParams.set("track", params.track)
  if (params.status) searchParams.set("status", params.status)
  if (params.sort) searchParams.set("sort", params.sort)
  if (params.topic) searchParams.set("topic", params.topic)
  if (params.page && params.page > 1) searchParams.set("page", String(params.page))

  const query = searchParams.toString()
  return query ? `/problems?${query}` : "/problems"
}

function getProblemTopicScore(
  problem: { topicTags: string; difficulty: string },
  topicWeakness = new Map<string, number>(),
) {
  const baseWeight = getDifficultyRank(problem.difficulty) + 1
  const tags = problem.topicTags.split(", ").filter(Boolean)
  return tags.reduce((score, tag) => score + (topicWeakness.get(tag) ?? 0) + baseWeight, 0)
}

function getTopicWeaknessScores(
  problems: { id: string; topicTags: string; difficulty: string }[],
  dueProblemIds: Set<string>,
  solvedProblemIds: Set<string>,
) {
  const scores = new Map<string, number>()

  for (const problem of problems) {
    const isDue = dueProblemIds.has(problem.id)
    const isSolved = solvedProblemIds.has(problem.id)
    const weight = isDue ? 4 : isSolved ? 0 : 1
    if (weight === 0) continue

    const difficultyWeight = getDifficultyRank(problem.difficulty) + 1
    for (const tag of problem.topicTags.split(", ").filter(Boolean)) {
      scores.set(tag, (scores.get(tag) ?? 0) + weight + difficultyWeight)
    }
  }

  return scores
}

export default async function ProblemsPage({
  searchParams,
}: {
  searchParams?: Promise<{
    q?: string | string[]
    difficulty?: string | string[]
    track?: string | string[]
    status?: string | string[]
    sort?: string | string[]
    topic?: string | string[]
    page?: string | string[]
  }>
}) {
  const session = await getServerSession(authOptions)
  const userId = session?.user?.id
  const params = (await searchParams) ?? {}
  const rawQuery = typeof params.q === "string" ? params.q : ""
  const rawDifficulty = typeof params.difficulty === "string" ? params.difficulty : ""
  const rawTrack = typeof params.track === "string" ? params.track : ""
  const rawStatus = typeof params.status === "string" ? params.status : ""
  const rawSort = typeof params.sort === "string" ? params.sort : ""
  const rawTopic = typeof params.topic === "string" ? params.topic : ""
  const rawPage = typeof params.page === "string" ? params.page : ""
  const pageSize = 25
  const requestedPage = Number.parseInt(rawPage, 10)
  const currentPage = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const normalizedQuery = rawQuery.trim().toLowerCase()
  const selectedDifficulty =
    rawDifficulty === "Easy" || rawDifficulty === "Medium" || rawDifficulty === "Hard" ? rawDifficulty : ""
  const selectedTrack = CURATED_TRACKS.find((track) => track.slug === rawTrack)?.slug ?? ""
  const selectedStatus =
    rawStatus === "all" || rawStatus === "unsolved" || rawStatus === "solved" || rawStatus === "due" ? rawStatus : "all"
  const defaultSort = userId ? "recommended" : "leetcode-asc"
  const selectedSort =
    rawSort === "recommended" ||
    rawSort === "leetcode-asc" ||
    rawSort === "leetcode-desc" ||
    rawSort === "difficulty-asc" ||
    rawSort === "difficulty-desc" ||
    rawSort === "title-asc"
      ? rawSort
      : defaultSort

  const problems = await prisma.problem.findMany({
    orderBy: { leetcodeId: "asc" },
    take: 250,
  })

  const roadmapPositionByProblemId = new Map<string, number>()
  let visibleProblems = problems
  if (selectedTrack) {
    const track = await prisma.studyTrack.findUnique({
      where: { slug: selectedTrack },
      select: {
        problems: {
          orderBy: { position: "asc" },
          select: {
            position: true,
            problem: {
              select: {
                id: true,
                leetcodeId: true,
                title: true,
                difficulty: true,
                topicTags: true,
                url: true,
                isPremium: true,
                createdAt: true,
                updatedAt: true,
              },
            },
          },
        },
      },
    })

    visibleProblems =
      track?.problems.map((membership) => {
        roadmapPositionByProblemId.set(membership.problem.id, membership.position ?? Number.MAX_SAFE_INTEGER)
        return membership.problem
      }) ?? []
  }

  const now = new Date()
  const solvedProblemIds = new Set<string>()
  const dueProblemIds = new Set<string>()
  const nextReviewByProblemId = new Map<string, Date>()
  let solvedCount = 0

  if (userId) {
    const progress = await prisma.userProgress.findMany({
      where: { userId },
      select: { problemId: true, nextReviewDate: true },
    })

    progress.forEach((p) => {
      solvedProblemIds.add(p.problemId)
      if (p.nextReviewDate) {
        nextReviewByProblemId.set(p.problemId, p.nextReviewDate)
        if (p.nextReviewDate <= now) dueProblemIds.add(p.problemId)
      }
    })
    solvedCount = solvedProblemIds.size
  }

  const activeProblems = userId
    ? visibleProblems.filter((problem) => dueProblemIds.has(problem.id) || !solvedProblemIds.has(problem.id))
    : visibleProblems
  const topicWeakness = userId
    ? getTopicWeaknessScores(activeProblems, dueProblemIds, solvedProblemIds)
    : new Map<string, number>()

  const availableTopics = Array.from(
    new Set(visibleProblems.flatMap((problem) => problem.topicTags.split(", ").filter(Boolean))),
  ).sort((a, b) => a.localeCompare(b))
  const selectedTopic = availableTopics.find((topic) => topic === rawTopic) ?? ""

  const sortedProblems = visibleProblems
    .filter((problem) => {
      const matchesQuery =
        normalizedQuery.length === 0 ||
        problem.title.toLowerCase().includes(normalizedQuery) ||
        problem.topicTags.toLowerCase().includes(normalizedQuery) ||
        problem.leetcodeId.toString().includes(normalizedQuery)

      const matchesDifficulty = selectedDifficulty.length === 0 || problem.difficulty === selectedDifficulty

      const matchesTopic =
        selectedTopic.length === 0 || problem.topicTags.split(", ").some((tag) => tag === selectedTopic)

      const matchesStatus =
        selectedStatus === "all" ||
        (selectedStatus === "solved" && solvedProblemIds.has(problem.id)) ||
        (selectedStatus === "unsolved" && !solvedProblemIds.has(problem.id)) ||
        (selectedStatus === "due" && dueProblemIds.has(problem.id))

      return matchesQuery && matchesDifficulty && matchesTopic && matchesStatus
    })
    .sort((a, b) => {
      if (selectedSort === "recommended") {
        const leftDue = dueProblemIds.has(a.id) ? 1 : 0
        const rightDue = dueProblemIds.has(b.id) ? 1 : 0
        if (leftDue !== rightDue) return rightDue - leftDue

        const leftSolved = solvedProblemIds.has(a.id) ? 1 : 0
        const rightSolved = solvedProblemIds.has(b.id) ? 1 : 0
        if (leftSolved !== rightSolved) return leftSolved - rightSolved

        const leftPosition = roadmapPositionByProblemId.get(a.id) ?? Number.MAX_SAFE_INTEGER
        const rightPosition = roadmapPositionByProblemId.get(b.id) ?? Number.MAX_SAFE_INTEGER
        if (selectedTrack && leftPosition !== rightPosition) return leftPosition - rightPosition

        const scoreDiff = getProblemTopicScore(b, topicWeakness) - getProblemTopicScore(a, topicWeakness)
        if (scoreDiff !== 0) return scoreDiff

        return a.leetcodeId - b.leetcodeId
      }

      if (selectedSort === "leetcode-desc") return b.leetcodeId - a.leetcodeId
      if (selectedSort === "difficulty-asc") {
        return getDifficultyRank(a.difficulty) - getDifficultyRank(b.difficulty) || a.leetcodeId - b.leetcodeId
      }
      if (selectedSort === "difficulty-desc") {
        return getDifficultyRank(b.difficulty) - getDifficultyRank(a.difficulty) || a.leetcodeId - b.leetcodeId
      }
      if (selectedSort === "title-asc") {
        return a.title.localeCompare(b.title) || a.leetcodeId - b.leetcodeId
      }
      return a.leetcodeId - b.leetcodeId
    })

  const totalPages = Math.max(1, Math.ceil(sortedProblems.length / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const filteredProblems = sortedProblems.slice((safePage - 1) * pageSize, safePage * pageSize)
  const hasFilters = Boolean(
    rawQuery || selectedDifficulty || selectedTrack || selectedStatus !== "all" || selectedTopic || selectedSort !== defaultSort,
  )
  const selectedTrackTitle = CURATED_TRACKS.find((track) => track.slug === selectedTrack)?.title

  return (
    <main className="page space-y-6">
      <PageHeader
        eyebrow="Library"
        title="Problems"
        description="Pick a problem, solve it on LeetCode, then click “I solved it” so AlgoPilot reminds you before you forget."
        actions={
          userId ? (
            <Link href="/session" className="btn btn-primary">
              Start today&apos;s session →
            </Link>
          ) : (
            <Link href="/signup" className="btn btn-primary">
              Sign up to track progress
            </Link>
          )
        }
      />

      {userId && solvedCount === 0 ? (
        <div className="card card-accent text-sm text-[var(--text-2)]">
          <strong className="text-white">New here?</strong> Pick any problem below, click{" "}
          <strong className="text-white">LeetCode ↗</strong> to solve it, then come back and click{" "}
          <strong className="text-white">I solved it</strong>. We&apos;ll schedule your review automatically.
        </div>
      ) : null}

      {!userId ? (
        <div className="card card-accent flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-[var(--text-2)]">
            You can browse the full library without an account. Sign in to save solved problems and schedule reviews.
          </p>
          <Link href="/signin?callbackUrl=/problems" className="btn btn-secondary btn-sm shrink-0">
            Sign in
          </Link>
        </div>
      ) : null}

      {/* Track quick switcher */}
      <div className="flex flex-wrap gap-2" aria-label="Study tracks">
        <Link
          href={buildProblemsQuery({
            q: rawQuery || undefined,
            difficulty: selectedDifficulty || undefined,
            status: selectedStatus !== "all" ? selectedStatus : undefined,
            sort: selectedSort !== defaultSort ? selectedSort : undefined,
            topic: selectedTopic || undefined,
          })}
          className={`btn btn-sm ${selectedTrack === "" ? "btn-primary" : "btn-secondary"}`}
        >
          All tracks
        </Link>
        {CURATED_TRACKS.map((track) => (
          <Link
            key={track.slug}
            href={buildProblemsQuery({
              track: track.slug,
              q: rawQuery || undefined,
              difficulty: selectedDifficulty || undefined,
              status: selectedStatus !== "all" ? selectedStatus : undefined,
              sort: selectedSort !== defaultSort ? selectedSort : undefined,
              topic: selectedTopic || undefined,
            })}
            className={`btn btn-sm ${selectedTrack === track.slug ? "btn-primary" : "btn-secondary"}`}
          >
            {track.title}
          </Link>
        ))}
      </div>

      {/* Filter toolbar */}
      <form
        method="get"
        className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,0.8fr))_auto] lg:items-end"
      >
        {selectedTrack ? <input type="hidden" name="track" value={selectedTrack} /> : null}
        {selectedTopic ? <input type="hidden" name="topic" value={selectedTopic} /> : null}

        <div>
          <label htmlFor="q" className="label">
            Search
          </label>
          <input
            id="q"
            name="q"
            defaultValue={rawQuery}
            placeholder="Title, topic, or #number"
            className="input"
          />
        </div>

        <div>
          <label htmlFor="difficulty" className="label">
            Difficulty
          </label>
          <select id="difficulty" name="difficulty" defaultValue={selectedDifficulty} className="select">
            <option value="">All levels</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
        </div>

        <div>
          <label htmlFor="status" className="label">
            Status
          </label>
          <select id="status" name="status" defaultValue={selectedStatus} className="select">
            <option value="all">All</option>
            <option value="unsolved">Not started</option>
            <option value="due">Due for review</option>
            <option value="solved">Solved</option>
          </select>
        </div>

        <div>
          <label htmlFor="sort" className="label">
            Sort by
          </label>
          <select id="sort" name="sort" defaultValue={selectedSort} className="select">
            <option value="recommended">Recommended</option>
            <option value="leetcode-asc">Number (low → high)</option>
            <option value="leetcode-desc">Number (high → low)</option>
            <option value="difficulty-asc">Easiest first</option>
            <option value="difficulty-desc">Hardest first</option>
            <option value="title-asc">Title (A → Z)</option>
          </select>
        </div>

        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary flex-1 lg:flex-none">
            Apply
          </button>
          {hasFilters ? (
            <Link href="/problems" className="btn btn-ghost">
              Clear
            </Link>
          ) : null}
        </div>
      </form>

      {/* Collapsible topic filter */}
      {availableTopics.length > 0 ? (
        <details className="disclosure card-inset" open={Boolean(selectedTopic)}>
          <summary className="flex items-center justify-between gap-2 text-sm font-medium text-[var(--text-2)]">
            <span>
              Filter by topic{selectedTopic ? `: ${selectedTopic}` : ""}
            </span>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="disclosure-chevron h-4 w-4 fill-none stroke-current stroke-2 transition-transform"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </summary>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Link
              href={buildProblemsQuery({
                q: rawQuery || undefined,
                difficulty: selectedDifficulty || undefined,
                track: selectedTrack || undefined,
                status: selectedStatus !== "all" ? selectedStatus : undefined,
                sort: selectedSort !== defaultSort ? selectedSort : undefined,
              })}
              className={`badge ${selectedTopic === "" ? "badge-accent" : "hover:border-white/25"}`}
            >
              All topics
            </Link>
            {availableTopics.slice(0, 20).map((topic) => (
              <Link
                key={topic}
                href={buildProblemsQuery({
                  q: rawQuery || undefined,
                  difficulty: selectedDifficulty || undefined,
                  track: selectedTrack || undefined,
                  status: selectedStatus !== "all" ? selectedStatus : undefined,
                  sort: selectedSort !== defaultSort ? selectedSort : undefined,
                  topic,
                })}
                className={`badge ${selectedTopic === topic ? "badge-accent" : "hover:border-white/25"}`}
              >
                {topic}
              </Link>
            ))}
          </div>
        </details>
      ) : null}

      {/* Result count */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm muted">
        <p>
          Showing {filteredProblems.length ? (safePage - 1) * pageSize + 1 : 0}–
          {Math.min(safePage * pageSize, sortedProblems.length)} of {sortedProblems.length} problem
          {sortedProblems.length === 1 ? "" : "s"}
          {selectedTrackTitle ? ` in ${selectedTrackTitle}` : ""}
        </p>
        {hasFilters ? (
          <Link href="/problems" className="font-medium text-[var(--accent)] hover:underline">
            Clear all filters
          </Link>
        ) : null}
      </div>

      {/* Problem list */}
      {filteredProblems.length > 0 ? (
        <section className="card overflow-hidden p-0">
          <ul className="divide-y divide-white/[0.06]">
            {filteredProblems.map((problem) => {
              const isSolved = solvedProblemIds.has(problem.id)
              const isDue = dueProblemIds.has(problem.id)
              const nextReview = nextReviewByProblemId.get(problem.id)
              const tags = problem.topicTags
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean)

              return (
                <li
                  key={problem.id}
                  className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-white/[0.025] sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/problems/${problem.id}`}
                        className="font-semibold text-white hover:text-[var(--accent)]"
                      >
                        {problem.leetcodeId}. {problem.title}
                      </Link>
                      {problem.isPremium ? <span className="badge badge-medium">Premium</span> : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <DifficultyBadge difficulty={problem.difficulty} />
                      {isDue ? (
                        <span className="badge badge-due">Review due</span>
                      ) : isSolved && nextReview ? (
                        <span className="badge badge-done">Review {relativeDay(nextReview, now)}</span>
                      ) : isSolved ? (
                        <span className="badge badge-done">Solved</span>
                      ) : (
                        <span className="badge">Not started</span>
                      )}
                      {tags.slice(0, 3).map((tag) => (
                        <span key={tag} className="badge hidden sm:inline-flex">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <a
                      href={problem.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-ghost btn-sm"
                    >
                      LeetCode ↗
                    </a>
                    {userId ? (
                      <MarkSolvedModal problemId={problem.id} isSolved={isSolved} isDue={isDue} />
                    ) : (
                      <Link href="/signin?callbackUrl=/problems" className="btn btn-secondary btn-sm">
                        Sign in to log
                      </Link>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>

          {totalPages > 1 ? (
            <nav
              className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] px-4 py-3 sm:px-5"
              aria-label="Pagination"
            >
              <p className="text-sm muted">
                Page {safePage} of {totalPages}
              </p>
              <div className="flex gap-2">
                {safePage > 1 ? (
                  <Link
                    href={buildProblemsQuery({
                      q: rawQuery || undefined,
                      difficulty: selectedDifficulty || undefined,
                      track: selectedTrack || undefined,
                      status: selectedStatus !== "all" ? selectedStatus : undefined,
                      sort: selectedSort !== defaultSort ? selectedSort : undefined,
                      topic: selectedTopic || undefined,
                      page: safePage - 1,
                    })}
                    className="btn btn-secondary btn-sm"
                  >
                    ← Previous
                  </Link>
                ) : null}
                {safePage < totalPages ? (
                  <Link
                    href={buildProblemsQuery({
                      q: rawQuery || undefined,
                      difficulty: selectedDifficulty || undefined,
                      track: selectedTrack || undefined,
                      status: selectedStatus !== "all" ? selectedStatus : undefined,
                      sort: selectedSort !== defaultSort ? selectedSort : undefined,
                      topic: selectedTopic || undefined,
                      page: safePage + 1,
                    })}
                    className="btn btn-primary btn-sm"
                  >
                    Next →
                  </Link>
                ) : null}
              </div>
            </nav>
          ) : null}
        </section>
      ) : (
        <EmptyState
          icon="🔍"
          title="No matching problems"
          description="Try broadening your search or clearing one of your filters."
          action={
            <Link href="/problems" className="btn btn-primary">
              Clear filters
            </Link>
          }
        />
      )}
    </main>
  )
}
