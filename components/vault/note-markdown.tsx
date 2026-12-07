"use client"

import ReactMarkdown from "react-markdown"
import { Copy } from "lucide-react"

type Props = {
  content: string
  onCopy: (text: string) => void
  onOpenImage: (image: { src: string; alt: string }) => void
}

const revealOnHover =
  "opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:opacity-100"

// Renders a note's Markdown in the vault's type: sans for prose, mono wells for code.
export function NoteMarkdown({ content, onCopy, onOpenImage }: Props) {
  return (
    <div className="max-w-[72ch] text-[14.5px] leading-relaxed text-foreground/90 [overflow-wrap:anywhere]">
      <ReactMarkdown
        components={{
          h1: (props: any) => <h1 className="mb-2 mt-4 text-lg font-semibold tracking-tight text-foreground first:mt-0" {...props} />,
          h2: (props: any) => <h2 className="mb-2 mt-4 text-base font-semibold text-foreground first:mt-0" {...props} />,
          h3: (props: any) => <h3 className="mb-1 mt-3 text-sm font-semibold text-foreground first:mt-0" {...props} />,
          strong: (props: any) => <strong className="font-semibold text-foreground" {...props} />,
          a: (props: any) => <a className="text-brass underline underline-offset-4 hover:no-underline" target="_blank" rel="noreferrer" {...props} />,
          ul: (props: any) => <ul className="mb-3 list-disc space-y-1 pl-5 marker:text-muted-foreground" {...props} />,
          ol: (props: any) => <ol className="mb-3 list-decimal space-y-1 pl-5 marker:text-muted-foreground" {...props} />,
          li: (props: any) => <li className="pl-1" {...props} />,
          p: (props: any) => <p className="mb-3 whitespace-pre-wrap last:mb-0" {...props} />,
          blockquote: (props: any) => <blockquote className="mb-3 border-l-2 border-border pl-3 text-muted-foreground" {...props} />,
          pre: (props: any) => <>{props.children}</>,
          code: (props: any) => {
            const { inline, children, className, node, ...rest } = props
            const text =
              typeof children === "string" ? children : Array.isArray(children) ? children.join("") : String(children ?? "")
            const isBlock = !inline && (typeof className === "string" || text.includes("\n"))

            if (isBlock || (inline && text.includes("\n"))) {
              const lang = typeof className === "string" ? className.match(/language-([\w+-]+)/)?.[1] : undefined
              return (
                <div className="group relative my-3 overflow-hidden rounded-lg border border-border bg-well">
                  <div className="flex h-8 items-center justify-between border-b border-border/70 px-3">
                    <span className="eyebrow">{lang ?? "code"}</span>
                    <button
                      type="button"
                      onClick={() => text.trim() && onCopy(text.replace(/\n$/, ""))}
                      className={`inline-flex h-6 items-center gap-1 rounded px-1.5 text-xs text-muted-foreground transition hover:bg-secondary hover:text-foreground ${revealOnHover}`}
                      aria-label="Copy code block"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" /> Copy
                    </button>
                  </div>
                  <pre className="overflow-x-auto px-4 py-3 font-mono text-[13px] leading-relaxed text-foreground" {...rest}>
                    {children}
                  </pre>
                </div>
              )
            }

            return (
              <button
                type="button"
                onClick={() => text.trim() && onCopy(text)}
                title="Copy"
                className="rounded-[4px] bg-well px-1.5 py-0.5 font-mono text-[0.86em] text-foreground ring-1 ring-border transition hover:ring-brass/60"
              >
                {children}
              </button>
            )
          },
          img: (props: any) => {
            const rawAlt = typeof props.alt === "string" ? props.alt : ""
            const parts = rawAlt
              .split("|")
              .map((p: string) => p.trim())
              .filter(Boolean)
            const altParts: string[] = []
            let width: number | undefined
            let height: number | undefined
            for (const part of parts) {
              const w = part.match(/^w=(\d+)$/i)
              const h = part.match(/^h=(\d+)$/i)
              if (w) width = Number(w[1])
              else if (h) height = Number(h[1])
              else altParts.push(part)
            }
            const alt = altParts.join(" | ")
            const { node, ...imgProps } = props
            return (
              <img
                {...imgProps}
                alt={alt}
                style={{ maxWidth: "100%", width: width ? `${width}px` : "400px", height: height ? `${height}px` : undefined }}
                className="my-2 h-auto cursor-zoom-in rounded-lg border border-border"
                onClick={() => {
                  const src = typeof props.src === "string" ? props.src : ""
                  if (src) onOpenImage({ src, alt: alt || "Image" })
                }}
              />
            )
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
