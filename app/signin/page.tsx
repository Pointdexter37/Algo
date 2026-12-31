"use client"

import Link from "next/link"
import { signIn } from "next-auth/react"
import { FormEvent, Suspense, useState } from "react"
import { useSearchParams } from "next/navigation"

export default function SigninPage() {
  return (
    <Suspense fallback={null}>
      <SigninForm />
    </Suspense>
  )
}

function SigninForm() {
  const searchParams = useSearchParams()
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard"
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [errorMessage, setErrorMessage] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage("")
    setIsSubmitting(true)

    const result = await signIn("credentials", {
      email,
      password,
      callbackUrl,
      redirect: false,
    })

    if (!result || result.error) {
      setErrorMessage("That email or password is not correct.")
      setIsSubmitting(false)
      return
    }

    window.location.assign(result.url ?? callbackUrl)
  }

  return (
    <main className="page flex min-h-[calc(100vh-4rem)] items-center justify-center">
      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-6 text-center">
          <p className="eyebrow">AlgoPilot</p>
          <h1 className="page-title mt-2">Welcome back</h1>
          <p className="mt-2 text-sm muted">Sign in to see today&apos;s reviews and keep your streak going.</p>
        </div>

        <form onSubmit={handleSubmit} className="card space-y-5 p-6 sm:p-8">
          <div className="space-y-1.5">
            <label htmlFor="signin-email" className="label">
              Email
            </label>
            <input
              id="signin-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="input"
              aria-invalid={errorMessage ? true : undefined}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="signin-password" className="label">
              Password
            </label>
            <input
              id="signin-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="input"
              aria-invalid={errorMessage ? true : undefined}
            />
          </div>
          {errorMessage ? (
            <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
              {errorMessage}
            </p>
          ) : null}
          <button type="submit" disabled={isSubmitting} className="btn btn-primary btn-lg w-full">
            {isSubmitting ? "Signing in..." : "Sign in"}
          </button>
          <p className="text-center text-sm muted">
            New to AlgoPilot?{" "}
            <Link href="/signup" className="font-semibold text-[var(--accent)] hover:underline">
              Create a free account
            </Link>
          </p>
        </form>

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
