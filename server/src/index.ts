import "dotenv/config"
import { serve } from "@hono/node-server"
import { app } from "./api.js"
import { bus } from "./bus/pubsub.js"
import { chatHandler } from "./ingestion/chat.js"
import { gmailHandler } from "./ingestion/gmail.js"
import { meetHandler } from "./ingestion/meet.js"
import { TOPICS, workspace } from "./workspace/fake.js"

bus.subscribe(TOPICS.chat, chatHandler(workspace))
bus.subscribe(TOPICS.gmail, gmailHandler(workspace))
bus.subscribe(TOPICS.meet, meetHandler(workspace))

const port = Number(process.env.PORT ?? 3001)
serve({ fetch: app.fetch, port }, () => {
  console.log(`Acta API running at http://localhost:${port}`)
  console.log(`Extraction mode: ${process.env.GEMINI_API_KEY ? "Gemini" : "local demo fallback"}`)
})
