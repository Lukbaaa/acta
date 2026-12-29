<script setup lang="ts">
import { Mail, MessageSquare, Video } from "lucide-vue-next"
import type { Signal } from "@/types"

defineProps<{ source: Signal["source"]; size?: number }>()
const icons = { meet: Video, chat: MessageSquare, gmail: Mail }
</script>

<template>
  <component :is="icons[source]" :size="size ?? 15" aria-hidden="true" />
</template>
