"use client"

import { useState, useTransition } from "react"
import { markProblemAsSolved } from "@/app/actions/problems"

interface MarkSolvedButtonProps {
  problemId: string
  isSolved?: boolean
}

export default function MarkSolvedButton({ problemId, isSolved = false }: MarkSolvedButtonProps) {
  const [isPending, startTransition] = useTransition()
  const [solved, setSolved] = useState(isSolved)
  const [error, setError] = useState<string | null>(null)

  const handleMarkSolved = () => {
    setError(null)
    startTransition(async () => {
      try {
        await markProblemAsSolved(problemId, 15, 3)
        setSolved(true)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save solve.")
      }
    })
  }

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleMarkSolved}
        disabled={isPending || solved}
        className={`btn btn-sm ${solved ? "btn-secondary text-emerald-300" : "btn-primary"}`}
      >
        {isPending ? "Saving..." : solved ? "Solved ✓" : "I solved it"}
      </button>
      {error ? <span className="text-xs text-rose-300">{error}</span> : null}
    </div>
  )
}
