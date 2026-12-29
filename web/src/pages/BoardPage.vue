<script setup lang="ts">
import { computed } from "vue"
import { useI18n } from "vue-i18n"
import { useAppStore } from "@/stores/app"
import { daysUntil } from "@/lib/format"
import TaskTimeline from "@/components/TaskTimeline.vue"

const store = useAppStore()
const { t } = useI18n()

const open = computed(() => store.data.tasks.filter((task) => task.status !== "done"))
const summary = computed(() => ({
  open: open.value.length,
  dueWeek: open.value.filter((task) => task.dueDate && daysUntil(task.dueDate) <= 7).length,
  blocked: open.value.filter((task) => task.status === "blocked").length,
  awaiting: open.value.filter((task) => task.status === "awaiting_assignee").length,
  planned: open.value.reduce((sum, task) => sum + (task.estimateHours ?? 0), 0),
}))

const lanes = computed(() =>
  store.members.map((person) => {
    const tasks = store.data.tasks.filter((task) => task.assigneeId === person.id)
    return {
      id: person.id,
      person,
      tasks,
      planned: tasks.filter((task) => task.status !== "done").reduce((sum, task) => sum + (task.estimateHours ?? 0), 0),
    }
  }),
)
</script>

<template>
  <section class="page">
    <header class="page-head">
      <div>
        <h1>{{ t("board.title") }}</h1>
        <p>{{ t("board.intro") }}</p>
      </div>
      <div class="legend">
        <span v-for="status in ['awaiting_assignee', 'active', 'blocked', 'done']" :key="status">
          <i class="status-dot" :class="`st-${status}`" /> {{ t(`status.${status}`) }}
        </span>
      </div>
    </header>

    <div class="summary">
      <span class="summary-item"><strong>{{ summary.open }}</strong> {{ t("board.open") }}</span>
      <span class="summary-item"><strong>{{ summary.dueWeek }}</strong> {{ t("board.dueWeek") }}</span>
      <span class="summary-item" :class="{ alert: summary.blocked }"><strong>{{ summary.blocked }}</strong> {{ t("board.blocked") }}</span>
      <span class="summary-item"><strong>{{ summary.awaiting }}</strong> {{ t("board.awaiting") }}</span>
      <span class="summary-item"><strong>{{ summary.planned }}</strong> {{ t("board.planned") }}</span>
    </div>

    <TaskTimeline :lanes="lanes" />
  </section>
</template>
