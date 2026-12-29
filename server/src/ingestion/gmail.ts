import { createHash } from "node:crypto"
import { decodeMessage } from "../bus/pubsub.js"
import type { PubSubMessage } from "../types.js"
import type { WorkspaceClient } from "../workspace/client.js"
import { processSignal } from "./process.js"

export const gmailHandler = (workspace: WorkspaceClient) => async (event: PubSubMessage) => {
  const data = decodeMessage<{ emailAddress: string; historyId: string }>(event)
  const emails = await workspace.listHistory(Number(data.historyId))
  for (const email of emails) {
    await processSignal({
      id: createHash("sha1").update(`gmail:${email.id}`).digest("hex"),
      source: "gmail",
      sourceRef: email.id,
      occurredAt: email.internalDate,
      participants: [email.fromEmail, ...email.toEmails],
      text: `Subject: ${email.subject}\n${email.body}`,
      link: `https://mail.google.com/mail/u/0/#all/${email.id}`,
    })
  }
}
