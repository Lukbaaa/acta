import { randomUUID } from "node:crypto"
import { db, insertSignal } from "../db.js"
import { extractProposals } from "../extraction/extract.js"
import type { Signal } from "../types.js"

export async function processSignal(signal: Signal) {
  insertSignal(signal)
  const exists = db.prepare("SELECT COUNT(*) AS count FROM proposals WHERE signal_id = ?")
    .get(signal.id) as { count: number }
  if (exists.count > 0) return
  const proposals = await extractProposals(signal)
  const insert = db.prepare(`
    INSERT INTO proposals
    (id, signal_id, kind, payload, quote, matched_task_id, state, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
  `)
  db.transaction(() => {
    for (const proposal of proposals) {
      insert.run(
        randomUUID(),
        signal.id,
        proposal.kind,
        JSON.stringify(proposal.payload),
        proposal.quote,
        proposal.matchedTaskId,
        new Date().toISOString(),
      )
    }
  })()
}
