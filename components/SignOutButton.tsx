"use client"

import { signOut } from "next-auth/react"

export default function SignOutButton() {
  return (
    <button type="button" onClick={() => signOut({ callbackUrl: "/" })} className="btn btn-secondary btn-sm">
      Sign out
    </button>
  )
}
