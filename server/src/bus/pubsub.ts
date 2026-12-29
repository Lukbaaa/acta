import type { PubSubMessage } from "../types.js"
import { recordEvent } from "../db.js"

type Handler = (message: PubSubMessage) => Promise<void>

export class PubSubBus {
  private readonly subscriptions = new Map<string, Handler[]>()

  subscribe(topic: string, handler: Handler) {
    const handlers = this.subscriptions.get(topic) ?? []
    handlers.push(handler)
    this.subscriptions.set(topic, handlers)
  }

  async publish(topic: string, message: PubSubMessage) {
    const decoded = JSON.parse(Buffer.from(message.data, "base64").toString("utf8"))
    recordEvent(topic, message.attributes["ce-type"] ?? "gmail.history", decoded)
    await Promise.all((this.subscriptions.get(topic) ?? []).map((handler) => handler(message)))
  }
}

export const encodeMessage = (
  data: unknown,
  attributes: Record<string, string> = {},
): PubSubMessage => ({
  data: Buffer.from(JSON.stringify(data), "utf8").toString("base64"),
  attributes,
})

export const decodeMessage = <T>(message: PubSubMessage): T =>
  JSON.parse(Buffer.from(message.data, "base64").toString("utf8")) as T

export const bus = new PubSubBus()
