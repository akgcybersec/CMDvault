"use client"

import type React from "react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import {
  getSession,
  getCommands,
  getTags,
  getPlaceholderSets,
  getPlaceholderValues,
  getNotes,
  getCommandSteps,
  type Command,
  type Tag,
  type PlaceholderSet,
  type Note,
  type CommandStep,
} from "@/lib/storage"
import {
  Check,
  ChevronLeft,
  Copy,
  FileText,
  Layers,
  Pencil,
  Plus,
  Search,
  SquareTerminal,
  X,
  Inbox,
  Circle,
  CircleDot,
  Radar,
  ScanSearch,
  Bug,
  TrendingUp,
  Network,
  Anchor,
  Wrench,
  type LucideIcon,
} from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { AppShell } from "@/components/app-shell"
import { TagChip } from "@/components/tag-chip"
import { NoteMarkdown } from "@/components/vault/note-markdown"
import { highlightShell, toolName } from "@/components/vault/shell-code"
import { CommandBlock } from "@/components/vault/command-block"
import {
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { tagColor } from "@/lib/tag-color"
import { classifyPhase, PHASES, phaseMeta, phaseRank, type PhaseKey } from "@/lib/phases"

const PHASE_ICON: Record<PhaseKey, LucideIcon> = {
  recon: Radar,
  enumeration: ScanSearch,
  exploitation: Bug,
  privesc: TrendingUp,
  lateral: Network,
  persistence: Anchor,
  utility: Wrench,
}

type ViewFilter = "all" | "commands" | "notes"
type Item = { kind: "command"; data: Command } | { kind: "note"; data: Note }

const itemKey = (item: Item) => `${item.kind}:${item.data.id}`
const pad2 = (n: number) => String(n).padStart(2, "0")

export default function VaultPage() {
  const router = useRouter()
  const { toast } = useToast()
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(true)
  const [commands, setCommands] = useState<Command[]>([])
  const [tags, setTags] = useState<Tag[]>([])
  const [placeholderSets, setPlaceholderSets] = useState<PlaceholderSet[]>([])
  const [notes, setNotes] = useState<Note[]>([])
  const [selectedPlaceholderSet, setSelectedPlaceholderSet] = useState<string>("none")
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [selectedPhases, setSelectedPhases] = useState<PhaseKey[]>([])
  const [viewFilter, setViewFilter] = useState<ViewFilter>("all")
  const [placeholders, setPlaceholders] = useState<Record<string, string>>({})
  // Values typed into the command card. Session-only: they never touch saved placeholder sets.
  const [overrides, setOverrides] = useState<Record<string, string>>({})
  const values = useMemo(() => ({ ...placeholders, ...overrides }), [placeholders, overrides])
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [commandSteps, setCommandSteps] = useState<Record<string, CommandStep[]>>({})
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  // On narrow screens the detail opens over the list; on wide screens it sits beside it.
  const [detailOpen, setDetailOpen] = useState(false)
  const [lightboxImage, setLightboxImage] = useState<{
    src: string
    alt: string
    naturalWidth?: number
    naturalHeight?: number
  } | null>(null)

  useEffect(() => {
    if (!getSession()) {
      router.push("/login")
      return
    }
    try {
      const saved = sessionStorage.getItem("vaultPlaceholderSet")
      if (saved) setSelectedPlaceholderSet(saved)
    } catch {
      // ignore
    }
    void loadData()
  }, [router])

  useEffect(() => {
    try {
      sessionStorage.setItem("vaultPlaceholderSet", selectedPlaceholderSet)
    } catch {
      // ignore
    }
    setOverrides({})
    if (selectedPlaceholderSet && selectedPlaceholderSet !== "none") {
      void loadPlaceholderValues(selectedPlaceholderSet)
    } else {
      setPlaceholders({})
    }
  }, [selectedPlaceholderSet])

  const loadData = async () => {
    try {
      const [cmds, tgs, sets, nts] = await Promise.all([getCommands(), getTags(), getPlaceholderSets(), getNotes()])
      setCommands(cmds)
      setTags(tgs)
      setPlaceholderSets(sets)
      setNotes(nts)
      if (!sets.some((s) => s.id === sessionStorage.getItem("vaultPlaceholderSet"))) setSelectedPlaceholderSet("none")

      const stepsData: Record<string, CommandStep[]> = {}
      for (const cmd of cmds.filter((c) => c.is_multi_step)) {
        try {
          stepsData[cmd.id] = await getCommandSteps(cmd.id)
        } catch (error) {
          console.error(`Failed to load steps for command ${cmd.id}:`, error)
          stepsData[cmd.id] = []
        }
      }
      setCommandSteps(stepsData)
    } finally {
      setLoading(false)
    }
  }

  const loadPlaceholderValues = async (setId: string) => {
    const values = await getPlaceholderValues(setId)
    const next: Record<string, string> = {}
    for (const v of values) next[v.placeholder_name] = v.default_value
    setPlaceholders(next)
  }

  // Phase per command, computed once. Pure, so memoize on the command list.
  const phaseMap = useMemo(() => {
    const m = new Map<string, PhaseKey>()
    for (const c of commands) m.set(c.id, classifyPhase(c))
    return m
  }, [commands])
  const phaseOf = (cmd: Command): PhaseKey => phaseMap.get(cmd.id) ?? classifyPhase(cmd)

  // ----- filtering -----
  const q = searchQuery.trim().toLowerCase()
  const matchesTags = (itemTags?: Tag[]) =>
    selectedTags.length === 0 || (!!itemTags && selectedTags.every((id) => itemTags.some((t) => t.id === id)))

  // Commands matching search + tags, before the phase filter (used for phase counts).
  const baseCommands = commands.filter(
    (cmd) =>
      (!q || cmd.name.toLowerCase().includes(q) || cmd.description.toLowerCase().includes(q) || cmd.command.toLowerCase().includes(q)) &&
      matchesTags(cmd.tags),
  )
  const filteredCommands =
    selectedPhases.length === 0 ? baseCommands : baseCommands.filter((cmd) => selectedPhases.includes(phaseOf(cmd)))
  const filteredNotes = notes.filter(
    (note) => (!q || note.title.toLowerCase().includes(q) || note.content.toLowerCase().includes(q)) && matchesTags(note.tags),
  )

  // Commands ordered by kill-chain phase, then name — the grouped list reads top to bottom.
  const sortedCommands = useMemo(
    () => [...filteredCommands].sort((a, b) => phaseRank(phaseOf(a)) - phaseRank(phaseOf(b)) || a.name.localeCompare(b.name)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [commands, q, selectedTags, selectedPhases, phaseMap],
  )

  const visibleItems: Item[] = useMemo(
    () => [
      ...(viewFilter !== "notes" ? sortedCommands.map((data) => ({ kind: "command" as const, data })) : []),
      ...(viewFilter !== "commands" ? filteredNotes.map((data) => ({ kind: "note" as const, data })) : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewFilter, sortedCommands, notes, q, selectedTags],
  )

  const phaseCount = (key: PhaseKey) => baseCommands.reduce((n, c) => (phaseOf(c) === key ? n + 1 : n), 0)

  const selected = visibleItems.find((i) => itemKey(i) === selectedKey) ?? null

  // Keep a selection on wide screens so the detail pane is never blank when there are results.
  useEffect(() => {
    if (loading) return
    if (!selected && visibleItems.length > 0 && window.matchMedia("(min-width: 1024px)").matches) {
      setSelectedKey(itemKey(visibleItems[0]))
    }
  }, [loading, selected, visibleItems])

  const tagCount = (tagId: string) =>
    commands.filter((c) => c.tags?.some((t) => t.id === tagId)).length + notes.filter((n) => n.tags?.some((t) => t.id === tagId)).length

  // ----- copy -----
  const copyText = async (text: string): Promise<boolean> => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
        return true
      }
      const textArea = document.createElement("textarea")
      textArea.value = text
      textArea.style.position = "fixed"
      textArea.style.left = "-999999px"
      document.body.appendChild(textArea)
      textArea.select()
      const ok = document.execCommand("copy")
      document.body.removeChild(textArea)
      return ok
    } catch (err) {
      console.error("Copy failed:", err)
      return false
    }
  }

  const copyAndConfirm = async (text: string, id?: string) => {
    const ok = await copyText(text)
    if (ok) {
      if (id) {
        setCopiedId(id)
        setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1500)
      }
      const oneLine = text.replace(/\s*\n\s*/g, " ⏎ ")
      toast({ title: "Copied to clipboard", description: oneLine.length > 90 ? `${oneLine.slice(0, 87)}…` : oneLine })
    } else {
      toast({ title: "Couldn't copy", description: "The browser blocked clipboard access for this site.", variant: "destructive" })
    }
  }

  const replacePlaceholders = useCallback(
    (command: string) => {
      // Unset placeholders stay as {{name}} so a half-filled command is obvious when pasted.
      return command.replace(/\{\{(\w+)\}\}/g, (whole, name: string) => (values[name] ? values[name] : whole))
    },
    [values],
  )

  const extractPlaceholders = (command: string): string[] =>
    Array.from(new Set(Array.from(command.matchAll(/\{\{(\w+)\}\}/g), (m) => m[1])))

  const renderPlaceholder = (name: string, key: string) =>
    values[name] ? (
      <span key={`${selectedPlaceholderSet}-${key}`} title={`{{${name}}}`} className="cut cut-flash">
        {values[name]}
      </span>
    ) : (
      <span key={key} title="Not set: fill it in below" className="cut-empty">
        {`{{${name}}}`}
      </span>
    )

  const renderTemplate = (text: string) => highlightShell(text, renderPlaceholder)

  // ----- selection & keyboard -----
  const select = (item: Item) => {
    setSelectedKey(itemKey(item))
    setDetailOpen(true)
  }

  const moveSelection = (delta: number) => {
    if (visibleItems.length === 0) return
    const idx = selected ? visibleItems.indexOf(selected) : -1
    const next = visibleItems[Math.max(0, Math.min(visibleItems.length - 1, idx + delta))]
    setSelectedKey(itemKey(next))
    requestAnimationFrame(() => {
      listRef.current?.querySelector<HTMLElement>(`[data-key="${itemKey(next)}"]`)?.scrollIntoView({ block: "nearest" })
    })
  }

  const copySelected = () => {
    if (selected?.kind === "command") void copyAndConfirm(replacePlaceholders(selected.data.command), selected.data.id)
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (lightboxImage) return setLightboxImage(null)
        if (detailOpen && !window.matchMedia("(min-width: 1024px)").matches) return setDetailOpen(false)
      }
      const target = e.target as HTMLElement | null
      const inField = !!target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      const inSearch = target === searchRef.current
      if (e.key === "/" && !inField && !e.metaKey && !e.ctrlKey) {
        e.preventDefault()
        searchRef.current?.focus()
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        searchRef.current?.focus()
        searchRef.current?.select()
        return
      }
      if (inField && !inSearch) return
      if (e.key === "ArrowDown" || (!inField && e.key === "j")) {
        e.preventDefault()
        moveSelection(1)
      } else if (e.key === "ArrowUp" || (!inField && e.key === "k")) {
        e.preventDefault()
        moveSelection(-1)
      } else if (e.key === "Enter" && (inSearch || target?.dataset.key || target === document.body)) {
        e.preventDefault()
        copySelected()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  })

  const activeSet = placeholderSets.find((s) => s.id === selectedPlaceholderSet)
  const isFiltering = q.length > 0 || selectedTags.length > 0 || selectedPhases.length > 0
  const clearFilters = () => {
    setSearchQuery("")
    setSelectedTags([])
    setSelectedPhases([])
  }
  const togglePhase = (key: PhaseKey) =>
    setSelectedPhases((cur) => (cur.includes(key) ? cur.filter((p) => p !== key) : [...cur, key]))

  // ----- sidebar -----
  const sidebar = (
    <>
      <SidebarGroup>
        <SidebarGroupLabel>Library</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {(
              [
                ["all", "Everything", Layers, filteredCommands.length + filteredNotes.length],
                ["commands", "Commands", SquareTerminal, filteredCommands.length],
                ["notes", "Notes", FileText, filteredNotes.length],
              ] as const
            ).map(([value, label, Icon, count]) => (
              <SidebarMenuItem key={value}>
                <SidebarMenuButton isActive={viewFilter === value} onClick={() => setViewFilter(value)}>
                  <Icon />
                  <span>{label}</span>
                </SidebarMenuButton>
                <SidebarMenuBadge className="font-mono tabular-nums text-muted-foreground">{loading ? "" : count}</SidebarMenuBadge>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>

      {PHASES.some((p) => phaseCount(p.key) > 0) && (
        <SidebarGroup>
          <SidebarGroupLabel>Phase</SidebarGroupLabel>
          {selectedPhases.length > 0 && (
            <SidebarGroupAction title="Clear phases" onClick={() => setSelectedPhases([])}>
              <X />
              <span className="sr-only">Clear phases</span>
            </SidebarGroupAction>
          )}
          <SidebarGroupContent>
            <SidebarMenu>
              {PHASES.map((p) => {
                const count = phaseCount(p.key)
                if (count === 0) return null
                const active = selectedPhases.includes(p.key)
                const Icon = PHASE_ICON[p.key]
                return (
                  <SidebarMenuItem key={p.key}>
                    <SidebarMenuButton isActive={active} aria-pressed={active} onClick={() => togglePhase(p.key)} title={p.blurb}>
                      <Icon style={{ color: p.color }} />
                      <span className="truncate">{p.label}</span>
                      {active && <Check className="ml-auto text-primary" />}
                    </SidebarMenuButton>
                    {!active && (
                      <SidebarMenuBadge className="font-mono tabular-nums text-muted-foreground">{count}</SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      )}

      {placeholderSets.length > 0 && (
        <SidebarGroup>
          <SidebarGroupLabel>Placeholder set</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu role="radiogroup" aria-label="Placeholder set">
              {[{ id: "none", name: "None" }, ...placeholderSets].map((set) => {
                const active = selectedPlaceholderSet === set.id
                return (
                  <SidebarMenuItem key={set.id}>
                    <SidebarMenuButton role="radio" aria-checked={active} isActive={active} onClick={() => setSelectedPlaceholderSet(set.id)}>
                      {active ? <CircleDot className="text-primary" /> : <Circle className="opacity-50" />}
                      <span className={set.id === "none" ? "text-muted-foreground" : ""}>{set.name}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      )}

      {tags.length > 0 && (
        <SidebarGroup>
          <SidebarGroupLabel>Tags</SidebarGroupLabel>
          {selectedTags.length > 0 && (
            <SidebarGroupAction title="Clear tags" onClick={() => setSelectedTags([])}>
              <X />
              <span className="sr-only">Clear tags</span>
            </SidebarGroupAction>
          )}
          <SidebarGroupContent>
            <SidebarMenu>
              {tags.map((tag) => {
                const active = selectedTags.includes(tag.id)
                return (
                  <SidebarMenuItem key={tag.id}>
                    <SidebarMenuButton
                      isActive={active}
                      aria-pressed={active}
                      onClick={() => setSelectedTags(active ? selectedTags.filter((id) => id !== tag.id) : [...selectedTags, tag.id])}
                    >
                      <span className="flex size-4 items-center justify-center">
                        <span className="h-2 w-2 rounded-full" style={{ background: tagColor(tag.name) }} />
                      </span>
                      <span className="truncate">{tag.name}</span>
                      {active && <Check className="ml-auto text-primary" />}
                    </SidebarMenuButton>
                    {!active && (
                      <SidebarMenuBadge className="font-mono tabular-nums text-muted-foreground">{tagCount(tag.id)}</SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      )}
    </>
  )

  // ----- toolbar -----
  const toolbar = (
    <>
      <div className="relative ml-auto w-full max-w-md md:ml-4">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          ref={searchRef}
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setSearchQuery("")
              e.currentTarget.blur()
            }
          }}
          placeholder="Search commands and notes"
          aria-label="Search commands and notes"
          className="h-9 w-full rounded-lg border border-input bg-card pl-9 pr-16 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/20 [&::-webkit-search-cancel-button]:hidden"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            aria-label="Clear search"
            className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <span className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 items-center gap-1 sm:flex">
            <kbd className="rounded border border-input bg-secondary px-1.5 font-mono text-[10.5px] leading-5 text-muted-foreground">⌘K</kbd>
          </span>
        )}
      </div>
      {activeSet && (
        <span className="hidden shrink-0 items-center gap-1.5 rounded-md border border-primary/30 bg-primary/10 px-2 py-1 text-xs font-medium text-primary sm:inline-flex">
          <CircleDot className="h-3.5 w-3.5" /> {activeSet.name}
        </span>
      )}
      <Link
        href="/editor"
        className="hidden h-9 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98] lg:inline-flex"
      >
        <Plus className="h-4 w-4" /> New
      </Link>
    </>
  )

  // ----- list -----
  const renderRow = (item: Item) => {
    const key = itemKey(item)
    const isSel = selectedKey === key
    const isCmd = item.kind === "command"
    const title = isCmd ? item.data.name : item.data.title
    const sub = isCmd
      ? item.data.description || item.data.command
      : item.data.content.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/[#*`>_-]/g, "").replace(/\s+/g, " ").trim()
    const Icon = isCmd ? SquareTerminal : FileText
    const tool = isCmd && item.data.description ? toolName(item.data.command) : null
    return (
      <li key={key}>
        <button
          type="button"
          data-key={key}
          onClick={() => select(item)}
          aria-current={isSel ? "true" : undefined}
          className={`group relative flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${
            isSel ? "bg-secondary" : "hover:bg-secondary/50"
          }`}
        >
          {isSel && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-primary" />}
          <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${isSel ? "text-primary" : "text-muted-foreground"}`} aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="truncate text-sm font-medium text-foreground">{title}</span>
              {isCmd && <PhasePill phase={phaseOf(item.data as Command)} compact />}
              {isCmd && item.data.is_multi_step && (
                <span className="shrink-0 rounded bg-background/60 px-1 font-mono text-[10px] text-muted-foreground">
                  {item.data.command.split("\n").filter((l) => l.trim()).length} steps
                </span>
              )}
            </span>
            <span className="mt-0.5 flex min-w-0 items-baseline gap-2 text-[13px] text-muted-foreground">
              {tool && (
                <span className={`shrink-0 font-mono text-[11.5px] ${isSel ? "text-sky-300" : "text-sky-300/70"}`}>{tool}</span>
              )}
              <span className={`truncate ${isCmd && !item.data.description ? "font-mono text-xs" : ""}`}>{sub || "—"}</span>
            </span>
          </span>
          {item.data.tags && item.data.tags.length > 0 && (
            <span className="mt-1.5 flex shrink-0 -space-x-0.5" title={item.data.tags.map((t) => t.name).join(", ")}>
              {item.data.tags.slice(0, 4).map((t) => (
                <span key={t.id} className="h-2 w-2 rounded-full ring-2 ring-background" style={{ background: tagColor(t.name) }} />
              ))}
            </span>
          )}
        </button>
      </li>
    )
  }

  const commandItems = visibleItems.filter((i) => i.kind === "command")
  const noteItems = visibleItems.filter((i) => i.kind === "note")

  // Consecutive commands of the same phase become one labelled group (items are already phase-ordered).
  const commandGroups: { phase: PhaseKey; items: Item[] }[] = []
  for (const it of commandItems) {
    const ph = phaseOf(it.data as Command)
    const last = commandGroups[commandGroups.length - 1]
    if (last && last.phase === ph) last.items.push(it)
    else commandGroups.push({ phase: ph, items: [it] })
  }

  const list = (
    <div ref={listRef} className="vault-list-pane h-full overflow-y-auto px-2 py-3">
      {loading ? (
        <ul className="space-y-1 px-1" aria-busy="true" aria-label="Loading">
          {Array.from({ length: 7 }).map((_, i) => (
            <li key={i} className="flex gap-3 px-2 py-2.5">
              <div className="h-4 w-4 animate-pulse rounded bg-secondary" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 animate-pulse rounded bg-secondary" style={{ width: `${45 + ((i * 23) % 40)}%` }} />
                <div className="h-3 w-4/5 animate-pulse rounded bg-secondary/60" />
              </div>
            </li>
          ))}
        </ul>
      ) : commands.length === 0 && notes.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-5 w-5" />}
          title="Your vault is empty"
          body="Add commands in the editor. Write variables as {{target}} and fill them from a placeholder set."
          action={
            <Link href="/editor" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
              <Plus className="h-4 w-4" /> Add a command
            </Link>
          }
        />
      ) : visibleItems.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="No matches"
          body={isFiltering ? (q ? `Nothing matches “${searchQuery.trim()}” with the current filters.` : "Nothing has all of the selected tags.") : "Nothing here yet."}
          action={
            isFiltering ? (
              <button type="button" onClick={clearFilters} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
                Clear search and tags
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-5">
          {commandGroups.map(({ phase, items }) => {
            const meta = phaseMeta(phase)
            const Icon = PHASE_ICON[phase]
            return (
              <section key={phase} aria-label={meta.label}>
                <h2 className="flex items-center gap-2 px-3 pb-1.5">
                  <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: meta.color }} aria-hidden="true" />
                  <span className="text-[11px] font-semibold uppercase tracking-[0.08em]" style={{ color: meta.color }}>
                    {meta.label}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{items.length}</span>
                </h2>
                <ul className="space-y-0.5">{items.map(renderRow)}</ul>
              </section>
            )
          })}
          {noteItems.length > 0 && (
            <section aria-label="Notes">
              <h2 className="flex items-center gap-2 px-3 pb-1.5">
                <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="eyebrow">Notes</span>
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{noteItems.length}</span>
              </h2>
              <ul className="space-y-0.5">{noteItems.map(renderRow)}</ul>
            </section>
          )}
        </div>
      )}
    </div>
  )

  // ----- detail -----
  const CopyButton = ({ text, id, label, compact }: { text: string; id: string; label: string; compact?: boolean }) => (
    <button
      type="button"
      onClick={() => void copyAndConfirm(text, id)}
      aria-label={label}
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border text-xs font-medium transition-colors duration-150 active:scale-[0.97] ${
        compact ? "h-8 w-8 md:h-7 md:w-7" : "h-8 px-2.5"
      } ${copiedId === id ? "border-success/40 text-success" : "border-input bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground"}`}
    >
      {copiedId === id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {!compact && (copiedId === id ? "Copied" : "Copy")}
    </button>
  )

  const CopyAllButton = ({ text, id, label }: { text: string; id: string; label: string }) => (
    <button
      type="button"
      onClick={() => void copyAndConfirm(text, id)}
      className="inline-flex h-8 items-center gap-2 rounded-md bg-primary px-3 text-[13px] font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
    >
      {copiedId === id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copiedId === id ? "Copied" : label}
      <kbd className="hidden rounded bg-primary-foreground/15 px-1 font-mono text-[10px] lg:inline">↵</kbd>
    </button>
  )

  const renderDetail = (item: Item) => {
    if (item.kind === "note") {
      const note = item.data
      return (
        <article className="mx-auto max-w-3xl px-5 py-6 sm:px-8 sm:py-8">
          <DetailHeader
            kind="Note"
            number={`N${pad2(notes.indexOf(note) + 1)}`}
            title={note.title}
            tags={note.tags}
            actions={
              <Link
                href={`/editor?noteId=${note.id}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-input bg-card px-3 text-sm font-medium text-foreground transition hover:bg-secondary"
              >
                <Pencil className="h-4 w-4" /> Edit
              </Link>
            }
          />
          <div className="editor-prose mt-6">
            <NoteMarkdown content={note.content} onCopy={(text) => void copyAndConfirm(text)} onOpenImage={(img) => setLightboxImage(img)} />
          </div>
        </article>
      )
    }

    const cmd = item.data
    const names = extractPlaceholders(cmd.command)
    const unset = names.filter((n) => !values[n])
    const lines = cmd.is_multi_step ? cmd.command.split("\n").filter((l) => l.trim()) : [cmd.command]
    const steps = commandSteps[cmd.id] || []
    const hasOverrides = names.some((n) => n in overrides)

    const variables = names.length > 0 && (
      <div className={cmd.is_multi_step ? "rounded-xl border border-border bg-card/60" : "bg-card/50"}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 pt-3">
          <span className="eyebrow">Variables</span>
          <span className="flex items-center gap-3 text-xs text-muted-foreground">
            {unset.length > 0 ? (
              <span className="text-warning">{unset.length} not set</span>
            ) : (
              <span className="text-success">All set</span>
            )}
            <span aria-hidden="true">·</span>
            <span>{activeSet ? <>from <span className="font-medium text-foreground">{activeSet.name}</span></> : "no set selected"}</span>
            {hasOverrides && (
              <button
                type="button"
                onClick={() => setOverrides((cur) => Object.fromEntries(Object.entries(cur).filter(([k]) => !names.includes(k))))}
                className="text-primary underline-offset-4 hover:underline"
              >
                Reset
              </button>
            )}
          </span>
        </div>
        <div className="grid gap-3 px-4 pb-4 pt-3 sm:grid-cols-2">
          {names.map((n) => {
            const isSet = !!values[n]
            const edited = n in overrides && overrides[n] !== (placeholders[n] ?? "")
            return (
              <label key={n} className="block min-w-0">
                <span className="mb-1 flex items-center gap-1.5 font-mono text-[11.5px] text-muted-foreground">
                  {n}
                  {edited && <span className="rounded bg-primary/15 px-1 font-sans text-[10px] text-primary">edited</span>}
                </span>
                <input
                  value={values[n] ?? ""}
                  onChange={(e) => setOverrides((cur) => ({ ...cur, [n]: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void copyAndConfirm(replacePlaceholders(cmd.command), cmd.id)
                  }}
                  placeholder="not set"
                  spellCheck={false}
                  autoComplete="off"
                  autoCapitalize="off"
                  className={`h-9 w-full rounded-md border bg-well px-2.5 font-mono text-[13px] text-foreground outline-none transition-colors placeholder:text-warning/70 focus:border-primary/60 focus:ring-2 focus:ring-primary/20 md:text-[13px] ${
                    isSet ? "border-input" : "border-dashed border-warning/50"
                  }`}
                />
              </label>
            )
          })}
        </div>
        {!activeSet && placeholderSets.length > 0 && (
          <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
            Type values above, or pick a placeholder set in the sidebar ·{" "}
            <Link href="/editor" className="text-primary underline-offset-4 hover:underline">
              manage sets
            </Link>
          </p>
        )}
      </div>
    )

    return (
      <article className="mx-auto max-w-4xl px-5 py-6 sm:px-8 sm:py-10">
        <DetailHeader
          kind={cmd.is_multi_step ? `Command · ${lines.length} steps` : "Command"}
          number={`K${pad2(commands.indexOf(cmd) + 1)}`}
          badge={<PhasePill phase={phaseOf(cmd)} />}
          title={cmd.name}
          tags={cmd.tags}
          actions={
            <Link
              href={`/editor?commandId=${cmd.id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-input bg-card px-3 text-sm font-medium text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >
              <Pencil className="h-4 w-4" /> Edit
            </Link>
          }
        />

        {cmd.description && (
          <p className="mt-4 max-w-[70ch] whitespace-pre-wrap text-base leading-relaxed text-foreground/85">{cmd.description}</p>
        )}

        {cmd.is_multi_step ? (
          <>
            {variables && <div className="mt-6">{variables}</div>}
            <div className="mt-6 flex items-center justify-between gap-3">
              <span className="eyebrow">Steps</span>
              <CopyAllButton text={replacePlaceholders(cmd.command)} id={cmd.id} label="Copy all" />
            </div>
            <ol className="relative mt-3">
              {lines.map((line, index) => {
                const n = index + 1
                const comment = steps.find((s) => s.step_number === n)?.comment || ""
                const last = n === lines.length
                return (
                  <li key={index} className="relative grid grid-cols-[1.75rem_1fr] gap-x-3 pb-5 last:pb-0">
                    {!last && <span aria-hidden="true" className="absolute bottom-0 left-[0.875rem] top-8 w-px -translate-x-1/2 bg-primary/25" />}
                    <span className="relative z-10 mt-0.5 inline-flex h-7 w-7 items-center justify-center rounded-full border border-primary/40 bg-background font-mono text-xs font-semibold text-primary">
                      {n}
                    </span>
                    <div className="min-w-0">
                      <p className={`mb-2 mt-1 text-sm ${comment ? "font-medium text-foreground" : "text-muted-foreground"}`}>
                        {comment || `Step ${n}`}
                      </p>
                      <div className="code-panel code-panel-compact group/step flex items-start gap-3 py-2.5 pl-3 pr-2">
                        <span aria-hidden="true" className="mt-0.5 select-none font-mono text-xs text-primary/55">
                          $
                        </span>
                        <code className="shell-code min-w-0 flex-1 whitespace-pre-wrap text-[13.5px] leading-6 [overflow-wrap:anywhere]">
                          {renderTemplate(line)}
                        </code>
                        <CopyButton text={replacePlaceholders(line)} id={`${cmd.id}-${n}`} label={`Copy step ${n}`} compact />
                      </div>
                    </div>
                  </li>
                )
              })}
            </ol>
          </>
        ) : (
          <div className="mt-6">
            <CommandBlock
              command={cmd.command}
              renderPlaceholder={renderPlaceholder}
              headerRight={<CopyAllButton text={replacePlaceholders(cmd.command)} id={cmd.id} label="Copy" />}
            />
            {cmd.command.includes("\n") && (
              <p className="mt-2 font-mono text-[11px] text-muted-foreground">
                {cmd.command.split("\n").filter((l) => l.trim()).length} lines · copy uses full template
              </p>
            )}
            {variables && <div className="mt-4 overflow-hidden rounded-xl border border-border">{variables}</div>}
          </div>
        )}
      </article>
    )
  }

  return (
    <AppShell title="Vault" toolbar={toolbar} sidebar={sidebar}>
      <div className="flex h-[calc(100dvh-3.5rem)] min-h-0">
        <div className="w-full shrink-0 border-border lg:w-[22rem] lg:border-r xl:w-[24rem] xl:max-w-[28rem]">{list}</div>

        {/* Detail: beside the list on wide screens, over it on narrow ones */}
        <section
          aria-label="Details"
          className={`vault-detail-pane min-w-0 flex-1 overflow-y-auto max-lg:fixed max-lg:inset-0 max-lg:z-40 max-lg:bg-background max-lg:transition-transform max-lg:duration-200 motion-reduce:transition-none ${
            detailOpen ? "max-lg:translate-x-0" : "max-lg:pointer-events-none max-lg:translate-x-full"
          }`}
        >
          <div className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b border-border bg-background/90 px-2 backdrop-blur lg:hidden">
            <button
              type="button"
              onClick={() => setDetailOpen(false)}
              className="inline-flex h-10 items-center gap-1 rounded-lg px-2 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              <ChevronLeft className="h-5 w-5" /> Vault
            </button>
          </div>
          {selected ? (
            renderDetail(selected)
          ) : (
            !loading &&
            visibleItems.length > 0 && (
              <div className="hidden h-full flex-col items-center justify-center gap-3 px-8 lg:flex">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-card text-muted-foreground">
                  <SquareTerminal className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="text-sm font-medium text-foreground">Select an entry</p>
                <p className="max-w-[28ch] text-center text-[13px] text-muted-foreground">
                  Pick a command or note from the list. Press <Kbd>↵</Kbd> to copy the resolved command.
                </p>
              </div>
            )
          )}
          {!loading && visibleItems.length > 0 && (
            <p className="hidden px-8 pb-8 text-xs text-muted-foreground lg:block">
              <Kbd>↑</Kbd> <Kbd>↓</Kbd> move · <Kbd>↵</Kbd> copy · <Kbd>/</Kbd> search
            </p>
          )}
        </section>
      </div>

      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxImage.alt}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm animate-in fade-in-0 duration-150"
          onClick={() => setLightboxImage(null)}
        >
          <div className="relative max-h-[90vh] max-w-[95vw]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-label="Close image"
              onClick={() => setLightboxImage(null)}
              className="absolute -right-3 -top-3 inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground hover:bg-secondary"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={lightboxImage.src}
              alt={lightboxImage.alt}
              onLoad={(e) => {
                const { naturalWidth, naturalHeight } = e.currentTarget
                setLightboxImage((prev) => (prev ? { ...prev, naturalWidth, naturalHeight } : prev))
              }}
              style={{
                maxWidth: "95vw",
                maxHeight: "85vh",
                width: lightboxImage.naturalWidth ? `${lightboxImage.naturalWidth}px` : undefined,
                height: lightboxImage.naturalHeight ? `${lightboxImage.naturalHeight}px` : undefined,
              }}
              className="rounded-lg border border-border"
            />
            <p className="mt-2 text-center font-mono text-xs text-muted-foreground">
              {typeof lightboxImage.naturalWidth === "number" && `${lightboxImage.naturalWidth}×${lightboxImage.naturalHeight}px · `}
              Esc to close
            </p>
          </div>
        </div>
      )}
    </AppShell>
  )
}

function PhasePill({ phase, compact }: { phase: PhaseKey; compact?: boolean }) {
  const meta = phaseMeta(phase)
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border font-semibold uppercase tracking-[0.07em] ${
        compact ? "px-1 py-px text-[9px] leading-tight" : "px-1.5 py-px text-[10px]"
      }`}
      style={{ color: meta.color, borderColor: `${meta.color}55`, background: `${meta.color}14` }}
      title={meta.blurb}
    >
      {meta.short}
    </span>
  )
}

function DetailHeader({
  kind,
  number,
  badge,
  title,
  tags,
  actions,
}: {
  kind: string
  number: string
  badge?: React.ReactNode
  title: string
  tags?: Tag[]
  actions: React.ReactNode
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="font-mono">{number}</span>
          <span aria-hidden="true">·</span>
          <span>{kind}</span>
          {badge && <span className="ml-0.5">{badge}</span>}
        </p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground [text-wrap:balance]">{title}</h2>
        {tags && tags.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {tags.map((t) => (
              <TagChip key={t.id} name={t.name} />
            ))}
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">{actions}</div>
    </header>
  )
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border border-input bg-secondary px-1 font-mono text-[10.5px] text-muted-foreground">{children}</kbd>
}

function EmptyState({ icon, title, body, action }: { icon: React.ReactNode; title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-muted-foreground">{icon}</span>
      <h2 className="mt-4 text-sm font-semibold text-foreground">{title}</h2>
      <p className="mt-1 max-w-[30ch] text-[13px] text-muted-foreground">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
