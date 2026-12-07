# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
A single operator (the owner) using it mid-engagement on a penetration test or CTF. They need to find a command or note fast, fill in the current target values, and copy it into a terminal. Used in a desktop browser next to a terminal, and on a phone for quick lookups.

## Product Purpose
A personal, self-hosted vault of commands and notes. Success means going from "I need that command" to a copied, ready-to-run line in a few seconds.

## Positioning
Commands are templates: `{{placeholder}}` values are resolved from a chosen placeholder set (for example lab or prod), so what you copy is ready to run against the current target. Multi-step commands copy per line.

## Operating Context
- Runs locally (Next.js + SQLite, single file DB at `data/database.db`), or in Docker.
- Pages: login, vault (search, tag filter, placeholder set picker, compact/expanded view, copy), editor (commands, notes, tags, placeholders, placeholder sets), profile (credentials).
- Notes are Markdown with pasted or uploaded images, click-to-zoom.

## Capabilities and Constraints
- Single user account (username/password set on the profile page).
- Search covers command name, description and body, and note title and content; the tag filter narrows commands and notes together.
- The owner said everything may change if needed, including the look, the name treatment and the flows, as long as the product still does what it does.

## Brand Commitments
Name: CMDvault. Open source, MIT license, author akgcybersec. No visual commitments are binding.

## Evidence on Hand
Seed data in `data/` (sample commands such as Nmap Port Scan, SQL Injection Test, SSH Brute Force). There are no testimonials, users or metrics, and none may be invented.

## Product Principles
1. Find-to-copy speed beats everything; the vault is a tool used under time pressure.
2. What you copy must be exactly what runs: placeholder resolution is always visible before copying.
3. Keyboard first on desktop, thumb-friendly on phone.
4. Dense and scannable, not decorative.
