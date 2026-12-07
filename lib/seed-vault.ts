import type Database from "better-sqlite3"
import catalog from "./seed-catalog.json"

export const SEED_VERSION = 6

type CatalogCommand = {
  name: string
  command: string
  description: string
  tags: string[]
  steps?: { step_number: number; command: string; comment: string }[]
  is_multi_step?: boolean
}

const EXTRA_TAGS = [
  "Privilege Escalation",
  "Lateral Movement",
  "Persistence",
  "Utility",
  "Linux",
  "Windows",
  "Active Directory",
  "Web",
  "Network",
  "SMB",
  "LDAP",
  "Kerberos",
  "NetExec",
  "Brute Force",
  "Credential Dumping",
  "ACL Abuse",
  "Certificate Abuse",
  "Tunneling",
  "File Transfer",
  "Reverse Shell",
  "OSINT",
  "Fuzzing",
  "Sniffing",
  "Cloud",
  "Kubernetes",
  "Database",
  "SSH",
  "WinRM",
  "API",
]

const PLACEHOLDERS = [
  "target",
  "ip",
  "port",
  "url",
  "wordlist",
  "domain",
  "dc",
  "user",
  "password",
  "hash",
  "interface",
  "lhost",
  "lport",
  "rport",
  "share",
  "path",
  "file",
  "outfile",
  "subnet",
  "dns_server",
  "ticket",
  "hash_file",
  "userlist",
  "webshell",
  "command",
]

const LAB_VALUES: Record<string, string> = {
  target: "10.10.10.1",
  ip: "10.10.10.1",
  port: "443",
  url: "http://10.10.10.1",
  domain: "corp.htb",
  dc: "10.10.10.2",
  user: "administrator",
  password: "Password123!",
  lhost: "10.10.14.5",
  lport: "4444",
  wordlist: "/usr/share/seclists/Discovery/Web-Content/common.txt",
  subnet: "10.10.10.0/24",
  interface: "tun0",
}

export function runVaultSeed(db: Database.Database) {
  db.exec(`CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT)`)
  const row = db.prepare("SELECT value FROM app_meta WHERE key = 'seed_version'").get() as { value: string } | undefined
  const prevVersion = row ? Number(row.value) : 0
  if (prevVersion >= SEED_VERSION) return

  const now = new Date().toISOString()
  const commands = catalog.commands as CatalogCommand[]
  const tagNames = new Set<string>(EXTRA_TAGS)
  for (const c of commands) for (const t of c.tags) tagNames.add(t)

  const insertTag = db.prepare("INSERT OR IGNORE INTO tags (name, created_at) VALUES (?, ?)")
  for (const name of tagNames) insertTag.run(name, now)

  const tagId = (name: string) =>
    (db.prepare("SELECT id FROM tags WHERE name = ?").get(name) as { id: number } | undefined)?.id

  for (const p of PLACEHOLDERS) {
    db.prepare("INSERT OR IGNORE INTO placeholders (name, created_at) VALUES (?, ?)").run(p, now)
  }

  db.prepare("INSERT OR IGNORE INTO placeholder_sets (name, created_at) VALUES (?, ?)").run("lab", now)
  const labSet = db.prepare("SELECT id FROM placeholder_sets WHERE name = ?").get("lab") as { id: number } | undefined
  if (labSet) {
    const ins = db.prepare(
      "INSERT OR IGNORE INTO placeholder_values (set_id, placeholder_name, default_value, created_at) VALUES (?, ?, ?, ?)",
    )
    for (const [placeholder_name, default_value] of Object.entries(LAB_VALUES)) {
      ins.run(labSet.id, placeholder_name, default_value, now)
    }
  }

  const findCmd = db.prepare("SELECT id FROM commands WHERE LOWER(name) = LOWER(?)")
  const insertCmd = db.prepare(
    "INSERT INTO commands (name, command, description, is_multi_step, created_at) VALUES (?, ?, ?, ?, ?)",
  )
  const insertCmdTag = db.prepare("INSERT OR IGNORE INTO command_tags (command_id, tag_id, created_at) VALUES (?, ?, ?)")
  const insertStep = db.prepare(
    "INSERT INTO command_steps (command_id, step_number, command, comment, created_at) VALUES (?, ?, ?, ?, ?)",
  )

  const updateCmd = db.prepare("UPDATE commands SET command = ?, description = ?, is_multi_step = ? WHERE id = ?")
  for (const c of commands) {
    const multi = Boolean(c.is_multi_step || c.steps?.length)
    const existing = findCmd.get(c.name) as { id: number } | undefined
    if (existing) {
      if (prevVersion < SEED_VERSION) updateCmd.run(c.command, c.description, Number(multi), existing.id)
      continue
    }
    const id = insertCmd.run(c.name, c.command, c.description, Number(multi), now).lastInsertRowid as number
    for (const t of c.tags) {
      const tid = tagId(t)
      if (tid) insertCmdTag.run(id, tid, now)
    }
    if (c.steps?.length) {
      for (const s of c.steps) insertStep.run(id, s.step_number, s.command, s.comment ?? "", now)
    }
  }

  db.prepare("INSERT INTO app_meta (key, value) VALUES ('seed_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(
    String(SEED_VERSION),
  )
}