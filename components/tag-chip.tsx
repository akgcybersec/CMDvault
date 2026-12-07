import { tagColor } from "@/lib/tag-color"

// A tag label: coloured dot + name.
export function TagChip({ name }: { name: string }) {
  return (
    <span className="inline-flex max-w-[12rem] items-center gap-1.5 rounded-md bg-secondary/70 px-1.5 py-0.5 text-[11.5px] font-medium text-slate-300">
      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: tagColor(name) }} />
      <span className="truncate">{name}</span>
    </span>
  )
}

// A tag the user can toggle on and off (forms).
export function TagToggle({ name, active, onClick }: { name: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex h-8 items-center gap-2 rounded-md border px-2.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-2 ${
        active
          ? "border-primary/50 bg-primary/10 text-foreground"
          : "border-border bg-card text-muted-foreground hover:border-slate-600 hover:text-foreground"
      }`}
    >
      <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: tagColor(name) }} />
      {name}
    </button>
  )
}
