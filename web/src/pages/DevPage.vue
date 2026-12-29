<script setup lang="ts">
import { computed, ref } from "vue"
import { useI18n } from "vue-i18n"
import { Check, Play, RotateCcw, Send } from "lucide-vue-next"
import { useAppStore } from "@/stores/app"
import { initials, relativeTime } from "@/lib/format"
import AppButton from "@/components/ui/AppButton.vue"
import AppField from "@/components/ui/AppField.vue"
import SourceIcon from "@/components/SourceIcon.vue"
import type { Signal } from "@/types"

const store = useAppStore()
const { t, locale } = useI18n()

const source = ref<Signal["source"]>("meet")
const senderId = ref("pm-alex")
const recipientIds = ref<string[]>(["anna"])
const subject = ref("Design gate follow-up")
const message = ref("Anna, can you update the load analysis by Friday?")
const transcript = ref("Alex Morgan: Anna, can you update the load analysis by Friday?\nAnna Weber: Yes, I will take care of it.")

const pipeline = {
  meet: { notify: "meet.transcript.v2.fileGenerated", fetch: "transcripts.entries.list" },
  chat: { notify: "chat.message.v1.created", fetch: "spaces.messages.get" },
  gmail: { notify: "gmail historyId", fetch: "users.history.list" },
} as const

const emailOf = (id: string) => store.data.people.find((person) => person.id === id)?.email ?? ""
const others = computed(() => store.data.people.filter((person) => person.id !== senderId.value))

function toggleRecipient(id: string) {
  recipientIds.value = recipientIds.value.includes(id)
    ? recipientIds.value.filter((item) => item !== id)
    : [...recipientIds.value, id]
}

function addLine(name: string) {
  transcript.value = `${transcript.value.trimEnd()}\n${name}: `.trimStart()
}

async function publish() {
  const participants = [senderId.value, ...recipientIds.value].map(emailOf)
  if (source.value === "meet") {
    await store.post("/api/dev/transcript", { participantEmails: participants, transcript: transcript.value })
  } else if (source.value === "chat") {
    await store.post("/api/dev/chat", {
      senderEmail: emailOf(senderId.value),
      participantEmails: recipientIds.value.map(emailOf),
      text: message.value,
    })
  } else {
    await store.post("/api/dev/email", {
      fromEmail: emailOf(senderId.value),
      toEmails: recipientIds.value.map(emailOf),
      subject: subject.value,
      body: message.value,
    })
  }
  store.flash(t("lab.published"))
}

async function playStep() {
  if (store.scenarioIndex >= store.data.scenario.length) return
  await store.post(`/api/scenario/${store.scenarioIndex}`)
  store.setScenarioIndex(store.scenarioIndex + 1)
}

async function reset() {
  await store.post("/api/reset")
  store.setScenarioIndex(0)
  store.flash(t("lab.resetDone"))
}

const traces = computed(() =>
  [...store.data.signals]
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .map((signal) => ({
      signal,
      suggestions: store.data.proposals.filter((proposal) => proposal.signalId === signal.id).length,
    })),
)
</script>

<template>
  <section class="page">
    <header class="page-head">
      <div>
        <h1>{{ t("lab.title") }}</h1>
        <p>{{ t("lab.intro") }}</p>
      </div>
      <span class="mode">
        <i />
        {{ store.data.extractionMode === "gemini" ? t("lab.modeGemini") : t("lab.modeLocal") }}
      </span>
    </header>

    <div class="lab">
      <div>
        <section class="panel">
          <div class="panel-head">
            <h2>{{ t("lab.scenario") }}</h2>
            <AppButton variant="ghost" size="sm" :disabled="store.loading" @click="reset">
              <RotateCcw :size="14" /> {{ t("lab.reset") }}
            </AppButton>
          </div>
          <div class="panel-body">
            <ol class="steps">
              <li
                v-for="step in store.data.scenario"
                :key="step.index"
                class="step"
                :class="{ done: step.index < store.scenarioIndex, next: step.index === store.scenarioIndex }"
              >
                <span class="step-num">
                  <Check v-if="step.index < store.scenarioIndex" :size="12" />
                  <template v-else>{{ step.index + 1 }}</template>
                </span>
                <span>{{ step.label }}</span>
              </li>
            </ol>
            <AppButton
              variant="primary"
              :disabled="store.loading || store.scenarioIndex >= store.data.scenario.length"
              @click="playStep"
            >
              <Play :size="15" />
              {{ store.scenarioIndex >= store.data.scenario.length ? t("lab.finished") : t("lab.play") }}
            </AppButton>
          </div>
        </section>

        <section class="panel">
          <div class="panel-head"><h2>{{ t("lab.compose") }}</h2></div>
          <div class="panel-body">
            <div class="tabs" role="tablist">
              <button
                v-for="item in (['meet', 'chat', 'gmail'] as const)"
                :key="item"
                class="tab"
                :class="{ on: source === item }"
                role="tab"
                :aria-selected="source === item"
                @click="source = item"
              >
                <SourceIcon :source="item" :size="14" /> {{ t(`source.${item}`) }}
              </button>
            </div>

            <form class="form" @submit.prevent="publish">
              <AppField
                v-if="source !== 'meet'"
                v-model="senderId"
                kind="select"
                :label="t('lab.from')"
                :options="store.data.people.map((person) => ({ value: person.id, label: person.name }))"
              />
              <div class="field">
                <span class="field-label">{{ source === "gmail" ? t("lab.to") : t("lab.participants") }}</span>
                <div class="people-pick">
                  <button
                    v-for="person in source === 'meet' ? store.data.people : others"
                    :key="person.id"
                    type="button"
                    class="person-chip"
                    :class="{ on: recipientIds.includes(person.id) || (source === 'meet' && person.id === senderId) }"
                    @click="toggleRecipient(person.id)"
                  >
                    <span class="avatar">{{ initials(person.name) }}</span>
                    {{ person.name.split(" ")[0] }}
                  </button>
                </div>
              </div>
              <AppField v-if="source === 'gmail'" v-model="subject" :label="t('lab.subject')" />
              <AppField
                v-if="source !== 'meet'"
                v-model="message"
                kind="textarea"
                :label="t('lab.message')"
              />
              <template v-else>
                <AppField v-model="transcript" kind="textarea" :label="t('lab.transcript')" />
                <div class="speaker-add">
                  {{ t("lab.addLine") }}
                  <AppButton
                    v-for="person in store.data.people"
                    :key="person.id"
                    size="sm"
                    variant="ghost"
                    @click="addLine(person.name)"
                  >
                    {{ person.name.split(" ")[0] }}
                  </AppButton>
                </div>
                <p class="field-hint">{{ t("lab.transcriptHint") }}</p>
              </template>
              <div>
                <AppButton variant="primary" type="submit" :disabled="store.loading">
                  <Send :size="15" /> {{ t("lab.send") }}
                </AppButton>
              </div>
            </form>
          </div>
        </section>
      </div>

      <section class="panel">
        <div class="panel-head">
          <h2>{{ t("lab.trace") }}</h2>
          <span class="count">{{ traces.length }}</span>
        </div>
        <div v-if="traces.length" class="trace-list">
          <article v-for="{ signal, suggestions } in traces" :key="signal.id" class="trace">
            <header class="trace-head">
              <span class="src-icon"><SourceIcon :source="signal.source" /></span>
              {{ t(`source.${signal.source}`) }}
              <span class="time">{{ relativeTime(signal.occurredAt, locale) }}</span>
            </header>
            <ol class="stages">
              <li class="stage">
                <div class="stage-dot" />
                <strong>{{ t("lab.stageNotify") }}</strong>
                <span :title="pipeline[signal.source].notify">{{ pipeline[signal.source].notify }}</span>
              </li>
              <li class="stage">
                <div class="stage-dot" />
                <strong>{{ t("lab.stageFetch") }}</strong>
                <span :title="pipeline[signal.source].fetch">{{ pipeline[signal.source].fetch }}</span>
              </li>
              <li class="stage">
                <div class="stage-dot" />
                <strong>{{ t("lab.stageSignal") }}</strong>
                <span>{{ t("lab.normalized") }}</span>
              </li>
              <li class="stage">
                <div class="stage-dot" :class="{ idle: !suggestions }" />
                <strong>{{ t("lab.stageExtract") }}</strong>
                <span>
                  <RouterLink v-if="suggestions" to="/inbox">{{ t("lab.suggestions", suggestions) }}</RouterLink>
                  <template v-else>{{ t("lab.suggestions", 0) }}</template>
                </span>
              </li>
            </ol>
            <p class="trace-text">{{ signal.text }}</p>
          </article>
        </div>
        <div v-else class="empty-state">
          <p>{{ t("lab.traceEmpty") }}</p>
        </div>
      </section>
    </div>
  </section>
</template>
