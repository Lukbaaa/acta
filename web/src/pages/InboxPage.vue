<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue"
import { useI18n } from "vue-i18n"
import { ArrowRight, Check, ExternalLink, Inbox, UserCheck } from "lucide-vue-next"
import { useAppStore } from "@/stores/app"
import { formatDay, relativeTime } from "@/lib/format"
import AppButton from "@/components/ui/AppButton.vue"
import AppField from "@/components/ui/AppField.vue"
import EvidenceView from "@/components/EvidenceView.vue"
import SourceIcon from "@/components/SourceIcon.vue"

const store = useAppStore()
const { t, locale } = useI18n()
const selectedId = ref<string | null>(null)

const items = computed(() =>
  [...store.pendingProposals].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
)
const selected = computed(() =>
  items.value.find((item) => item.id === selectedId.value) ?? items.value[0] ?? null,
)
const signal = computed(() =>
  store.data.signals.find((item) => item.id === selected.value?.signalId),
)
const matchedTask = computed(() =>
  store.data.tasks.find((task) => task.id === selected.value?.matchedTaskId),
)
const personName = (id?: string | null) => store.data.people.find((person) => person.id === id)?.name

const draft = reactive({ title: "", assigneeId: "", dueDate: "", status: "active" })
watch(() => selected.value?.id, () => {
  const proposal = selected.value
  if (!proposal) return
  draft.title = proposal.payload.title ?? ""
  draft.assigneeId = proposal.payload.assigneeId ?? ""
  draft.dueDate = proposal.payload.dueDate ?? ""
  draft.status = proposal.payload.status ?? "active"
}, { immediate: true })

const headline = (proposal: NonNullable<typeof selected.value>) =>
  proposal.kind === "create"
    ? proposal.payload.title ?? t("kind.create")
    : store.data.tasks.find((task) => task.id === proposal.matchedTaskId)?.title ?? t(`kind.${proposal.kind}`)

const assigneeOptions = computed(() => [
  { value: "", label: t("common.unassigned") },
  ...store.members.map((person) => ({ value: person.id, label: person.name })),
])
const statusOptions = computed(() =>
  ["active", "blocked", "done"].map((value) => ({ value, label: t(`status.${value}`) })),
)

async function decide(accept: boolean) {
  const proposal = selected.value
  if (!proposal || store.loading) return
  const index = items.value.indexOf(proposal)
  if (!accept) {
    await store.post(`/api/proposals/${proposal.id}/reject`)
    store.flash(t("inbox.rejected"))
  } else if (proposal.kind === "create") {
    await store.post(`/api/proposals/${proposal.id}/accept`, {
      title: draft.title.trim() || undefined,
      assigneeId: draft.assigneeId || null,
      dueDate: draft.dueDate || null,
    })
    store.flash(t("inbox.created", { name: personName(draft.assigneeId) ?? t("common.unassigned") }))
  } else {
    await store.post(`/api/proposals/${proposal.id}/accept`,
      proposal.kind === "due" ? { dueDate: draft.dueDate || null } : { status: draft.status })
    store.flash(t("inbox.updated"))
  }
  selectedId.value = items.value[index]?.id ?? items.value[index - 1]?.id ?? null
}

function move(step: number) {
  const index = selected.value ? items.value.indexOf(selected.value) : -1
  const next = items.value[Math.min(Math.max(index + step, 0), items.value.length - 1)]
  if (next) selectedId.value = next.id
}

function onKey(event: KeyboardEvent) {
  const target = event.target as HTMLElement
  if (event.metaKey || event.ctrlKey || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return
  if (event.key === "j" || event.key === "ArrowDown") move(1)
  else if (event.key === "k" || event.key === "ArrowUp") move(-1)
  else if (event.key === "a") decide(true)
  else if (event.key === "d") decide(false)
  else return
  event.preventDefault()
}
onMounted(() => window.addEventListener("keydown", onKey))
onBeforeUnmount(() => window.removeEventListener("keydown", onKey))
</script>

<template>
  <div v-if="!items.length" class="page">
    <div class="empty-state">
      <div>
        <div class="empty-icon"><Inbox :size="20" /></div>
        <h2>{{ t("inbox.empty") }}</h2>
        <p>{{ t("inbox.emptyBody") }}</p>
        <RouterLink to="/dev" class="btn btn-secondary">{{ t("inbox.openLab") }}</RouterLink>
      </div>
    </div>
  </div>

  <div v-else class="inbox">
    <aside class="queue">
      <div class="queue-head">
        <h1>{{ t("inbox.title") }}</h1>
        <span class="count hot">{{ items.length }}</span>
      </div>
      <ul class="queue-list">
        <li v-for="item in items" :key="item.id">
          <button
            class="queue-item"
            :class="{ selected: item.id === selected?.id }"
            :aria-current="item.id === selected?.id"
            @click="selectedId = item.id"
          >
            <span class="queue-item-top">
              <span class="tag" :class="`tag-${item.kind}`">{{ t(`kind.${item.kind}`) }}</span>
              <span class="time">{{ relativeTime(item.createdAt, locale) }}</span>
            </span>
            <span class="queue-item-title">{{ headline(item) }}</span>
            <span class="queue-item-meta">
              <SourceIcon :source="item.source" :size="13" />
              {{ t(`source.${item.source}`) }}
              <template v-if="item.kind === 'create' && item.payload.assigneeId">
                <ArrowRight :size="12" /> {{ personName(item.payload.assigneeId) }}
              </template>
            </span>
          </button>
        </li>
      </ul>
    </aside>

    <section v-if="selected" class="detail">
      <div class="detail-scroll">
        <header class="detail-head">
          <span class="tag" :class="`tag-${selected.kind}`">{{ t(`kind.${selected.kind}`) }}</span>
          <h2>{{ headline(selected) }}</h2>
          <p>
            {{ t("inbox.suggestedFrom", {
              source: t(`source.${selected.source}`),
              time: relativeTime(selected.createdAt, locale),
            }) }}
          </p>
        </header>

        <section>
          <h3 class="block-title">
            {{ t("inbox.evidence") }}
            <a v-if="signal" :href="signal.link" target="_blank" rel="noreferrer">
              {{ t("inbox.openOriginal") }} <ExternalLink :size="13" />
            </a>
          </h3>
          <EvidenceView
            v-if="signal"
            :text="signal.text"
            :quote="selected.quote"
            :source="selected.source"
          />
        </section>

        <section>
          <h3 class="block-title">{{ t("inbox.decision") }}</h3>
          <div class="decision">
            <template v-if="selected.kind === 'create'">
              <div class="decision-grid">
                <AppField v-model="draft.title" :label="t('inbox.task')" />
                <AppField
                  v-model="draft.assigneeId"
                  kind="select"
                  :label="t('inbox.assignee')"
                  :options="assigneeOptions"
                />
                <AppField v-model="draft.dueDate" type="date" :label="t('inbox.due')" />
              </div>
              <p class="handoff">
                <UserCheck :size="16" />
                {{ draft.assigneeId
                  ? t("inbox.handoff", { name: personName(draft.assigneeId) })
                  : t("inbox.handoffNone") }}
              </p>
            </template>

            <template v-else-if="selected.kind === 'due'">
              <div class="change">
                <div class="change-side">
                  <span>{{ t("inbox.current") }}</span>
                  <strong>{{ matchedTask?.dueDate ? formatDay(matchedTask.dueDate, locale) : t("common.noDate") }}</strong>
                </div>
                <ArrowRight :size="18" />
                <div class="change-side new">
                  <span>{{ t("inbox.proposed") }}</span>
                  <strong>{{ draft.dueDate ? formatDay(draft.dueDate, locale) : t("common.noDate") }}</strong>
                </div>
              </div>
              <AppField v-model="draft.dueDate" type="date" :label="t('inbox.due')" />
            </template>

            <template v-else>
              <div class="change">
                <div class="change-side">
                  <span>{{ t("inbox.current") }}</span>
                  <strong>{{ matchedTask ? t(`status.${matchedTask.status}`) : "–" }}</strong>
                </div>
                <ArrowRight :size="18" />
                <div class="change-side new">
                  <span>{{ t("inbox.proposed") }}</span>
                  <strong>{{ t(`status.${draft.status}`) }}</strong>
                </div>
              </div>
              <AppField
                v-model="draft.status"
                kind="select"
                :label="t('inbox.status')"
                :options="statusOptions"
              />
            </template>
          </div>
        </section>
      </div>

      <footer class="decision-bar">
        <div class="shortcuts">
          <span><kbd>J</kbd><kbd>K</kbd> {{ t("inbox.next") }}</span>
          <span><kbd>A</kbd> {{ t("inbox.accept") }}</span>
          <span><kbd>D</kbd> {{ t("inbox.dismiss") }}</span>
        </div>
        <AppButton variant="danger" :disabled="store.loading" @click="decide(false)">
          {{ t("inbox.reject") }}
        </AppButton>
        <AppButton variant="primary" :disabled="store.loading" @click="decide(true)">
          <Check :size="16" />
          {{ selected.kind === "create" ? t("inbox.acceptCreate") : t("inbox.acceptUpdate") }}
        </AppButton>
      </footer>
    </section>
  </div>
</template>
