<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue"
import { useI18n } from "vue-i18n"
import { CalendarDays, CalendarRange, Check, Inbox, List } from "lucide-vue-next"
import { useAppStore } from "@/stores/app"
import { formatDay, formatHours, relativeDay, relativeTime } from "@/lib/format"
import AppButton from "@/components/ui/AppButton.vue"
import SourceIcon from "@/components/SourceIcon.vue"
import TaskStrip from "@/components/TaskStrip.vue"
import TaskTimeline from "@/components/TaskTimeline.vue"
import TaskDrawer from "@/components/TaskDrawer.vue"
import type { Task } from "@/types"

type View = "stack" | "calendar"

const store = useAppStore()
const { t, locale } = useI18n()
const presets = [2, 4, 8, 16, 40]
const estimates = reactive<Record<string, number | undefined>>({})
const selectedId = ref<string | null>(null)
const openId = ref<string | null>(null)
const view = ref<View>(localStorage.getItem("tasksView") === "calendar" ? "calendar" : "stack")

function setView(value: View) {
  view.value = value
  localStorage.setItem("tasksView", value)
}

const byDue = (a: Task, b: Task) =>
  (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || a.createdAt.localeCompare(b.createdAt)

const mine = computed(() => store.data.tasks.filter((task) => task.assigneeId === store.selectedPersonId))
const incoming = computed(() =>
  mine.value.filter((task) => task.status === "awaiting_assignee").sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
)
const active = computed(() => mine.value.filter((task) => task.status === "active").sort(byDue))
const closed = computed(() => mine.value.filter((task) => task.status === "blocked" || task.status === "done").sort(byDue))
const selected = computed(() =>
  incoming.value.find((task) => task.id === selectedId.value) ?? incoming.value[0] ?? null,
)

function origin(task: Task) {
  const proposal = store.data.proposals.find((item) =>
    item.state === "accepted" && item.kind === "create" && item.signalId === task.sourceSignalIds[0],
  )
  return proposal ? { source: proposal.source, quote: proposal.quote } : null
}

async function confirm(task: Task) {
  const hours = estimates[task.id]
  if (!hours || store.loading) return
  const index = incoming.value.indexOf(task)
  await store.post(`/api/tasks/${task.id}/accept`, { personId: store.selectedPersonId, estimateHours: hours })
  store.flash(t("tasks.confirmed", { hours: formatHours(hours) }))
  selectedId.value = incoming.value[index]?.id ?? incoming.value[index - 1]?.id ?? null
}

function move(step: number) {
  const index = selected.value ? incoming.value.indexOf(selected.value) : -1
  const next = incoming.value[Math.min(Math.max(index + step, 0), incoming.value.length - 1)]
  if (next) selectedId.value = next.id
}

function onKey(event: KeyboardEvent) {
  const target = event.target as HTMLElement
  if (event.metaKey || event.ctrlKey || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return
  const task = selected.value
  if (!task || openId.value) return
  const preset = presets[Number(event.key) - 1]
  if (event.key === "j" || event.key === "ArrowDown") move(1)
  else if (event.key === "k" || event.key === "ArrowUp") move(-1)
  else if (preset) estimates[task.id] = preset
  else if (event.key === "Enter" && target.tagName !== "BUTTON") confirm(task)
  else return
  event.preventDefault()
}
onMounted(() => window.addEventListener("keydown", onKey))
onBeforeUnmount(() => window.removeEventListener("keydown", onKey))
</script>

<template>
  <section class="page">
    <div class="workspace">
      <div class="workspace-main">
        <header class="view-bar">
          <h1>{{ t("tasks.title") }}</h1>
          <div v-if="view === 'calendar'" class="legend">
            <span v-for="status in ['active', 'blocked', 'done']" :key="status">
              <i class="status-dot" :class="`st-${status}`" /> {{ t(`status.${status}`) }}
            </span>
          </div>
          <div class="seg view-switch" role="group" :aria-label="t('tasks.view')">
            <button :class="{ on: view === 'stack' }" :aria-pressed="view === 'stack'" @click="setView('stack')">
              <List :size="15" /> {{ t("tasks.viewStack") }}
            </button>
            <button :class="{ on: view === 'calendar' }" :aria-pressed="view === 'calendar'" @click="setView('calendar')">
              <CalendarRange :size="15" /> {{ t("tasks.viewCalendar") }}
            </button>
          </div>
        </header>

        <TaskTimeline
          v-if="view === 'calendar'"
          clickable
          :lanes="[{ id: 'mine', tasks: [...active, ...closed] }]"
          @open="openId = $event.id"
        />

        <template v-else>
          <section class="section">
            <div class="section-head">
              <h2>{{ t("tasks.inProgress") }}</h2>
              <span v-if="active.length" class="count">{{ active.length }}</span>
            </div>
            <div v-if="active.length" class="stack">
              <button v-for="task in active" :key="task.id" class="strip-button" @click="openId = task.id">
                <TaskStrip :task="task" />
              </button>
            </div>
            <p v-else class="quiet">{{ t("tasks.noneOther") }}</p>
          </section>

          <section v-if="closed.length" class="section">
            <div class="section-head"><h2>{{ t("tasks.closed") }}</h2></div>
            <div class="stack">
              <button v-for="task in closed" :key="task.id" class="strip-button" @click="openId = task.id">
                <TaskStrip :task="task" />
              </button>
            </div>
          </section>
        </template>
      </div>

      <aside class="tray" aria-labelledby="tray-title">
        <div class="tray-head">
          <h2 id="tray-title">{{ t("tasks.incoming") }}</h2>
          <span v-if="incoming.length" class="count hot">{{ incoming.length }}</span>
        </div>

        <ul v-if="incoming.length" class="tray-list">
          <li v-for="task in incoming" :key="task.id">
            <article class="tray-item" :class="{ open: task.id === selected?.id }">
              <button
                class="tray-row"
                :aria-expanded="task.id === selected?.id"
                @click="selectedId = task.id"
              >
                <span class="tray-row-top">
                  <span v-if="origin(task)" class="tray-source">
                    <SourceIcon :source="origin(task)!.source" :size="13" />
                    {{ t(`source.${origin(task)!.source}`) }}
                  </span>
                  <span class="time">{{ relativeTime(task.createdAt, locale) }}</span>
                </span>
                <span class="tray-title">{{ task.title }}</span>
                <span class="tray-meta">
                  <CalendarDays :size="13" />
                  <span :title="task.dueDate ? formatDay(task.dueDate, locale) : ''">
                    {{ task.dueDate ? relativeDay(task.dueDate, locale) : t("common.noDate") }}
                  </span>
                </span>
              </button>

              <div v-if="task.id === selected?.id" class="tray-body">
                <p v-if="origin(task)" class="confirm-quote">{{ origin(task)!.quote }}</p>
                <span class="estimate-label">{{ t("tasks.estimate") }}</span>
                <div class="chips" role="group" :aria-label="t('tasks.estimate')">
                  <button
                    v-for="hours in presets"
                    :key="hours"
                    class="chip"
                    :class="{ on: estimates[task.id] === hours }"
                    @click="estimates[task.id] = hours"
                  >
                    {{ formatHours(hours) }}
                  </button>
                </div>
                <div class="estimate-row">
                  <input
                    v-model.number="estimates[task.id]"
                    class="input chip-input"
                    type="number"
                    min="0.5"
                    step="0.5"
                    :aria-label="t('tasks.hours')"
                    :placeholder="t('tasks.hours')"
                    @keydown.enter="confirm(task)"
                  />
                  <AppButton variant="primary" :disabled="!estimates[task.id] || store.loading" @click="confirm(task)">
                    <Check :size="16" /> {{ t("tasks.confirm") }}
                  </AppButton>
                </div>
              </div>
            </article>
          </li>
        </ul>

        <div v-else class="tray-empty">
          <div class="empty-icon"><Inbox :size="18" /></div>
          <p>{{ t("tasks.noneWaiting") }}</p>
        </div>

        <div v-if="incoming.length" class="shortcuts tray-keys">
          <span><kbd>J</kbd><kbd>K</kbd> {{ t("inbox.next") }}</span>
          <span><kbd>1</kbd>–<kbd>5</kbd> {{ t("tasks.pick") }}</span>
          <span><kbd>↵</kbd> {{ t("tasks.confirmKey") }}</span>
        </div>
      </aside>
    </div>

    <TaskDrawer :task-id="openId" @close="openId = null" />
  </section>
</template>
