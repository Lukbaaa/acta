import { randomUUID } from "node:crypto"
import { bus, encodeMessage } from "../bus/pubsub.js"
import { db } from "../db.js"
import type {
  ChatMessage,
  EmailMessage,
  Transcript,
  TranscriptEntry,
  WorkspaceClient,
} from "./client.js"

export const TOPICS = {
  chat: "workspace-chat-events",
  gmail: "gmail-history-events",
  meet: "workspace-meet-events",
} as const

export class FakeWorkspaceClient implements WorkspaceClient {
  async getMessage(name: string): Promise<ChatMessage> {
    const row = db.prepare("SELECT * FROM ws_chat_messages WHERE name = ?").get(name) as any
    if (!row) throw new Error(`Chat message ${name} was not found`)
    return {
      name: row.name,
      senderEmail: row.sender_email,
      participantEmails: JSON.parse(row.participant_emails),
      text: row.text,
      createTime: row.create_time,
    }
  }

  async listHistory(startHistoryId: number): Promise<EmailMessage[]> {
    return db.prepare(
      "SELECT * FROM ws_emails WHERE history_id >= ? ORDER BY history_id",
    ).all(startHistoryId).map((row: any) => ({
      id: row.id,
      historyId: row.history_id,
      fromEmail: row.from_email,
      toEmails: JSON.parse(row.to_emails),
      subject: row.subject,
      body: row.body,
      internalDate: row.internal_date,
    }))
  }

  async listTranscriptEntries(name: string): Promise<Transcript> {
    const transcript = db.prepare("SELECT * FROM ws_transcripts WHERE name = ?").get(name) as any
    if (!transcript) throw new Error(`Transcript ${name} was not found`)
    const entries = db.prepare(
      "SELECT * FROM ws_transcript_entries WHERE transcript_name = ? ORDER BY position",
    ).all(name).map((row: any) => ({
      id: row.id,
      speakerName: row.speaker_name,
      text: row.text,
      startTime: row.start_time,
    })) as TranscriptEntry[]
    return {
      name,
      participantEmails: JSON.parse(transcript.participant_emails),
      endTime: transcript.end_time,
      entries,
    }
  }
}

export const workspace = new FakeWorkspaceClient()

export async function createChat(input: {
  senderEmail: string
  participantEmails: string[]
  text: string
}) {
  const name = `spaces/demo/messages/${randomUUID()}`
  const createTime = new Date().toISOString()
  db.prepare(`
    INSERT INTO ws_chat_messages
    (name, sender_email, participant_emails, text, create_time)
    VALUES (?, ?, ?, ?, ?)
  `).run(name, input.senderEmail, JSON.stringify(input.participantEmails), input.text, createTime)
  const message = await workspace.getMessage(name)
  await bus.publish(
    TOPICS.chat,
    encodeMessage(
      { message },
      { "ce-type": "google.workspace.chat.message.v1.created", "ce-subject": name },
    ),
  )
  return message
}

export async function createEmail(input: {
  fromEmail: string
  toEmails: string[]
  subject: string
  body: string
}) {
  const id = randomUUID()
  const historyId = Number(
    (db.prepare("SELECT COALESCE(MAX(history_id), 1000) + 1 AS id FROM ws_emails").get() as any).id,
  )
  const internalDate = new Date().toISOString()
  db.prepare(`
    INSERT INTO ws_emails
    (id, history_id, from_email, to_emails, subject, body, internal_date)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    historyId,
    input.fromEmail,
    JSON.stringify(input.toEmails),
    input.subject,
    input.body,
    internalDate,
  )
  await bus.publish(
    TOPICS.gmail,
    encodeMessage({ emailAddress: "acta@aero.test", historyId: String(historyId) }),
  )
  return (await workspace.listHistory(historyId))[0]
}

export async function createTranscript(input: {
  participantEmails: string[]
  lines: { speakerName: string; text: string }[]
}) {
  const recordId = randomUUID()
  const name = `conferenceRecords/${recordId}/transcripts/${randomUUID()}`
  const endTime = new Date().toISOString()
  db.prepare(
    "INSERT INTO ws_transcripts (name, participant_emails, end_time) VALUES (?, ?, ?)",
  ).run(name, JSON.stringify(input.participantEmails), endTime)
  const insert = db.prepare(`
    INSERT INTO ws_transcript_entries
    (id, transcript_name, speaker_name, text, start_time, position)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  db.transaction(() => {
    input.lines.forEach((line, index) => {
      insert.run(
        randomUUID(),
        name,
        line.speakerName,
        line.text,
        new Date(Date.now() + index * 1000).toISOString(),
        index,
      )
    })
  })()
  await bus.publish(
    TOPICS.meet,
    encodeMessage(
      { transcript: { name } },
      { "ce-type": "google.workspace.meet.transcript.v2.fileGenerated", "ce-subject": name },
    ),
  )
  return workspace.listTranscriptEntries(name)
}
