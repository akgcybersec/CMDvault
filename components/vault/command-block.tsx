"use client"

import type { ReactNode } from "react"
import { SquareTerminal } from "lucide-react"
import { highlightShell, toolName } from "@/components/vault/shell-code"

type RenderPlaceholder = (name: string, key: string) => ReactNode

/** Vault-style terminal block with optional title bar. */
export function CommandBlock({
  command,
  renderPlaceholder,
  headerRight,
  className = "",
}: {
  command: string
  renderPlaceholder: RenderPlaceholder
  headerRight?: ReactNode
  className?: string
}) {
  const tool = toolName(command)
  const lines = command.split("\n")

  return (
    <div className={`code-panel ${className}`}>
      <div className="code-panel-bar">
        <span className="flex min-w-0 items-center gap-2 font-mono text-xs text-muted-foreground">
          <SquareTerminal className="h-3.5 w-3.5 shrink-0 text-primary/80" aria-hidden="true" />
          <span className="truncate">{tool ?? "shell"}</span>
        </span>
        {headerRight}
      </div>
      <div className="code-panel-body space-y-3">
        {lines.map((line, i) => (
          <div key={i} className="flex items-start gap-3">
            <span aria-hidden="true" className="select-none text-primary/55">
              {lines.length > 1 ? String(i + 1).padStart(2, "0") : "$"}
            </span>
            <code className="shell-code min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere]">
              {line.trim() ? highlightShell(line, renderPlaceholder) : "\u00a0"}
            </code>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Editor / list preview — first line only, placeholders shown as tokens. */
export function CommandPreview({ command, maxLines = 3 }: { command: string; maxLines?: number }) {
  const lines = command.split("\n").filter((l) => l.trim())
  const shown = lines.slice(0, maxLines)
  const more = lines.length - shown.length

  const ph: RenderPlaceholder = (name, key) => (
    <span key={key} className="rounded-[4px] border border-dashed border-warning/40 bg-warning/10 px-1 text-[0.92em] text-amber-200/90">
      {`{{${name}}}`}
    </span>
  )

  return (
    <div className="code-panel code-panel-compact">
      <div className="code-panel-body space-y-2 py-3">
        {shown.map((line, i) => (
          <div key={i} className="flex items-start gap-2">
            <span aria-hidden className="select-none font-mono text-[11px] text-primary/45">
              {lines.length > 1 ? String(i + 1).padStart(2, "0") : "$"}
            </span>
            <code className="shell-code min-w-0 flex-1 whitespace-pre-wrap text-[13px] leading-relaxed [overflow-wrap:anywhere]">
              {highlightShell(line, ph)}
            </code>
          </div>
        ))}
        {more > 0 && <p className="pl-6 font-mono text-[11px] text-muted-foreground">+{more} more line{more === 1 ? "" : "s"}</p>}
      </div>
    </div>
  )
}