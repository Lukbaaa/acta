export type Source = "chat" | "gmail" | "meet"
export type ProposalKind = "create" | "status" | "due"
export type ProposalState = "pending" | "accepted" | "rejected"
export type TaskStatus = "awaiting_assignee" | "active" | "blocked" | "done"

export interface Person {
  id: string
  name: string
  email: string
  role: "pm" | "member"
}

export interface PubSubMessage {
  data: string
  attributes: Record<string, string>
}

export interface Signal {
  id: string
  source: Source
  sourceRef: string
  occurredAt: string
  participants: string[]
  text: string
  link: string
}

export interface ProposalPayload {
  title?: string
  assigneeId?: string | null
  dueDate?: string | null
  status?: TaskStatus | null
}

export interface Proposal {
  id: string
  signalId: string
  source: Source
  sourceRef: string
  kind: ProposalKind
  payload: ProposalPayload
  quote: string
  matchedTaskId: string | null
  state: ProposalState
  createdAt: string
}

export interface Task {
  id: string
  title: string
  assigneeId: string | null
  assigneeName: string | null
  dueDate: string | null
  estimateHours: number | null
  status: TaskStatus
  sourceSignalIds: string[]
  createdAt: string
}

export interface EventLog {
  id: string
  topic: string
  type: string
  createdAt: string
  data: unknown
}
