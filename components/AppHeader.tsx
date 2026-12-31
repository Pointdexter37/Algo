"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import type { Session } from "next-auth"
import { signOut } from "next-auth/react"

const SOURCE_URL = "https://github.com/Pointdexter37/Algo"

const NAV_ITEMS = [
  { href: "/dashboard", label: "Today", description: "Your plan for today" },
  { href: "/problems", label: "Problems", description: "Browse & solve" },
  { href: "/reviews", label: "Reviews", description: "Problems to revisit" },
  { href: "/analytics", label: "Progress", description: "Stats & weak topics" },
  { href: "/roadmap", label: "Roadmap", description: "Your study track" },
]

function getInitials(name?: string | null, email?: string | null) {
  const source = (name ?? email ?? "U").trim()
  const parts = source.split(/\s+/)
  const first = parts[0]?.[0] ?? "U"
  const second = parts.length > 1 ? parts[parts.length - 1]?.[0] : source[1] ?? ""
  return `${first}${second}`.toUpperCase()
}

export default function AppHeader({ session, dueCount = 0 }: { session: Session | null; dueCount?: number }) {
  const user = session?.user
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  // Close any open menu on navigation.
  const [lastPath, setLastPath] = useState(pathname)
  if (lastPath !== pathname) {
    setLastPath(pathname)
    setMobileOpen(false)
    setMenuOpen(false)
  }

  useEffect(() => {
    if (!menuOpen) return
    const onClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false)
    }
    document.addEventListener("mousedown", onClick)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onClick)
      document.removeEventListener("keydown", onKey)
    }
  }, [menuOpen])

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`)

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-[#0b0c0f]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link href={user ? "/dashboard" : "/"} className="flex shrink-0 items-center gap-2.5" aria-label="AlgoPilot home">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--accent)] font-mono text-[11px] font-black text-[var(--accent-ink)]">
            AP
          </span>
          <span className="text-[15px] font-semibold text-white">AlgoPilot</span>
        </Link>

        {user ? (
          <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Main">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={`relative flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive(item.href) ? "bg-white/[0.08] text-white" : "text-[var(--muted)] hover:bg-white/[0.05] hover:text-white"
                }`}
              >
                {item.label}
                {item.href === "/reviews" && dueCount > 0 ? (
                  <span
                    className="grid min-w-5 place-items-center rounded-full bg-amber-400 px-1.5 text-[11px] font-bold leading-5 text-black"
                    aria-label={`${dueCount} due`}
                  >
                    {dueCount > 99 ? "99+" : dueCount}
                  </span>
                ) : null}
              </Link>
            ))}
          </nav>
        ) : null}

        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <div className="relative hidden md:block" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-full border border-white/10 py-1 pl-1 pr-3 text-sm text-[var(--text-2)] transition-colors hover:bg-white/[0.06]"
              >
                <span className="grid h-7 w-7 place-items-center rounded-full bg-[var(--accent)] text-[11px] font-bold text-[var(--accent-ink)]">
                  {getInitials(user.name, user.email)}
                </span>
                <span className="max-w-[9rem] truncate">{user.name ?? "Account"}</span>
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              {menuOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-white/10 bg-[var(--surface)] p-1.5 shadow-2xl shadow-black/50"
                >
                  <div className="px-3 py-2">
                    <p className="truncate text-sm font-medium text-white">{user.name ?? "Signed in"}</p>
                    <p className="truncate text-xs muted">{user.email}</p>
                  </div>
                  <div className="divider my-1" />
                  <MenuLink href="/profile">Profile & settings</MenuLink>
                  <MenuLink href="/onboarding">Change study goals</MenuLink>
                  <a role="menuitem" href={SOURCE_URL} target="_blank" rel="noreferrer" className="block rounded-lg px-3 py-2 text-sm text-[var(--text-2)] hover:bg-white/[0.06] hover:text-white">
                    Source code ↗
                  </a>
                  <div className="divider my-1" />
                  <button
                    role="menuitem"
                    type="button"
                    onClick={() => signOut({ callbackUrl: "/" })}
                    className="block w-full rounded-lg px-3 py-2 text-left text-sm text-rose-300 hover:bg-rose-500/10"
                  >
                    Sign out
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <Link href="/demo" className="btn btn-ghost btn-sm hidden sm:inline-flex">
                Try demo
              </Link>
              <Link href="/signin" className="btn btn-ghost btn-sm">
                Sign in
              </Link>
              <Link href="/signup" className="btn btn-primary btn-sm">
                Get started
              </Link>
            </>
          )}

          {user ? (
            <button
              type="button"
              onClick={() => setMobileOpen((open) => !open)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              className="relative grid h-10 w-10 place-items-center rounded-lg border border-white/10 text-white md:hidden"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2">
                {mobileOpen ? <path d="m6 6 12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
              {!mobileOpen && dueCount > 0 ? (
                <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-[#0b0c0f] bg-amber-400" />
              ) : null}
            </button>
          ) : null}
        </div>
      </div>

      {user && mobileOpen ? (
        <nav id="mobile-nav" className="border-t border-white/[0.07] px-4 pb-4 pt-2 md:hidden" aria-label="Main">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={`flex items-center justify-between rounded-lg px-3 py-3 ${
                isActive(item.href) ? "bg-white/[0.08] text-white" : "text-[var(--text-2)]"
              }`}
            >
              <span>
                <span className="block text-[15px] font-medium">{item.label}</span>
                <span className="block text-xs muted">{item.description}</span>
              </span>
              {item.href === "/reviews" && dueCount > 0 ? <span className="badge badge-due">{dueCount} due</span> : null}
            </Link>
          ))}
          <div className="divider my-2" />
          <Link href="/profile" className="block rounded-lg px-3 py-2.5 text-sm text-[var(--text-2)]">
            Profile & settings
          </Link>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/" })}
            className="block w-full rounded-lg px-3 py-2.5 text-left text-sm text-rose-300"
          >
            Sign out
          </button>
        </nav>
      ) : null}
    </header>
  )
}

function MenuLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link role="menuitem" href={href} className="block rounded-lg px-3 py-2 text-sm text-[var(--text-2)] hover:bg-white/[0.06] hover:text-white">
      {children}
    </Link>
  )
}
