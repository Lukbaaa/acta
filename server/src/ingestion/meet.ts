import { createHash } from "node:crypto"
import { decodeMessage } from "../bus/pubsub.js"
import type { PubSubMessage } from "../types.js"
import type { WorkspaceClient } from "../workspace/client.js"
import { processSignal } from "./process.js"

export const meetHandler = (workspace: WorkspaceClient) => async (event: PubSubMessage) => {
  const data = decodeMessage<{ transcript: { name: string } }>(event)
  const transcript = await workspace.listTranscriptEntries(data.transcript.name)
  await processSignal({
    id: createHash("sha1").update(transcript.name).digest("hex"),
    source: "meet",
    sourceRef: transcript.name,
    occurredAt: transcript.endTime,
    participants: transcript.participantEmails,
    text: transcript.entries.map((entry) => `${entry.speakerName}: ${entry.text}`).join("\n"),
    link: `https://meet.google.com/${transcript.name}`,
  })
}
