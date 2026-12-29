# Acta

Acta is a local prototype for human-controlled AI project management. It turns
Google Workspace-style Meet, Chat and Gmail events into evidence-backed task
suggestions. The project manager reviews every suggestion, and the assignee
accepts the task and supplies the estimate.

## Run locally

```bash
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`. A Gemini key is optional. Without one, the server
uses a deterministic extractor for the included demo scenario. Add
`GEMINI_API_KEY` to `.env` to use Gemini structured output.

## Prototype boundaries

- The local event bus carries Pub/Sub-shaped messages.
- `FakeWorkspaceClient` mirrors the reads needed from Chat, Gmail and Meet.
- Replacing those two adapters connects the same ingestion pipeline to Google.
- Authentication, Google OAuth, subscription renewal and external task sync are
  intentionally outside the prototype.
