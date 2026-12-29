<script setup lang="ts">
import { computed } from "vue"
import { useI18n } from "vue-i18n"
import { daysUntil, formatDay, formatHours, initials, startOfToday } from "@/lib/format"
import type { Person, Task } from "@/types"

export type TimelineLane = { id: string; person?: Person; tasks: Task[]; planned?: number }

const props = defineProps<{ lanes: TimelineLane[]; clickable?: boolean }>()
const emit = defineEmits<{ open: [task: Task] }>()
const DAYS = 14
const { t, locale } = useI18n()
const withPeople = computed(() => props.lanes.some((lane) => lane.person))

const days = computed(() => {
  const today = startOfToday()
  return Array.from({ length: DAYS }, (_, index) => {
    const date = new Date(today)
    date.setDate(today.getDate() + index)
    return {
      key: date.toISOString(),
      weekday: date.toLocaleDateString(locale.value, { weekday: "short" }),
      day: date.getDate(),
      weekend: date.getDay() === 0 || date.getDay() === 6,
      today: index === 0,
    }
  })
})

function placement(task: Task) {
  if (!task.dueDate) return { gridColumn: "1 / 2" }
  const end = Math.min(Math.max(daysUntil(task.dueDate), 0), DAYS - 1)
  const span = Math.max(1, Math.ceil((task.estimateHours ?? 8) / 8))
  const start = Math.max(0, end - span + 1)
  return { gridColumn: `${start + 2} / ${end + 3}` }
}
const isLate = (task: Task) => !!task.dueDate && task.status !== "done" && daysUntil(task.dueDate) < 0
</script>

<template>
  <div class="timeline" :class="{ solo: !withPeople }">
    <div class="timeline-inner">
      <div class="tl-row tl-head">
        <div v-if="withPeople" class="tl-person">{{ t("board.people") }}</div>
        <div class="tl-grid">
          <div class="tl-day">{{ t("board.noDate") }}</div>
          <div v-for="day in days" :key="day.key" class="tl-day" :class="{ weekend: day.weekend, today: day.today }">
            {{ day.weekday }}
            <strong>{{ day.day }}</strong>
          </div>
        </div>
      </div>

      <div v-for="lane in lanes" :key="lane.id" class="tl-row">
        <div v-if="lane.person" class="tl-person">
          <span class="avatar">{{ initials(lane.person.name) }}</span>
          <div>
            <strong>{{ lane.person.name }}</strong>
            <span>{{ t("board.count", lane.tasks.length) }}</span>
            <span>{{ t("board.load", { hours: lane.planned ?? 0 }) }}</span>
          </div>
        </div>
        <div class="tl-lane">
          <div class="tl-bg" aria-hidden="true">
            <div class="nodate" />
            <div v-for="day in days" :key="day.key" :class="{ weekend: day.weekend, today: day.today }" />
          </div>
          <div class="tl-grid tl-items">
            <component
              :is="clickable ? 'button' : 'div'"
              v-for="task in lane.tasks"
              :key="task.id"
              class="bar"
              :class="[`st-${task.status}`, { late: isLate(task), 'is-done': task.status === 'done', clickable }]"
              :style="placement(task)"
              :title="`${task.title}, ${t(`status.${task.status}`)}`"
              @click="clickable && emit('open', task)"
            >
              <span class="bar-title">{{ task.title }}</span>
              <span class="bar-meta">
                <template v-if="isLate(task)">{{ t("board.overdue") }}, </template>
                {{ task.dueDate ? formatDay(task.dueDate, locale) : t("common.noDate") }},
                {{ task.estimateHours ? formatHours(task.estimateHours) : t("common.notEstimated") }}
              </span>
            </component>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
