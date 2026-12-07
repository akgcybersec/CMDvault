// Each tag wears one key-cap colour, chosen by a stable hash of its name.
const CAPS = ["var(--cap-1)", "var(--cap-2)", "var(--cap-3)", "var(--cap-4)", "var(--cap-5)", "var(--cap-6)"]

export function tagColor(name: string): string {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return CAPS[h % CAPS.length]
}
