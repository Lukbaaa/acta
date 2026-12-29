import { createHash } from "node:crypto"
import { decodeMessage } from "../bus/pubsub.js"
import type { PubSubMessage } from "../types.js"
import type { WorkspaceClient } from "../workspace/client.js"
import { processSignal } from "./process.js"

export const chatHandler = (workspace: WorkspaceClient) => async (event: PubSubMessage) => {
  const data = decodeMessage<{ message: { name: string } }>(event)
  const message = await workspace.getMessage(data.message.name)
  await processSignal({
    id: createHash("sha1").update(message.name).digest("hex"),
    source: "chat",
    sourceRef: message.name,
    occurredAt: message.createTime,
    participants: [message.senderEmail, ...message.participantEmails],
    text: message.text,
    link: `https://chat.google.com/${message.name}`,
  })
}
