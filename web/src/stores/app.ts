import { defineStore } from "pinia"
import type { AppState } from "@/types"

const emptyState: AppState = {
  people: [],
  signals: [],
  proposals: [],
  tasks: [],
  events: [],
  scenario: [],
  extractionMode: "local-demo",
}

let noticeTimer: number | undefined

export const useAppStore = defineStore("app", {
  state: () => ({
    data: emptyState,
    selectedPersonId: localStorage.getItem("person") ?? "pm-alex",
    scenarioIndex: Number(localStorage.getItem("scenario") ?? 0),
    loading: false,
    error: "",
    notice: "",
  }),
  getters: {
    selectedPerson: (state) =>
      state.data.people.find((person) => person.id === state.selectedPersonId),
    pendingProposals: (state) =>
      state.data.proposals.filter((proposal) => proposal.state === "pending"),
    awaitingForSelected: (state) =>
      state.data.tasks.filter(
        (task) => task.assigneeId === state.selectedPersonId && task.status === "awaiting_assignee",
      ),
    members: (state) => state.data.people.filter((person) => person.role === "member"),
  },
  actions: {
    async refresh() {
      try {
        const response = await fetch("/api/state")
        if (!response.ok) throw new Error("The Acta server is not reachable. Start it with npm run dev.")
        this.data = await response.json()
        this.error = ""
      } catch (error) {
        this.error = error instanceof Error ? error.message : String(error)
      }
    },
    selectPerson(id: string) {
      this.selectedPersonId = id
      localStorage.setItem("person", id)
    },
    setScenarioIndex(index: number) {
      this.scenarioIndex = index
      localStorage.setItem("scenario", String(index))
    },
    flash(message: string) {
      this.notice = message
      window.clearTimeout(noticeTimer)
      noticeTimer = window.setTimeout(() => (this.notice = ""), 3200)
    },
    async post(path: string, body?: unknown) {
      this.loading = true
      this.error = ""
      try {
        const response = await fetch(path, {
          method: "POST",
          headers: body ? { "Content-Type": "application/json" } : undefined,
          body: body ? JSON.stringify(body) : undefined,
        })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error ?? "The action failed")
        await this.refresh()
        return result
      } catch (error) {
        this.error = error instanceof Error ? error.message : String(error)
        throw error
      } finally {
        this.loading = false
      }
    },
  },
})
