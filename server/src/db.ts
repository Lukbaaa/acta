import Database from "better-sqlite3"
import { randomUUID } from "node:crypto"
import { mkdirSync } from "node:fs"
import { dirname, resolve } from "node:path"
import type { Person, Proposal, Signal, Task } from "./types.js"

const path = resolve(process.cwd(), process.env.DB_PATH ?? "data/acta.db")
mkdirSync(dirname(path), { recursive: true })
export const db = new Database(path)
db.pragma("journal_mode = WAL")
db.pragma("foreign_keys = ON")

db.exec(`
  CREATE TABLE IF NOT EXISTS people (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL CHECK(role IN ('pm', 'member'))
  );
  CREATE TABLE IF NOT EXISTS signals (
    id TEXT PRIMARY KEY,
    source TEXT NOT NULL,
    source_ref TEXT NOT NULL UNIQUE,
    occurred_at TEXT NOT NULL,
    participants TEXT NOT NULL,
    text TEXT NOT NULL,
    link TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS proposals (
    id TEXT PRIMARY KEY,
    signal_id TEXT NOT NULL REFERENCES signals(id),
    kind TEXT NOT NULL,
    payload TEXT NOT NULL,
    quote TEXT NOT NULL,
    matched_task_id TEXT,
    state TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    assignee_id TEXT REFERENCES people(id),
    due_date TEXT,
    estimate_hours REAL,
    status TEXT NOT NULL,
    source_signal_ids TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS ws_chat_messages (
    name TEXT PRIMARY KEY,
    sender_email TEXT NOT NULL,
    participant_emails TEXT NOT NULL,
    text TEXT NOT NULL,
    create_time TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS ws_emails (
    id TEXT PRIMARY KEY,
    history_id INTEGER NOT NULL UNIQUE,
    from_email TEXT NOT NULL,
    to_emails TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    internal_date TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS ws_transcripts (
    name TEXT PRIMARY KEY,
    participant_emails TEXT NOT NULL,
    end_time TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS ws_transcript_entries (
    id TEXT PRIMARY KEY,
    transcript_name TEXT NOT NULL REFERENCES ws_transcripts(name),
    speaker_name TEXT NOT NULL,
    text TEXT NOT NULL,
    start_time TEXT NOT NULL,
    position INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS event_log (
    id TEXT PRIMARY KEY,
    topic TEXT NOT NULL,
    type TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`)

const people: Person[] = [
  { id: "pm-alex", name: "Alex Morgan", email: "alex@aero.test", role: "pm" },
  { id: "anna", name: "Anna Weber", email: "anna@aero.test", role: "member" },
  { id: "leo", name: "Leo Martin", email: "leo@aero.test", role: "member" },
  { id: "priya", name: "Priya Shah", email: "priya@aero.test", role: "member" },
]
const insertPerson = db.prepare(
  "INSERT OR IGNORE INTO people (id, name, email, role) VALUES (?, ?, ?, ?)",
)
db.transaction(() => people.forEach((person) => insertPerson.run(...Object.values(person))))()

export const listPeople = () =>
  db.prepare("SELECT * FROM people ORDER BY role, name").all().map((row: any) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
  })) as Person[]

export function insertSignal(signal: Signal) {
  db.prepare(`
    INSERT OR IGNORE INTO signals
    (id, source, source_ref, occurred_at, participants, text, link)
    VALUES (@id, @source, @sourceRef, @occurredAt, @participants, @text, @link)
  `).run({ ...signal, participants: JSON.stringify(signal.participants) })
}

export const listSignals = (): Signal[] =>
  db.prepare("SELECT * FROM signals ORDER BY created_at DESC").all().map((row: any) => ({
    id: row.id,
    source: row.source,
    sourceRef: row.source_ref,
    occurredAt: row.occurred_at,
    participants: JSON.parse(row.participants),
    text: row.text,
    link: row.link,
  }))

export const listTasks = (): Task[] =>
  db.prepare(`
    SELECT tasks.*, people.name AS assignee_name
    FROM tasks LEFT JOIN people ON people.id = tasks.assignee_id
    ORDER BY tasks.created_at DESC
  `).all().map((row: any) => ({
    id: row.id,
    title: row.title,
    assigneeId: row.assignee_id,
    assigneeName: row.assignee_name,
    dueDate: row.due_date,
    estimateHours: row.estimate_hours,
    status: row.status,
    sourceSignalIds: JSON.parse(row.source_signal_ids),
    createdAt: row.created_at,
  }))

export const listProposals = (): Proposal[] =>
  db.prepare(`
    SELECT proposals.*, signals.source, signals.source_ref
    FROM proposals JOIN signals ON signals.id = proposals.signal_id
    ORDER BY proposals.created_at DESC
  `).all().map((row: any) => ({
    id: row.id,
    signalId: row.signal_id,
    source: row.source,
    sourceRef: row.source_ref,
    kind: row.kind,
    payload: JSON.parse(row.payload),
    quote: row.quote,
    matchedTaskId: row.matched_task_id,
    state: row.state,
    createdAt: row.created_at,
  }))

export function recordEvent(topic: string, type: string, data: unknown) {
  db.prepare(
    "INSERT INTO event_log (id, topic, type, data, created_at) VALUES (?, ?, ?, ?, ?)",
  ).run(randomUUID(), topic, type, JSON.stringify(data), new Date().toISOString())
}

export const listEvents = () =>
  db.prepare("SELECT * FROM event_log ORDER BY created_at DESC LIMIT 30").all().map((row: any) => ({
    id: row.id,
    topic: row.topic,
    type: row.type,
    data: JSON.parse(row.data),
    createdAt: row.created_at,
  }))
