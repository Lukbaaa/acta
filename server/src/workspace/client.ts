export interface ChatMessage {
  name: string
  senderEmail: string
  participantEmails: string[]
  text: string
  createTime: string
}

export interface EmailMessage {
  id: string
  historyId: number
  fromEmail: string
  toEmails: string[]
  subject: string
  body: string
  internalDate: string
}

export interface TranscriptEntry {
  id: string
  speakerName: string
  text: string
  startTime: string
}

export interface Transcript {
  name: string
  participantEmails: string[]
  endTime: string
  entries: TranscriptEntry[]
}

export interface WorkspaceClient {
  getMessage(name: string): Promise<ChatMessage>
  listHistory(startHistoryId: number): Promise<EmailMessage[]>
  listTranscriptEntries(name: string): Promise<Transcript>
}
