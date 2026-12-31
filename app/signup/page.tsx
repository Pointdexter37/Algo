import Link from "next/link"
import SignupForm from "@/components/SignupForm"

export default function SignupPage() {
  return (
    <main className="page flex min-h-[calc(100vh-4rem)] items-center justify-center">
      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-6 text-center">
          <p className="eyebrow">AlgoPilot</p>
          <h1 className="page-title mt-2">Create your free account</h1>
          <p className="mt-2 text-sm muted">
            Save your solved problems and get reminded to review them before you forget.
          </p>
        </div>

        <SignupForm />

        <p className="mt-6 text-center text-sm muted">
          Just looking?{" "}
          <Link href="/demo" className="font-medium text-[var(--text-2)] underline underline-offset-4 hover:text-white">
            Try the demo
          </Link>
        </p>
      </div>
    </main>
  )
}
