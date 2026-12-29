<script setup lang="ts">
import { computed } from "vue"
import { useI18n } from "vue-i18n"
import type { Signal } from "@/types"

const props = defineProps<{ text: string; quote: string; source: Signal["source"] }>()
const { t } = useI18n()

const lines = computed(() =>
  props.text.split("\n").filter(Boolean).map((line) => {
    let speaker = ""
    let body = line
    const separator = line.indexOf(":")
    if (props.source === "meet" && separator > 0) {
      speaker = line.slice(0, separator)
      body = line.slice(separator + 1).trim()
    } else if (props.source === "gmail" && line.startsWith("Subject:")) {
      speaker = t("lab.subject")
      body = line.slice(8).trim()
    }
    const index = props.quote ? body.indexOf(props.quote) : -1
    return index < 0
      ? { speaker, before: body, match: "", after: "", hit: false }
      : {
          speaker,
          before: body.slice(0, index),
          match: props.quote,
          after: body.slice(index + props.quote.length),
          hit: true,
        }
  }),
)
const found = computed(() => lines.value.some((line) => line.hit))
const withSpeakers = computed(() => lines.value.some((line) => line.speaker))
</script>

<template>
  <div>
    <blockquote v-if="!found && quote" class="evidence-quote" :aria-label="t('inbox.quote')">
      {{ quote }}
    </blockquote>
    <div class="evidence">
      <p
        v-for="(line, index) in lines"
        :key="index"
        class="evidence-line"
        :class="{ hit: line.hit, plain: !withSpeakers }"
      >
        <span v-if="withSpeakers" class="speaker">{{ line.speaker }}</span>
        <span>{{ line.before }}<mark v-if="line.match">{{ line.match }}</mark>{{ line.after }}</span>
      </p>
    </div>
  </div>
</template>
