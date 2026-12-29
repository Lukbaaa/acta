export type Person = {
  id: string
  name: string
  email: string
  role: "pm" | "member"
}

export type Signal = {
  id: string
  source: "chat" | "gmail" | "meet"
  sourceRef: string
  occurredAt: string
  participants: string[]
  text: string
  link: string
}

export type Proposal = {
  id: string
  signalId: string
  source: Signal["source"]
  kind: "create" | "status" | "due"
  payload: {
    title?: string
    assigneeId?: string | null
    dueDate?: string | null
    status?: string | null
  }
  quote: string
  matchedTaskId: string | null
  state: "pending" | "accepted" | "rejected"
  createdAt: string
}

export type Task = {
  id: string
  title: string
  assigneeId: string | null
  assigneeName: string | null
  dueDate: string | null
  estimateHours: number | null
  status: "awaiting_assignee" | "active" | "blocked" | "done"
  sourceSignalIds: string[]
  createdAt: string
}

export type EventLog = {
  id: string
  topic: string
  type: string
  data: unknown
  createdAt: string
}

export type AppState = {
  people: Person[]
  signals: Signal[]
  proposals: Proposal[]
  tasks: Task[]
  events: EventLog[]
  scenario: { index: number; label: string }[]
  extractionMode: "gemini" | "local-demo"
}
