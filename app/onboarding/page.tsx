import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { saveUserPreferences } from "@/app/actions/preferences"
import { redirect } from "next/navigation"
import { CURATED_TRACKS } from "@/lib/studyTracks"
import { PageHeader } from "@/components/ui"

const DIFFICULTIES = [
  { value: "Easy", hint: "New to DSA" },
  { value: "Medium", hint: "Most interviews" },
  { value: "Hard", hint: "Aiming high" },
]

export default async function OnboardingPage() {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    redirect("/api/auth/signin?callbackUrl=/onboarding")
  }

  const preferences = await prisma.userPreference.findUnique({
    where: { userId: session.user.id },
  })

  const defaultTrack =
    CURATED_TRACKS.find((track) => track.title === preferences?.targetRoadmap)?.title ??
    CURATED_TRACKS[0].title
  const defaultDifficulty = preferences?.preferredDifficulty ?? "Medium"

  return (
    <main className="page page-narrow space-y-8">
      <PageHeader
        eyebrow={preferences ? "Your settings" : "Quick setup · under a minute"}
        title={preferences ? "Update your study plan" : "Let's set up your study plan"}
        description="We've picked sensible defaults — change anything you like. You can edit these later from your profile."
      />

      <form action={saveUserPreferences} className="space-y-6">
        {/* Track */}
        <fieldset className="card space-y-4">
          <legend className="sr-only">Study track</legend>
          <div>
            <h2 className="section-title">1. Pick a study track</h2>
            <p className="mt-1 text-sm muted">A curated list of problems we&apos;ll guide you through, in order.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {CURATED_TRACKS.map((track) => (
              <label
                key={track.slug}
                className="card-inset flex cursor-pointer items-start gap-3 transition-colors hover:border-[var(--line-strong)] has-[:checked]:border-[var(--accent)] has-[:checked]:bg-[var(--accent-soft)]"
              >
                <input
                  type="radio"
                  name="targetRoadmap"
                  value={track.title}
                  defaultChecked={track.title === defaultTrack}
                  required
                  className="mt-1 h-4 w-4 accent-[var(--accent)]"
                />
                <span>
                  <span className="block font-semibold text-white">
                    {track.title}
                    {track.title === CURATED_TRACKS[0].title ? (
                      <span className="badge badge-accent ml-2 align-middle">Recommended</span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block text-sm muted">{track.description}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {/* Daily goal + difficulty */}
        <div className="card space-y-6">
          <div className="space-y-2">
            <label htmlFor="dailyGoal" className="section-title block">
              2. Daily goal
            </label>
            <p className="text-sm muted">How many problems (new + reviews) you want to aim for each day. 3 is a great start.</p>
            <input
              id="dailyGoal"
              name="dailyGoal"
              type="number"
              min={1}
              max={20}
              required
              defaultValue={preferences?.dailyGoal ?? 3}
              className="input max-w-[8rem]"
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="section-title">3. Preferred difficulty</legend>
            <p className="text-sm muted">We&apos;ll suggest new problems around this level first.</p>
            <div className="grid grid-cols-3 gap-2">
              {DIFFICULTIES.map((difficulty) => (
                <label
                  key={difficulty.value}
                  className="card-inset cursor-pointer text-center transition-colors hover:border-[var(--line-strong)] has-[:checked]:border-[var(--accent)] has-[:checked]:bg-[var(--accent-soft)]"
                >
                  <input
                    type="radio"
                    name="preferredDifficulty"
                    value={difficulty.value}
                    defaultChecked={difficulty.value === defaultDifficulty}
                    className="sr-only"
                  />
                  <span className="block font-semibold text-white">{difficulty.value}</span>
                  <span className="block text-xs muted">{difficulty.hint}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        {/* Optional */}
        <div className="card space-y-6">
          <div>
            <h2 className="section-title">
              4. Optional extras <span className="text-sm font-normal muted">— skip if you&apos;re not sure</span>
            </h2>
          </div>

          <div className="space-y-2">
            <label htmlFor="targetInterviewDate" className="label">
              Interview or placement date
            </label>
            <p className="hint">We&apos;ll show a countdown so you know how much time is left.</p>
            <input
              id="targetInterviewDate"
              name="targetInterviewDate"
              type="date"
              defaultValue={
                preferences?.targetInterviewDate
                  ? preferences.targetInterviewDate.toISOString().slice(0, 10)
                  : ""
              }
              className="input max-w-[14rem]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                name="studyReminderEnabled"
                defaultChecked={preferences?.studyReminderEnabled ?? false}
                className="mt-1 h-4 w-4 accent-[var(--accent)]"
              />
              <span>
                <span className="block text-sm font-medium text-white">Daily study reminder</span>
                <span className="block text-sm muted">A gentle nudge at the time you choose, so you don&apos;t break your streak.</span>
              </span>
            </label>
            <div className="space-y-1.5">
              <label htmlFor="studyReminderTime" className="label">
                Reminder time
              </label>
              <input
                id="studyReminderTime"
                name="studyReminderTime"
                type="time"
                defaultValue={preferences?.studyReminderTime ?? "20:00"}
                className="input w-[9rem]"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm muted">Next: we&apos;ll show you the first problems from your track.</p>
          <button type="submit" className="btn btn-primary btn-lg">
            Start practising <span aria-hidden="true">→</span>
          </button>
        </div>
      </form>
    </main>
  )
}
