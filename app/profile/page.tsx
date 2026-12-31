import Link from "next/link"
import { redirect } from "next/navigation"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import SignOutButton from "@/components/SignOutButton"
import { PageHeader, StatCard } from "@/components/ui"

export const metadata = { title: "Profile" }

function getDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date)
}

function shiftDateKey(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() - days)
  return date.toISOString().slice(0, 10)
}

function getCurrentStreak(submittedAtList: Date[]) {
  const uniqueDays = new Set(submittedAtList.map(getDateKey))
  if (uniqueDays.size === 0) return { currentStreak: 0, lastActiveDate: null }

  const sortedDays = Array.from(uniqueDays).sort().reverse()
  let currentStreak = 0
  let cursor = sortedDays[0]

  while (uniqueDays.has(cursor)) {
    currentStreak += 1
    cursor = shiftDateKey(cursor, 1)
  }

  return { currentStreak, lastActiveDate: sortedDays[0] }
}

export default async function ProfilePage() {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    redirect("/signin?callbackUrl=/profile")
  }

  const userId = session.user.id

  const [preferences, progress, submissions] = await Promise.all([
    prisma.userPreference.findUnique({ where: { userId } }),
    prisma.userProgress.findMany({ where: { userId }, select: { nextReviewDate: true } }),
    prisma.submission.findMany({
      where: { userId },
      select: { submittedAt: true },
      orderBy: { submittedAt: "desc" },
    }),
  ])

  const now = new Date()
  const dueCount = progress.filter((item) => item.nextReviewDate <= now).length
  const solvedCount = progress.length
  const streak = getCurrentStreak(submissions.map((item) => item.submittedAt))
  const initials = (session.user.name ?? session.user.email ?? "U").slice(0, 2).toUpperCase()

  return (
    <main className="page page-narrow space-y-8">
      <PageHeader
        eyebrow="Account"
        title="Profile & settings"
        description="Manage your study plan, daily goal, and account details."
        actions={<SignOutButton />}
      />

      <section className="card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[var(--accent)] text-lg font-black text-[var(--accent-ink)]">
            {initials}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-xl font-bold text-white">{session.user.name ?? "Your account"}</h2>
            <p className="truncate text-sm muted">{session.user.email ?? "No email set"}</p>
          </div>
        </div>
        <span className="badge badge-accent w-fit">🔥 {streak.currentStreak}-day streak</span>
      </section>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <StatCard label="Problems solved" value={solvedCount} hint="Total tracked" href="/analytics" />
        <StatCard
          label="Due for review"
          value={dueCount}
          tone={dueCount > 0 ? "due" : "default"}
          hint={dueCount > 0 ? "Ready now" : "All caught up"}
          href="/reviews"
        />
        <StatCard label="Last active" value={streak.lastActiveDate ?? "—"} hint="Latest logged solve" />
      </section>

      <section className="card space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="section-title">Study plan</h2>
            <p className="mt-0.5 text-sm muted">These settings shape your Today view and daily session.</p>
          </div>
          <Link href="/onboarding" className="btn btn-secondary btn-sm">
            Edit settings
          </Link>
        </div>

        <dl className="grid gap-3 sm:grid-cols-2">
          {[
            ["Study track", preferences?.targetRoadmap ?? "Not set"],
            ["Daily goal", `${preferences?.dailyGoal ?? 3} problems / day`],
            ["Preferred difficulty", preferences?.preferredDifficulty ?? "Any"],
            ["Interview date", preferences?.targetInterviewDate?.toISOString().slice(0, 10) ?? "Not set"],
            ["Daily reminder", preferences?.studyReminderEnabled ? `On · ${preferences.studyReminderTime ?? "20:00"}` : "Off"],
          ].map(([label, value]) => (
            <div key={label} className="card-inset">
              <dt className="text-xs muted">{label}</dt>
              <dd className="mt-1 font-medium text-white">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  )
}
