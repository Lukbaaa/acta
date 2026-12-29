import { randomUUID } from "node:crypto"
import { db } from "../db.js"
import type { ProposalPayload } from "../types.js"

export function acceptProposal(id: string, editedPayload?: ProposalPayload) {
  const proposal = db.prepare("SELECT * FROM proposals WHERE id = ?").get(id) as any
  if (!proposal || proposal.state !== "pending") throw new Error("Proposal is no longer pending")
  const payload = { ...JSON.parse(proposal.payload), ...editedPayload } as ProposalPayload

  db.transaction(() => {
    if (proposal.kind === "create") {
      if (!payload.title) throw new Error("A task title is required")
      db.prepare(`
        INSERT INTO tasks
        (id, title, assignee_id, due_date, estimate_hours, status, source_signal_ids, created_at)
        VALUES (?, ?, ?, ?, NULL, 'awaiting_assignee', ?, ?)
      `).run(
        randomUUID(),
        payload.title,
        payload.assigneeId ?? null,
        payload.dueDate ?? null,
        JSON.stringify([proposal.signal_id]),
        new Date().toISOString(),
      )
    } else {
      if (!proposal.matched_task_id) throw new Error("The update has no matching task")
      const task = db.prepare("SELECT * FROM tasks WHERE id = ?").get(proposal.matched_task_id) as any
      if (!task) throw new Error("The matching task was not found")
      const sources = Array.from(new Set([...JSON.parse(task.source_signal_ids), proposal.signal_id]))
      db.prepare(`
        UPDATE tasks SET
          due_date = COALESCE(?, due_date),
          status = COALESCE(?, status),
          source_signal_ids = ?
        WHERE id = ?
      `).run(
        payload.dueDate ?? null,
        payload.status ?? null,
        JSON.stringify(sources),
        proposal.matched_task_id,
      )
    }
    db.prepare("UPDATE proposals SET state = 'accepted', payload = ? WHERE id = ?")
      .run(JSON.stringify(payload), id)
  })()
}

export function rejectProposal(id: string) {
  db.prepare("UPDATE proposals SET state = 'rejected' WHERE id = ? AND state = 'pending'").run(id)
}

export function acceptTask(id: string, personId: string, estimateHours: number) {
  const result = db.prepare(`
    UPDATE tasks SET estimate_hours = ?, status = 'active'
    WHERE id = ? AND assignee_id = ? AND status = 'awaiting_assignee'
  `).run(estimateHours, id, personId)
  if (result.changes === 0) throw new Error("Task cannot be accepted by this person")
}

export function setTaskStatus(id: string, personId: string, status: "active" | "blocked" | "done") {
  const result = db.prepare(`
    UPDATE tasks SET status = ?
    WHERE id = ? AND assignee_id = ? AND status != 'awaiting_assignee'
  `).run(status, id, personId)
  if (result.changes === 0) throw new Error("Task status cannot be changed by this person")
}
