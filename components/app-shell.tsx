"use client"

import type React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { LayoutList, LogOut, PenSquare, SquareTerminal, UserRound } from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { clearSession } from "@/lib/storage"

const NAV = [
  { href: "/vault", label: "Vault", icon: LayoutList },
  { href: "/editor", label: "Editor", icon: PenSquare },
  { href: "/profile", label: "Profile", icon: UserRound },
]

export function BrandMark({ size = "md" }: { size?: "md" | "lg" }) {
  const box = size === "lg" ? "h-10 w-10 rounded-xl" : "h-7 w-7 rounded-lg"
  const icon = size === "lg" ? "h-5 w-5" : "h-4 w-4"
  return (
    <span className={`inline-flex shrink-0 items-center justify-center bg-primary/15 text-primary ring-1 ring-primary/30 ${box}`}>
      <SquareTerminal className={icon} aria-hidden="true" />
    </span>
  )
}

type Props = {
  title: string
  /** content placed in the top bar after the title (search, actions) */
  toolbar?: React.ReactNode
  /** page-specific sidebar groups, shown under the main navigation */
  sidebar?: React.ReactNode
  children: React.ReactNode
}

export function AppShell({ title, toolbar, sidebar, children }: Props) {
  const pathname = usePathname()
  const router = useRouter()

  const logout = () => {
    clearSession()
    try {
      sessionStorage.removeItem("vaultViewPrefs")
    } catch {
      // ignore
    }
    router.push("/login")
  }

  return (
    <SidebarProvider>
      <Sidebar collapsible="offcanvas">
        <SidebarHeader className="h-14 flex-row items-center gap-2.5 px-4">
          <Link href="/vault" className="flex items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2">
            <BrandMark />
            <span className="text-[15px] font-semibold tracking-tight text-foreground">CMDvault</span>
          </Link>
        </SidebarHeader>
        <SidebarContent className="gap-0">
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {NAV.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={pathname?.startsWith(item.href)} tooltip={item.label}>
                      <Link href={item.href}>
                        <item.icon />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          {sidebar && (
            <>
              <SidebarSeparator className="mx-4" />
              {sidebar}
            </>
          )}
        </SidebarContent>
        <SidebarFooter className="gap-3 border-t border-sidebar-border p-3">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={logout}>
                <LogOut />
                <span>Log out</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          <p className="px-2 text-[11px] leading-snug text-muted-foreground/80">
            Open source · MIT ·{" "}
            <a href="https://github.com/akgcybersec/CMDvault" target="_blank" rel="noreferrer" className="underline-offset-2 hover:text-foreground hover:underline">
              GitHub
            </a>
          </p>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b border-border bg-background/90 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/75 sm:px-4">
          <SidebarTrigger className="md:hidden h-9 w-9" />
          <h1 className="shrink-0 text-sm font-semibold text-foreground">{title}</h1>
          {toolbar}
        </header>
        {children}
      </SidebarInset>
    </SidebarProvider>
  )
}
