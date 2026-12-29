<script setup lang="ts">
import { computed } from "vue"
import { useI18n } from "vue-i18n"
import { daysUntil, formatDay, formatHours, relativeDay } from "@/lib/format"
import type { Task } from "@/types"

const props = defineProps<{ task: Task }>()
const { t, locale } = useI18n()
const late = computed(() =>
  !!props.task.dueDate && props.task.status !== "done" && daysUntil(props.task.dueDate) < 0,
)
</script>

<template>
  <article class="strip" :class="[`st-${task.status}`, { 'is-done': task.status === 'done' }]">
    <div>
      <p class="strip-title">{{ task.title }}</p>
      <p class="strip-sub">
        <span class="status-dot" :class="`st-${task.status}`" />
        {{ t(`status.${task.status}`) }}
      </p>
    </div>
    <div>
      <span class="strip-label">{{ t("common.due") }}</span>
      <span class="strip-value" :class="{ late }" :title="task.dueDate ? formatDay(task.dueDate, locale) : ''">
        {{ task.dueDate ? relativeDay(task.dueDate, locale) : t("common.noDate") }}
      </span>
    </div>
    <div>
      <span class="strip-label">{{ t("common.estimate") }}</span>
      <span class="strip-value">{{ task.estimateHours ? formatHours(task.estimateHours) : "–" }}</span>
    </div>
  </article>
</template>
