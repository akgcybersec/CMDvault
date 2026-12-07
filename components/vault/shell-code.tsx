import { Fragment, type ReactNode } from "react"

// Lightweight shell highlighter for command templates.
// Colours: command name, flags, strings, operators/redirects, numbers, and {{placeholders}} (rendered by the caller).

type RenderPlaceholder = (name: string, key: string) => ReactNode

const TOKEN =
  /(\{\{\w+\}\})|("(?:\\.|[^"\\])*"?|'[^']*'?)|(\s+)|(\|\||&&|[|;&]|\d?>>?|<)|([^\s|;&<>"']+)/g

const isFlag = (w: string) => /^--?[A-Za-z0-9][\w-]*(=.*)?$/.test(w)
const isNumber = (w: string) => /^\d+(\.\d+)?$/.test(w)
const WRAPPERS = new Set(["sudo", "time", "nohup", "env", "proxychains", "proxychains4", "exec"])

/** First real program in a command: skips sudo/env-style wrappers and VAR=value prefixes. */
export function toolName(command: string): string | null {
  const firstLine = command.split("\n").find((l) => l.trim()) ?? ""
  for (const word of firstLine.trim().split(/\s+/)) {
    if (!word || WRAPPERS.has(word) || /^\w+=/.test(word) || word.startsWith("-")) continue
    const base = word.replace(/^.*\//, "")
    return base.startsWith("{{") ? null : base
  }
  return null
}

function renderStringBody(text: string, keyPrefix: string, renderPlaceholder: RenderPlaceholder) {
  return text.split(/(\{\{\w+\}\})/g).map((part, i) => {
    const m = part.match(/^\{\{(\w+)\}\}$/)
    if (m) return renderPlaceholder(m[1], `${keyPrefix}-${i}`)
    return part ? <Fragment key={`${keyPrefix}-${i}`}>{part}</Fragment> : null
  })
}

export function highlightShell(line: string, renderPlaceholder: RenderPlaceholder): ReactNode[] {
  const out: ReactNode[] = []
  let expectCommand = true
  let m: RegExpExecArray | null
  TOKEN.lastIndex = 0
  let i = 0
  while ((m = TOKEN.exec(line))) {
    const key = `t${i++}`
    const [tok, placeholder, str, space, op, word] = m
    if (placeholder) {
      out.push(renderPlaceholder(placeholder.slice(2, -2), key))
      expectCommand = false
    } else if (str) {
      out.push(
        <span key={key} className="text-amber-200/90">
          {renderStringBody(str, key, renderPlaceholder)}
        </span>,
      )
      expectCommand = false
    } else if (space) {
      out.push(<Fragment key={key}>{space}</Fragment>)
    } else if (op) {
      out.push(
        <span key={key} className="text-pink-400">
          {op}
        </span>,
      )
      if (/^(\|\||&&|[|;&])$/.test(op)) expectCommand = true
    } else if (word) {
      let cls = ""
      if (expectCommand && !/^\w+=/.test(word)) {
        cls = "font-semibold text-sky-300"
        if (!WRAPPERS.has(word)) expectCommand = false
      } else if (isFlag(word)) {
        cls = word.length <= 24 ? "whitespace-nowrap text-violet-400" : "text-violet-400"
      } else if (isNumber(word)) {
        cls = "text-orange-300"
      }
      // words may still embed placeholders, e.g. ssh://{{target}}:22
      const body = word.includes("{{") ? renderStringBody(word, key, renderPlaceholder) : word
      out.push(
        cls ? (
          <span key={key} className={cls}>
            {body}
          </span>
        ) : (
          <Fragment key={key}>{body}</Fragment>
        ),
      )
    } else {
      out.push(<Fragment key={key}>{tok}</Fragment>)
    }
  }
  return out
}
