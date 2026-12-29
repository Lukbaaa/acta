<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { useI18n } from "vue-i18n"
import { Ban, Check, ExternalLink, RotateCcw, X } from "lucide-vue-next"
import { useAppStore } from "@/stores/app"
import { daysUntil, formatDay, formatHours, relativeDay, relativeTime } from "@/lib/format"
import AppButton from "@/components/ui/AppButton.vue"
import SourceIcon from "@/components/SourceIcon.vue"
import type { Task } from "@/types"

const props = defineProps<{ taskId: string | null }>()
const emit = defineEmits<{ close: [] }>()
const store = useAppStore()
const { t, locale } = useI18n()
const closeButton = ref<HTMLButtonElement>()

const task = computed(() => store.data.tasks.find((item) => item.id === props.taskId) ?? null)
const late = computed(() =>
  !!task.value?.dueDate && task.value.status !== "done" && daysUntil(task.value.dueDate) < 0,
)
const sources = computed(() =>
  (task.value?.sourceSignalIds ?? []).flatMap((signalId) => {
    const signal = store.data.signals.find((item) => item.id === signalId)
    if (!signal) return []
    const proposal = store.data.proposals.find((item) => item.signalId === signalId && item.state === "accepted")
    return [{ signal, quote: proposal?.quote ?? signal.text }]
  }),
)

async function setStatus(status: Task["status"]) {
  if (!task.value || store.loading) return
  await store.post(`/api/tasks/${task.value.id}/status`, { personId: store.selectedPersonId, status })
  store.flash(t(`detail.flash.${status}`))
  if (status === "done") emit("close")
}

function onKey(event: KeyboardEvent) {
  if (props.taskId && event.key === "Escape") emit("close")
}
watch(() => props.taskId, async (id) => {
  if (!id) return
  await nextTick()
  closeButton.value?.focus()
})
onMounted(() => window.addEventListener("keydown", onKey))
onBeforeUnmount(() => window.removeEventListener("keydown", onKey))
</script>

<template>
  <Transition name="drawer">
    <div v-if="task" class="drawer-backdrop" @click.self="emit('close')">
      <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <header class="drawer-head">
          <p class="strip-sub">
            <span class="status-dot" :class="`st-${task.status}`" />
            {{ t(`status.${task.status}`) }}
          </p>
          <button ref="closeButton" class="icon-btn" :aria-label="t('detail.close')" @click="emit('close')">
            <X :size="16" />
          </button>
        </header>

        <div class="drawer-body">
          <h2 id="drawer-title" class="drawer-title" :class="{ 'is-done': task.status === 'done' }">{{ task.title }}</h2>

          <dl class="facts">
            <div>
              <dt>{{ t("common.due") }}</dt>
              <dd :class="{ late }">
                <template v-if="task.dueDate">
                  {{ formatDay(task.dueDate, locale) }}
                  <span>{{ relativeDay(task.dueDate, locale) }}</span>
                </template>
                <template v-else>{{ t("common.noDate") }}</template>
              </dd>
            </div>
            <div>
              <dt>{{ t("common.estimate") }}</dt>
              <dd>{{ task.estimateHours ? formatHours(task.estimateHours) : t("common.notEstimated") }}</dd>
            </div>
            <div>
              <dt>{{ t("detail.created") }}</dt>
              <dd>{{ relativeTime(task.createdAt, locale) }}</dd>
            </div>
          </dl>

          <section v-if="sources.length">
            <h3 class="block-title">{{ t("detail.sources") }}</h3>
            <ul class="source-list">
              <li v-for="item in sources" :key="item.signal.id" class="source-item">
                <div class="source-item-head">
                  <SourceIcon :source="item.signal.source" :size="14" />
                  {{ t(`source.${item.signal.source}`) }}
                  <span class="time">{{ relativeTime(item.signal.occurredAt, locale) }}</span>
                  <a :href="item.signal.link" target="_blank" rel="noreferrer">
                    {{ t("inbox.openOriginal") }} <ExternalLink :size="13" />
                  </a>
                </div>
                <p class="confirm-quote">{{ item.quote }}</p>
              </li>
            </ul>
          </section>
        </div>

        <footer class="drawer-actions">
          <template v-if="task.status === 'done'">
            <AppButton :disabled="store.loading" @click="setStatus('active')">
              <RotateCcw :size="16" /> {{ t("detail.reopen") }}
            </AppButton>
          </template>
          <template v-else>
            <AppButton v-if="task.status === 'blocked'" :disabled="store.loading" @click="setStatus('active')">
              <RotateCcw :size="16" /> {{ t("detail.resume") }}
            </AppButton>
            <AppButton v-else variant="danger" :disabled="store.loading" @click="setStatus('blocked')">
              <Ban :size="16" /> {{ t("detail.block") }}
            </AppButton>
            <AppButton variant="primary" :disabled="store.loading" @click="setStatus('done')">
              <Check :size="16" /> {{ t("detail.done") }}
            </AppButton>
          </template>
        </footer>
      </aside>
    </div>
  </Transition>
</template>
