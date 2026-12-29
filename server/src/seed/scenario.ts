import { db } from "../db.js"
import { createChat, createEmail, createTranscript } from "../workspace/fake.js"

export const scenarioSteps = [
  {
    label: "Kick-off meeting",
    run: () => createTranscript({
      participantEmails: ["alex@aero.test", "anna@aero.test", "leo@aero.test"],
      lines: [
        { speakerName: "Alex Morgan", text: "We need the wing load review ready for the design gate." },
        { speakerName: "Alex Morgan", text: "Anna, can you update the load analysis by Friday?" },
        { speakerName: "Anna Weber", text: "Yes, I will take care of it." },
        { speakerName: "Alex Morgan", text: "Leo, please prepare the supplier risk summary by Monday." },
      ],
    }),
  },
  {
    label: "Follow-up email",
    run: () => createEmail({
      fromEmail: "alex@aero.test",
      toEmails: ["anna@aero.test", "leo@aero.test"],
      subject: "Actions from the design gate meeting",
      body: "Anna, please update the load analysis by Friday. Leo owns the supplier risk summary.",
    }),
  },
  {
    label: "Schedule update",
    run: () => createChat({
      senderEmail: "anna@aero.test",
      participantEmails: ["alex@aero.test"],
      text: "The load analysis will slip to Monday because the latest input arrived late.",
    }),
  },
  {
    label: "Systems meeting",
    run: () => createTranscript({
      participantEmails: ["alex@aero.test", "priya@aero.test"],
      lines: [
        { speakerName: "Priya Shah", text: "The interface list is now stable." },
        { speakerName: "Alex Morgan", text: "Priya, could you validate the interface matrix by Thursday?" },
      ],
    }),
  },
  {
    label: "Blocked update",
    run: () => createEmail({
      fromEmail: "leo@aero.test",
      toEmails: ["alex@aero.test"],
      subject: "Supplier risk summary",
      body: "The supplier risk summary is blocked while we wait for the procurement figures.",
    }),
  },
  {
    label: "Completion update",
    run: () => createEmail({
      fromEmail: "anna@aero.test",
      toEmails: ["alex@aero.test"],
      subject: "Load analysis ready",
      body: "The load analysis is finished and ready for review.",
    }),
  },
]

export async function runScenarioStep(index: number) {
  const step = scenarioSteps[index]
  if (!step) throw new Error("Scenario step does not exist")
  await step.run()
  return { index, label: step.label, total: scenarioSteps.length }
}

export function resetDemo() {
  db.exec(`
    DELETE FROM proposals;
    DELETE FROM tasks;
    DELETE FROM signals;
    DELETE FROM event_log;
    DELETE FROM ws_transcript_entries;
    DELETE FROM ws_transcripts;
    DELETE FROM ws_emails;
    DELETE FROM ws_chat_messages;
  `)
}
