import Link from "next/link"
import { DifficultyBadge, Explainer, PageHeader, ProgressBar, StatCard } from "@/components/ui"

export const metadata = { title: "Demo" }

const sampleDue = [
  {
    id: 3,
    title: "Longest Substring Without Repeating Characters",
    topic: "Sliding Window",
    difficulty: "Medium",
    strength: { label: "Shaky", cls: "badge-overdue" },
    dueLabel: "Overdue · 2 days ago",
    dueCls: "badge-overdue",
  },
  {
    id: 200,
    title: "Number of Islands",
    topic: "Graphs",
    difficulty: "Medium",
    strength: { label: "Getting there", cls: "badge-due" },
    dueLabel: "Due today",
    dueCls: "badge-due",
  },
]

const sampleUpcoming = [
  { id: 56, title: "Merge Intervals", topic: "Intervals", difficulty: "Medium", when: "Review tomorrow" },
  { id: 20, title: "Valid Parentheses", topic: "Stack", difficulty: "Easy", when: "Review in 6 days" },
  { id: 121, title: "Best Time to Buy and Sell Stock", topic: "Arrays", difficulty: "Easy", when: "Review in 14 days" },
]

export default function DemoPage() {
  return (
    <main className="page space-y-8">
      <div className="flex flex-col gap-3 rounded-[var(--radius)] border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-white">
          <strong className="text-[var(--accent)]">Demo mode:</strong> You&apos;re viewing sample data. Sign up free to
          track your own problems and save your progress.
        </p>
        <Link href="/signup" className="btn btn-primary btn-sm shrink-0">
          Create free account →
        </Link>
      </div>

      <PageHeader
        eyebrow="Interactive preview"
        title="Good evening, Aarav 👋"
        description="You have 2 problems to review. Start there — it only takes about 10 minutes."
        actions={<span className="badge">📚 NeetCode 150</span>}
      />

      <section className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="card card-accent p-6">
          <p className="eyebrow">Step 1 · Review</p>
          <h2 className="mt-2 text-2xl font-bold text-white">Review 2 problems</h2>
          <p className="mt-1 muted">
            1 is overdue. Re-solve each one on LeetCode, then tell AlgoPilot how it felt.
          </p>

          <ul className="mt-5 space-y-2.5">
            {sampleDue.map((item) => (
              <li key={item.id} className="card-inset flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">
                    {item.id}. {item.title}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <DifficultyBadge difficulty={item.difficulty} />
                    <span className="badge">{item.topic}</span>
                    <span className={`badge ${item.strength.cls}`}>{item.strength.label}</span>
                    <span className={`badge ${item.dueCls}`}>{item.dueLabel}</span>
                  </div>
                </div>
                <Link href="/signup" className="btn btn-secondary btn-sm shrink-0">
                  Rate solve →
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/signup" className="btn btn-primary btn-lg">
              Build my own queue →
            </Link>
            <Link href="/" className="btn btn-secondary btn-lg">
              Back to home
            </Link>
          </div>
        </div>

        <div className="card flex flex-col">
          <div className="flex items-center justify-between">
            <h2 className="section-title">Today&apos;s goal</h2>
            <span className="badge badge-info">In progress</span>
          </div>
          <p className="mt-4 text-4xl font-bold text-white">
            1<span className="text-xl font-medium muted"> / 3</span>
          </p>
          <p className="text-sm muted">problems practised today</p>
          <div className="mt-4">
            <ProgressBar value={1} max={3} label="Sample daily goal progress" />
          </div>
          <p className="mt-4 text-sm muted">2 more to hit your daily goal. Reviews count too.</p>
        </div>
      </section>

      <section aria-label="Sample stats" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Due for review" value={2} tone="due" hint="Clear these first" />
        <StatCard label="Day streak" value="7 🔥" hint="Practised today" />
        <StatCard label="Problems solved" value={24} hint="24 / 150 in NeetCode 150" />
        <StatCard label="This week" value={14} hint="of 21 goal · last 7 days" />
      </section>

      <section className="card">
        <h2 className="section-title">Coming up next</h2>
        <p className="mt-1 text-sm muted">Problems you already solved that are scheduled for later.</p>
        <ul className="mt-4 divide-y divide-white/[0.06]">
          {sampleUpcoming.map((item) => (
            <li key={item.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate font-medium text-white">
                  {item.id}. {item.title}
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <DifficultyBadge difficulty={item.difficulty} />
                  <span className="badge">{item.topic}</span>
                </div>
              </div>
              <span className="badge shrink-0">{item.when}</span>
            </li>
          ))}
        </ul>
      </section>

      <Explainer title="How does AlgoPilot decide when a problem comes back?">
        <p>
          After each solve, you tap how it felt: <strong className="text-white">Again</strong>,{" "}
          <strong className="text-white">Hard</strong>, <strong className="text-white">Good</strong>, or{" "}
          <strong className="text-white">Easy</strong>.
        </p>
        <p>
          Problems you struggled with return in a day or two. Problems you nailed wait a week, then two weeks, then
          longer — so you keep patterns fresh without re-solving everything.
        </p>
      </Explainer>
    </main>
  )
}
