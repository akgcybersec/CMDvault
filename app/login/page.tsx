"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { verifyUser, setSession, initializeStorage } from "@/lib/storage"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { BrandMark } from "@/components/app-shell"

export default function LoginPage() {
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const router = useRouter()

  useState(() => {
    initializeStorage()
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    setSubmitting(true)
    const ok = await verifyUser(username, password).catch(() => false)
    setSubmitting(false)
    if (!ok) {
      setError("That username and password don't match.")
      return
    }

    setSession(true)
    router.push("/vault")
  }

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(60%_60%_at_50%_0%,rgb(34_197_94/0.10),transparent)]" />
      <div className="relative w-full max-w-[24rem] rounded-2xl border border-border bg-card/80 p-6 shadow-2xl shadow-black/40 sm:p-8">
        <div className="mb-8 flex items-center gap-3">
          <BrandMark size="lg" />
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              CMDvault
            </h1>
            <p className="text-[13px] text-muted-foreground">Sign in to your commands and notes.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate={false}>
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              type="text"
              autoComplete="username"
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="h-11"
              aria-invalid={!!error}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11"
              aria-invalid={!!error}
              required
            />
          </div>

          <p aria-live="polite" className="min-h-5 text-sm text-destructive">
            {error}
          </p>

          <Button type="submit" className="h-11 w-full text-[15px]" disabled={submitting}>
            {submitting ? "Checking…" : "Open vault"}
          </Button>
        </form>
        <p className="mt-6 border-t border-border pt-4 text-center text-xs text-muted-foreground">
          Open source · MIT license · use responsibly
        </p>
      </div>
    </main>
  )
}
