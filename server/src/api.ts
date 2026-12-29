import { Hono } from "hono"
import { cors } from "hono/cors"
import { z } from "zod"
import { listEvents, listPeople, listProposals, listSignals, listTasks } from "./db.js"
import { acceptProposal, acceptTask, rejectProposal, setTaskStatus } from "./extraction/apply.js"
import { resetDemo, runScenarioStep, scenarioSteps } from "./seed/scenario.js"
import { createChat, createEmail, createTranscript } from "./workspace/fake.js"

export const app = new Hono()
app.use("/api/*", cors())

app.onError((error, context) => {
  console.error(error)
  return context.json({ error: error.message }, 400)
})

app.get("/api/health", (context) =>
  context.json({ ok: true, extraction: process.env.GEMINI_API_KEY ? "gemini" : "local-demo" }),
)

app.get("/api/state", (context) => context.json({
  people: listPeople(),
  signals: listSignals(),
  proposals: listProposals(),
  tasks: listTasks(),
  events: listEvents(),
  scenario: scenarioSteps.map((step, index) => ({ index, label: step.label })),
  extractionMode: process.env.GEMINI_API_KEY ? "gemini" : "local-demo",
}))

const chatSchema = z.object({
  senderEmail: z.string().email(),
  participantEmails: z.array(z.string().email()).min(1),
  text: z.string().min(1),
})
app.post("/api/dev/chat", async (context) => {
  const input = chatSchema.parse(await context.req.json())
  return context.json(await createChat(input), 201)
})

const emailSchema = z.object({
  fromEmail: z.string().email(),
  toEmails: z.array(z.string().email()).min(1),
  subject: z.string().min(1),
  body: z.string().min(1),
})
app.post("/api/dev/email", async (context) => {
  const input = emailSchema.parse(await context.req.json())
  return context.json(await createEmail(input), 201)
})

const transcriptSchema = z.object({
  participantEmails: z.array(z.string().email()).min(1),
  transcript: z.string().min(1),
})
app.post("/api/dev/transcript", async (context) => {
  const input = transcriptSchema.parse(await context.req.json())
  const lines = input.transcript.split("\n").filter(Boolean).map((line) => {
    const separator = line.indexOf(":")
    if (separator < 1) throw new Error(`Transcript line needs "Name: sentence": ${line}`)
    return { speakerName: line.slice(0, separator).trim(), text: line.slice(separator + 1).trim() }
  })
  return context.json(await createTranscript({ participantEmails: input.participantEmails, lines }), 201)
})

app.post("/api/proposals/:id/accept", async (context) => {
  const payload = await context.req.json().catch(() => ({}))
  acceptProposal(context.req.param("id"), payload)
  return context.json({ ok: true })
})

app.post("/api/proposals/:id/reject", (context) => {
  rejectProposal(context.req.param("id"))
  return context.json({ ok: true })
})

app.post("/api/tasks/:id/accept", async (context) => {
  const input = z.object({
    personId: z.string(),
    estimateHours: z.number().positive().max(1000),
  }).parse(await context.req.json())
  acceptTask(context.req.param("id"), input.personId, input.estimateHours)
  return context.json({ ok: true })
})

app.post("/api/tasks/:id/status", async (context) => {
  const input = z.object({
    personId: z.string(),
    status: z.enum(["active", "blocked", "done"]),
  }).parse(await context.req.json())
  setTaskStatus(context.req.param("id"), input.personId, input.status)
  return context.json({ ok: true })
})

app.post("/api/scenario/:index", async (context) => {
  return context.json(await runScenarioStep(Number(context.req.param("index"))))
})

app.post("/api/reset", (context) => {
  resetDemo()
  return context.json({ ok: true })
})
