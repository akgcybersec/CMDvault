# CMDvault

Personal command and notes vault for IT engineers built with **Next.js**, **TypeScript**, and **SQLite**.

The app has two main faces:

- **Vault** – where you quickly search, filter, and copy commands and notes.
- **Editor** – where you manage commands, tags, placeholders, placeholder sets, and notes.

---

## Features

- 🔐 **Login**
  - Simple username/password login (default: `admin` / `admin`). Change these via "profile page".
  - Client-side session flag + server-side credential check.

- 🧰 **Commands Vault**
  - **~210 seeded commands** (recon → persistence + NetExec/impacket), merged on first run via `lib/seed-vault.ts`; see `docs/COMMAND_CATALOG_PROPOSAL.md` and `scripts/install-missing-kali-tools.sh` for Kali parity.
  - Create, edit, delete commands.
  - Rich metadata: description, tags, optional multi-step commands with comments per step.
  - Real-time **search** across name, description, and command body.
  - **Tag filter**: click tags in the filter row to narrow both commands and notes.
  - **List + detail**: pick a command from the list to see it resolved in the detail panel.
  - **Per-step copy**: each step of a multi-step command has its own copy button.
  - **Main copy**: the Copy button (or Enter) copies the full, placeholder-resolved command.
  - **Keyboard**: ↑/↓ or j/k to move, Enter to copy, `/` or ⌘K to search.

- 📝 **Notes**
  - Markdown-enabled notes with title + content.
  - Notes can be tagged using the same tag system as commands.
  - Global search covers note titles and content.
  - Paste or upload images in the Editor; images render in the Vault with a default inline width and click-to-zoom.
  - Optional image sizing in Markdown alt text: `alt | w=250 | h=140`.

- 🏷️ **Tags**
  - Central tag library managed in the **Editor**.
  - Tags can be attached to both commands and notes.
  - Global tag filter at the top of the Vault filters commands and notes together.

- 🔄 **Placeholders & Sets**
  - Define placeholders (e.g. `target`, `ip`, `port`, `url`).
  - Define **placeholder sets** (e.g. `lab`, `prod`) and specify default values per placeholder.
  - Commands can reference placeholders using `{{placeholder_name}}` syntax.
  - In the Vault you can pick a placeholder set; commands preview and copy with those values substituted.

- 🌓 **UI / UX**
  - Dark slate UI with a sidebar app shell (slide-out sheet on phones).
  - Vault: filterable list beside a detail panel; placeholders highlighted, unset ones flagged.
  - Editor sections (Commands, Notes, Tags, Placeholders, Placeholder Sets) in the sidebar.
  - Delete is available directly from the edit forms (with confirmation).

---

## Tech Stack

- **Framework**: Next.js (App Router, TypeScript, React client components where needed).
- **Database**: SQLite via `better-sqlite3` (single-file DB under `data/database.db`).
- **UI**: Tailwind CSS + custom components.

---

## Getting Started

### Prerequisites

- Node.js (LTS recommended).

### Install dependencies

```bash
npm install
```

### Run the dev server

```bash
npm run dev
```

Then open:

- `http://localhost:3000/login` – login screen.
- `http://localhost:3000/vault` – main vault (after login).

### Default credentials

- **Username**: `admin`
- **Password**: `admin`

> Change these for any real use.

---

## Run with Docker

This repo includes a `Dockerfile` + `docker-compose.yml` for production-like runs.

### Start

```bash
docker compose up -d --build
```

Then open:

- `http://localhost:3000/login`

### Data persistence

By default, Docker Compose uses a named volume mounted at `/app/data` to persist the SQLite DB and uploads across restarts.

### Stop

```bash
docker compose down
```

---

## Usage Overview

### Vault

- Use the **search bar** to search commands and notes simultaneously.
- Use **Library** in the sidebar to switch between **Everything / Commands / Notes**.
- Use **Tags** in the sidebar to filter by tags (affects both commands and notes).
- Pick a **Placeholder set** in the sidebar; commands in the detail panel show the resolved values.

### Editor

Open the **Editor** from the sidebar.

- **Commands tab**
  - Add/edit/delete commands.
  - Assign multiple tags using pill-style selectors.
  - Toggle multi-step mode to break a command into steps, each with optional comments.

- **Notes tab**
  - Add/edit/delete Markdown notes.
  - Attach tags via pill-style selectors.
  - Paste or upload images; the editor inserts Markdown for you.

- **Tags tab**
  - Manage tag names used across commands and notes.

- **Placeholders / Placeholder Sets tabs**
  - Define placeholder names.
  - Create sets and default values for each placeholder.

---

## Data & Persistence

- SQLite database lives in the `data/` directory as `database.db`.
- Tables include users, commands, command_steps, notes, tags, command_tags, note_tags, placeholders, placeholder_sets, and placeholder_values.
- Back up `data/database.db` to preserve all commands, notes, tags, and configuration.

---

## Security Notes

- Change default credentials before using on any non-local environment.
- This project is designed primarily for **local use** by a single pentester or a small team.
- If exposing beyond localhost, ensure you:
  - Use HTTPS/behind a VPN or tunnel.
  - Protect the SQLite file and server.
  - Add proper authentication/session hardening as needed for your environment.

---

## License / Status

Licensed under the MIT License.

This project is a work-in-progress utility for personal pentesting workflows. Adapt it to your needs, extend the schema, or integrate it into your own tooling as desired.
