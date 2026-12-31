"use client"

import Link from "next/link"
import { useActionState } from "react"
import { registerUser, type RegistrationState } from "@/app/actions/auth"

const initialState: RegistrationState = {}

export default function SignupForm() {
  const [state, formAction, isPending] = useActionState(registerUser, initialState)

  return (
    <form action={formAction} className="card space-y-5 p-6 sm:p-8">
      <div className="space-y-1.5">
        <label htmlFor="name" className="label">Name</label>
        <input id="name" name="name" type="text" autoComplete="name" required placeholder="Your name" className="input" />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="email" className="label">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" className="input" />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="password" className="label">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          aria-describedby="password-hint"
          className="input"
        />
        <p id="password-hint" className="hint">At least 8 characters.</p>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="confirmPassword" className="label">Confirm password</label>
        <input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required placeholder="Type it again" className="input" />
      </div>
      {state.error ? (
        <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
          {state.error}
        </p>
      ) : null}
      <button type="submit" disabled={isPending} className="btn btn-primary btn-lg w-full">
        {isPending ? "Creating account..." : "Create account"}
      </button>
      <p className="text-center text-sm muted">
        Already have an account?{" "}
        <Link href="/signin" className="font-semibold text-[var(--accent)] hover:underline">Sign in</Link>
      </p>
    </form>
  )
}
