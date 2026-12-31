import Link from "next/link"

const REPO_URL = "https://github.com/Pointdexter37/Algo"

const sampleReviews = [
  { title: "Longest Substring Without Repeating Characters", topic: "Sliding Window", difficulty: "Medium", status: "Overdue", cls: "badge-overdue", lastSolved: "Solved 9 days ago" },
  { title: "Number of Islands", topic: "Graphs", difficulty: "Medium", status: "Due today", cls: "badge-due", lastSolved: "Solved 4 days ago" },
  { title: "Valid Parentheses", topic: "Stack", difficulty: "Easy", status: "Due today", cls: "badge-due", lastSolved: "Solved 2 days ago" },
]

const steps = [
  { title: "Pick a track", detail: "Start with Blind 75, NeetCode 150 or Striver A to Z — no more deciding what to solve next." },
  { title: "Solve & rate how it felt", detail: "After each problem, tap Again, Hard, Good or Easy. That one honest tap is all we need." },
  { title: "We bring it back at the right time", detail: "Shaky problems return in a day or two, easy ones after weeks — right before you'd forget them." },
]

const comparison = [
  { label: "Tells you what to solve next", algo: true, grind: false, sheet: true },
  { label: "Reminds you to revisit old problems", algo: true, grind: false, sheet: false },
  { label: "Adapts to what you found hard", algo: true, grind: false, sheet: false },
  { label: "Shows your weak topics", algo: true, grind: false, sheet: false },
]

const faqs = [
  { q: "Is it free?", a: "Yes. AlgoPilot is completely free and open source. There is no paid plan." },
  { q: "Do I need a LeetCode account?", a: "No. Problems link out to LeetCode so you can solve them there, but you log your attempts in AlgoPilot. Any account (or none) works." },
  { q: "What is spaced repetition?", a: "A proven study method: you review something just as you are about to forget it. Each successful review pushes the next one further out, so memories last with far less effort than re-solving everything." },
]

export default function Home() {
  return (
    <main className="page space-y-24 sm:space-y-32">
      {/* Hero */}
      <section className="grid items-center gap-12 pt-6 lg:grid-cols-[1.1fr_0.9fr] lg:pt-14">
        <div className="animate-fade-up">
          <p className="eyebrow">For Indian placement &amp; internship prep</p>
          <h1 className="mt-4 text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
            You solved it once.
            <span className="block text-[var(--accent)]">Will you remember it in the interview?</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-[var(--text-2)]">
            AlgoPilot schedules reviews of the DSA problems you&apos;ve already solved — right before you&apos;d
            forget them. Spend 10 minutes a day and walk into your interview with patterns you actually recall.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/signup" className="btn btn-primary btn-lg">
              Get started free <span aria-hidden="true">→</span>
            </Link>
            <Link href="/demo" className="btn btn-secondary btn-lg">
              Try the demo
            </Link>
          </div>
          <p className="mt-4 text-sm muted">Free &amp; open source · No credit card · Takes 30 seconds</p>
        </div>

        <SampleTodayCard />
      </section>

      {/* How it works */}
      <section aria-labelledby="how-title">
        <p className="eyebrow">How it works</p>
        <h2 id="how-title" className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Three steps. No setup headache.
        </h2>
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className="card">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--accent-soft)] text-sm font-bold text-[var(--accent)]">
                {index + 1}
              </span>
              <h3 className="mt-4 text-lg font-semibold text-white">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 muted">{step.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Comparison */}
      <section aria-labelledby="compare-title">
        <p className="eyebrow">Why not just grind?</p>
        <h2 id="compare-title" className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Solving more isn&apos;t the same as remembering more.
        </h2>
        <div className="card mt-10 overflow-x-auto p-0">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--line)]">
                <th scope="col" className="px-5 py-4 font-medium muted"><span className="sr-only">Feature</span></th>
                <th scope="col" className="px-4 py-4 text-center font-semibold text-[var(--accent)]">AlgoPilot</th>
                <th scope="col" className="px-4 py-4 text-center font-medium text-[var(--text-2)]">Random LeetCode grinding</th>
                <th scope="col" className="px-4 py-4 text-center font-medium text-[var(--text-2)]">Static sheets</th>
              </tr>
            </thead>
            <tbody>
              {comparison.map((row) => (
                <tr key={row.label} className="border-b border-[var(--line)] last:border-0">
                  <th scope="row" className="px-5 py-4 font-medium text-white">{row.label}</th>
                  <td className="px-4 py-4 text-center"><Check yes={row.algo} /></td>
                  <td className="px-4 py-4 text-center"><Check yes={row.grind} /></td>
                  <td className="px-4 py-4 text-center"><Check yes={row.sheet} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-title" className="mx-auto max-w-3xl">
        <h2 id="faq-title" className="text-center text-3xl font-bold tracking-tight text-white">
          Questions
        </h2>
        <div className="mt-8 space-y-3">
          {faqs.map((faq) => (
            <details key={faq.q} className="disclosure card">
              <summary className="flex items-center justify-between gap-3 font-semibold text-white">
                {faq.q}
                <svg aria-hidden="true" viewBox="0 0 24 24" className="disclosure-chevron h-4 w-4 shrink-0 fill-none stroke-current stroke-2 transition-transform">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </summary>
              <p className="mt-3 text-sm leading-6 muted">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Open source note + final CTA */}
      <section className="card card-accent mx-auto max-w-3xl px-6 py-12 text-center sm:px-10">
        <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Stop re-learning problems you already solved.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-[var(--text-2)]">
          Pick a track, solve a problem, and let AlgoPilot remind you when it&apos;s time to review.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/signup" className="btn btn-primary btn-lg">
            Get started free <span aria-hidden="true">→</span>
          </Link>
          <Link href="/demo" className="btn btn-ghost btn-lg">
            Try the demo
          </Link>
        </div>
        <p className="mt-8 text-sm muted">
          Built by a student, for students. Free and{" "}
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="font-medium text-[var(--text-2)] underline underline-offset-4 hover:text-white">
            open source on GitHub
          </a>
          .
        </p>
      </section>
    </main>
  )
}

function SampleTodayCard() {
  return (
    <div className="card animate-fade-up delay-2 p-5 shadow-2xl shadow-black/40 sm:p-6" aria-label="Sample of the Today's reviews screen">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm muted">Today&apos;s reviews</p>
          <p className="mt-1 text-xl font-bold text-white">3 problems · about 10 min</p>
        </div>
        <span className="badge badge-accent">🔥 7-day streak</span>
      </div>

      <ul className="mt-5 space-y-3">
        {sampleReviews.map((review) => (
          <li key={review.title} className="card-inset flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-medium text-white">{review.title}</p>
              <p className="mt-0.5 text-xs muted">
                {review.topic} · {review.difficulty} · {review.lastSolved}
              </p>
            </div>
            <span className={`badge shrink-0 ${review.cls}`}>{review.status}</span>
          </li>
        ))}
      </ul>

      <div className="mt-5">
        <p className="text-xs muted">How did &quot;Number of Islands&quot; feel this time?</p>
        <div className="mt-2 grid grid-cols-4 gap-2" aria-hidden="true">
          {["Again", "Hard", "Good", "Easy"].map((label) => (
            <span
              key={label}
              className={`rounded-lg border px-2 py-2 text-center text-xs font-semibold ${
                label === "Good"
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--line-strong)] text-[var(--text-2)]"
              }`}
            >
              {label}
            </span>
          ))}
        </div>
        <p className="mt-3 text-xs muted">Good → next review in 6 days</p>
      </div>
      <p className="mt-5 border-t border-[var(--line)] pt-3 text-center text-xs muted">Sample data</p>
    </div>
  )
}

function Check({ yes }: { yes: boolean }) {
  return yes ? (
    <span className="font-bold text-emerald-300">
      ✓<span className="sr-only">Yes</span>
    </span>
  ) : (
    <span className="text-[var(--muted)]">
      —<span className="sr-only">No</span>
    </span>
  )
}
