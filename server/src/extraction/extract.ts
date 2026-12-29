import { GoogleGenAI, Type } from "@google/genai"
import { z } from "zod"
import { listPeople, listProposals, listTasks } from "../db.js"
import type { ProposalKind, ProposalPayload, Signal, TaskStatus } from "../types.js"

const extractionSchema = z.array(z.object({
  kind: z.enum(["create", "status", "due"]),
  title: z.string().optional(),
  assigneeId: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  status: z.enum(["awaiting_assignee", "active", "blocked", "done"]).nullable().optional(),
  quote: z.string(),
  matchedTaskId: z.string().nullable().optional(),
}))

export type ExtractedProposal = {
  kind: ProposalKind
  payload: ProposalPayload
  quote: string
  matchedTaskId: string | null
}

function normalize(items: z.infer<typeof extractionSchema>): ExtractedProposal[] {
  return items.map((item) => ({
    kind: item.kind,
    payload: {
      title: item.title,
      assigneeId: item.assigneeId,
      dueDate: item.dueDate,
      status: item.status as TaskStatus | null | undefined,
    },
    quote: item.quote,
    matchedTaskId: item.matchedTaskId ?? null,
  }))
}

export async function extractProposals(signal: Signal): Promise<ExtractedProposal[]> {
  const people = listPeople()
  const tasks = listTasks().filter((task) => task.status !== "done")
  const pending = listProposals().filter((proposal) => proposal.state === "pending")
  if (!process.env.GEMINI_API_KEY) return localDemoExtraction(signal, tasks, pending)

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  const prompt = `You support a project manager but never make decisions for them.
Extract only explicit task commitments, deadline changes and status changes.
Every item must include an exact quote copied from the source.
Use ISO YYYY-MM-DD dates. Today is ${new Date().toISOString().slice(0, 10)}.
For updates, match an existing task when meaning is clearly the same.

Team:
${JSON.stringify(people)}

Open tasks:
${JSON.stringify(tasks)}

Pending suggestions (do not repeat the same commitment):
${JSON.stringify(pending)}

Source (${signal.source}):
${signal.text}`
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          required: ["kind", "quote"],
          properties: {
            kind: { type: Type.STRING, enum: ["create", "status", "due"] },
            title: { type: Type.STRING },
            assigneeId: { type: Type.STRING, nullable: true },
            dueDate: { type: Type.STRING, nullable: true },
            status: {
              type: Type.STRING,
              enum: ["awaiting_assignee", "active", "blocked", "done"],
              nullable: true,
            },
            quote: { type: Type.STRING },
            matchedTaskId: { type: Type.STRING, nullable: true },
          },
        },
      },
    },
  })
  return normalize(extractionSchema.parse(JSON.parse(response.text ?? "[]")))
}

function localDemoExtraction(
  signal: Signal,
  tasks: ReturnType<typeof listTasks>,
  pending: ReturnType<typeof listProposals>,
): ExtractedProposal[] {
  const actionableLines = signal.text.split("\n").filter((line) =>
    /\b(can you|could you|please|will you|action item)\b/i.test(line),
  )
  if (actionableLines.length > 1) {
    return actionableLines.flatMap((line) =>
      localDemoExtraction({ ...signal, text: line }, tasks, pending),
    )
  }
  const lower = signal.text.toLowerCase()
  const people = listPeople()
  const assignee = people.find((person) => lower.includes(person.name.split(" ")[0]!.toLowerCase()))
  const matched = tasks.find((task) => {
    const words = task.title.toLowerCase().split(/\W+/).filter((word) => word.length > 4)
    return words.some((word) => lower.includes(word))
  })
  const pendingMatch = pending.find((proposal) => {
    const words = (proposal.payload.title ?? "").toLowerCase().split(/\W+/).filter((word) => word.length > 4)
    return words.some((word) => lower.includes(word))
  })
  const dueDate = inferDate(lower)
  const quote = signal.text.split("\n").find((line) =>
    /can you|please|will slip|blocked|finished|done|complete|by (friday|monday)/i.test(line),
  )?.replace(/^[^:]+:\s*/, "") ?? signal.text.slice(0, 240)

  if (matched && /\b(done|finished|complete|completed)\b/.test(lower)) {
    return [{
      kind: "status",
      payload: { status: "done" },
      quote,
      matchedTaskId: matched.id,
    }]
  }
  if (matched && /\b(blocked|waiting on|cannot continue)\b/.test(lower)) {
    return [{
      kind: "status",
      payload: { status: "blocked" },
      quote,
      matchedTaskId: matched.id,
    }]
  }
  if (matched && dueDate && /\b(slip|move|instead|rather|new deadline)\b/.test(lower)) {
    return [{
      kind: "due",
      payload: { dueDate },
      quote,
      matchedTaskId: matched.id,
    }]
  }
  if (matched) return []
  if (!/\b(can you|could you|please|will you|i(?:'ll| will)|take care|action item)\b/.test(lower)) {
    return []
  }
  if (pendingMatch) return []
  const title = quote
    .replace(/^[^,]+,\s*/, "")
    .replace(/^(can|could|will) you\s+/i, "")
    .replace(/^please\s+/i, "")
    .replace(/\s+by\s+(friday|monday|tuesday|wednesday|thursday|\d{4}-\d{2}-\d{2}).*$/i, "")
    .replace(/[?.]+$/, "")
  return [{
    kind: "create",
    payload: { title, assigneeId: assignee?.id ?? null, dueDate, status: null },
    quote,
    matchedTaskId: null,
  }]
}

function inferDate(text: string) {
  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/)?.[1]
  if (iso) return iso
  const day = text.match(/\b(monday|tuesday|wednesday|thursday|friday)\b/)?.[1]
  if (!day) return null
  const targets = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]
  const target = targets.indexOf(day)
  const date = new Date()
  const delta = (target - date.getDay() + 7) % 7 || 7
  date.setDate(date.getDate() + delta)
  return date.toISOString().slice(0, 10)
}
