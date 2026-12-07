import Database from "better-sqlite3"
import path from "path"
import fs from "fs"
import bcrypt from "bcryptjs"
import { runVaultSeed } from "./seed-vault"

const dataDir = path.join(process.cwd(), "data")
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

const dbPath = path.join(dataDir, "database.db")

const db = new Database(dbPath)

db.pragma("journal_mode = WAL")

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS note_tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  note_id INTEGER NOT NULL,
  tag_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE,
  FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE,
  UNIQUE(note_id, tag_id)
);

CREATE TABLE IF NOT EXISTS command_tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  command_id INTEGER NOT NULL,
  tag_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (command_id) REFERENCES commands(id) ON DELETE CASCADE,
  FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE,
  UNIQUE(command_id, tag_id)
);

CREATE TABLE IF NOT EXISTS commands (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  command TEXT NOT NULL,
  description TEXT NOT NULL,
  is_multi_step INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS placeholders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS placeholder_sets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS placeholder_values (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  set_id INTEGER NOT NULL,
  placeholder_name TEXT NOT NULL,
  default_value TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (set_id) REFERENCES placeholder_sets(id) ON DELETE CASCADE,
  UNIQUE(set_id, placeholder_name)
);

CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS command_steps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  command_id INTEGER NOT NULL,
  step_number INTEGER NOT NULL,
  command TEXT NOT NULL,
  comment TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (command_id) REFERENCES commands(id) ON DELETE CASCADE
);
`)

// Skip seeding during Next.js build to prevent SQLite locking
const isBuilding = process.env.NEXT_PHASE === "phase-production-build" || process.env.NODE_ENV === "production" && process.env.NEXT_RUNTIME === "edge"

if (!isBuilding) {
  // Seed default data if empty
  const userCount = (db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number }).count
  if (userCount === 0) {
    const hashedAdminPassword = bcrypt.hashSync("admin", 10)
    db.prepare("INSERT OR IGNORE INTO users (username, password) VALUES (?, ?)").run("admin", hashedAdminPassword)
  }

  runVaultSeed(db)

  const noteCount = (db.prepare("SELECT COUNT(*) as count FROM notes").get() as { count: number }).count
  if (noteCount === 0) {
    const now = new Date().toISOString()
    db.prepare("INSERT INTO notes (title, content, created_at) VALUES (?, ?, ?)").run(
      "Getting Started",
      "Welcome to CMDvault.\n\nUse the Vault to search and copy commands and notes. Use the Editor to manage tags, placeholders, and multi-step commands.",
      now,
    )
  }
}

export default db
