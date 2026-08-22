import initSqlJs from "sql.js";
import { readFileSync, writeFileSync, existsSync } from "fs";

import { join } from "path";

const DATA_DIR = process.env.DATA_DIR || ".";
const DB_PATH = join(DATA_DIR, "tasks.db");

let db;

async function getDb() {
  if (db) return db;

  const SQL = await initSqlJs();

  if (existsSync(DB_PATH)) {
    const buffer = readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      description TEXT NOT NULL,
      due_date TEXT,
      priority TEXT DEFAULT 'medium',
      status TEXT DEFAULT 'open',
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  persist();
  return db;
}

function persist() {
  const data = db.export();
  writeFileSync(DB_PATH, Buffer.from(data));
}

export async function saveTask(description, dueDate, priority) {
  const d = await getDb();
  d.run(
    "INSERT INTO tasks (description, due_date, priority) VALUES (?, ?, ?)",
    [description, dueDate || null, priority || "medium"]
  );
  persist();
}

export async function listOpenTasks() {
  const d = await getDb();
  const stmt = d.prepare(
    "SELECT * FROM tasks WHERE status = 'open' ORDER BY created_at DESC"
  );
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}
