"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { getSession } from "@/lib/storage"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AppShell } from "@/components/app-shell"

export default function ProfilePage() {
  const router = useRouter()
  const [currentPassword, setCurrentPassword] = useState("")
  const [newUsername, setNewUsername] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  useEffect(() => {
    if (!getSession()) {
      router.push("/login")
    }
  }, [router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccess("")

    if (!currentPassword) {
      setError("Enter your current password to confirm the change.")
      return
    }

    if (!newUsername && !newPassword) {
      setError("Enter a new username, a new password, or both.")
      return
    }

    if (newPassword && newPassword !== confirmPassword) {
      setError("The new passwords don't match.")
      return
    }

    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newUsername, newPassword }),
      })

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string }
        setError(data.error || "Failed to update profile")
        return
      }

      setSuccess("Saved. Use the new details next time you sign in.")
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
    } catch {
      setError("Couldn't save. Check the current password and try again.")
    }
  }

  const field = "h-10"

  return (
    <AppShell title="Profile">
      <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-8 sm:px-8 sm:pt-10">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Account</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Change the username and password you sign in with. The default account is admin / admin, so change it before
            you expose this vault to a network.
          </p>

          <form onSubmit={handleSubmit} className="panel mt-6 divide-y divide-border" noValidate>
            <fieldset className="grid gap-4 p-5 sm:grid-cols-[10rem_1fr] sm:gap-6">
              <legend className="sr-only">Confirm it&apos;s you</legend>
              <div>
                <p className="text-sm font-medium">Confirm it&apos;s you</p>
                <p className="mt-1 text-[13px] text-muted-foreground">Required for any change.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="currentPassword">Current password</Label>
                <Input
                  id="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className={field}
                  required
                />
              </div>
            </fieldset>

            <fieldset className="grid gap-4 p-5 sm:grid-cols-[10rem_1fr] sm:gap-6">
              <legend className="sr-only">New details</legend>
              <div>
                <p className="text-sm font-medium">New details</p>
                <p className="mt-1 text-[13px] text-muted-foreground">Leave a field blank to keep it.</p>
              </div>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="newUsername">Username</Label>
                  <Input
                    id="newUsername"
                    type="text"
                    autoComplete="username"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    className={field}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="newPassword">Password</Label>
                  <Input
                    id="newPassword"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className={field}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirm password</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={field}
                    aria-invalid={!!newPassword && !!confirmPassword && newPassword !== confirmPassword}
                  />
                </div>
              </div>
            </fieldset>

            <div className="flex flex-col-reverse gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div aria-live="polite" className="min-h-5 text-sm">
                {error && <p className="text-destructive">{error}</p>}
                {success && <p className="text-success">{success}</p>}
              </div>
              <Button type="submit" className="h-10 px-5">
                Save changes
              </Button>
            </div>
          </form>
        </div>
      </main>
    </AppShell>
  )
}
