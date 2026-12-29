<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue"
import { useI18n } from "vue-i18n"
import { Check, Moon, Sun } from "lucide-vue-next"
import { useAppStore } from "@/stores/app"
import { initials } from "@/lib/format"

const store = useAppStore()
const { t, locale } = useI18n()
const isDark = ref(document.documentElement.classList.contains("dark"))
let interval: number | undefined

const nav = computed(() => [
  { to: "/tasks", label: t("nav.tasks"), count: store.awaitingForSelected.length, hot: true },
  { to: "/inbox", label: t("nav.inbox"), count: store.pendingProposals.length, hot: true },
  { to: "/board", label: t("nav.board"), count: 0, hot: false },
  { to: "/dev", label: t("nav.lab"), count: 0, hot: false },
])

function toggleTheme() {
  document.documentElement.classList.toggle("dark")
  isDark.value = document.documentElement.classList.contains("dark")
  localStorage.setItem("theme", isDark.value ? "dark" : "light")
}

function setLocale(value: string) {
  locale.value = value
  localStorage.setItem("locale", value)
  document.documentElement.lang = value
}

onMounted(() => {
  document.documentElement.lang = locale.value
  store.refresh()
  interval = window.setInterval(() => store.refresh(), 2000)
})
onBeforeUnmount(() => window.clearInterval(interval))
</script>

<template>
  <header class="topbar">
    <div class="topbar-inner">
      <RouterLink to="/tasks" class="brand" aria-label="Acta">
        <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
          <rect width="26" height="26" rx="6" fill="var(--ink)" />
          <path d="M7 18.5 13 7l6 11.5" fill="none" stroke="var(--paper)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M9.6 14.2h6.8" stroke="var(--action)" stroke-width="2.2" stroke-linecap="round" />
        </svg>
        <span>Acta</span>
      </RouterLink>

      <nav class="mainnav">
        <RouterLink v-for="item in nav" :key="item.to" :to="item.to">
          {{ item.label }}
          <span v-if="item.count" class="count" :class="{ hot: item.hot }">{{ item.count }}</span>
        </RouterLink>
      </nav>

      <div class="topbar-right">
        <div class="seg" role="group" aria-label="Language">
          <button :class="{ on: locale === 'en' }" @click="setLocale('en')">EN</button>
          <button :class="{ on: locale === 'de' }" @click="setLocale('de')">DE</button>
        </div>
        <button class="icon-btn" :aria-label="t('common.theme')" @click="toggleTheme">
          <Sun v-if="isDark" :size="16" />
          <Moon v-else :size="16" />
        </button>
        <label class="persona">
          <span class="avatar" :class="{ pm: store.selectedPerson?.role === 'pm' }">
            {{ initials(store.selectedPerson?.name) }}
          </span>
          <span class="persona-text">
            <span class="persona-name">{{ store.selectedPerson?.name }}</span>
            <span class="persona-role">
              {{ store.selectedPerson?.role === "pm" ? t("common.pm") : t("common.member") }}
            </span>
          </span>
          <select
            :aria-label="t('common.viewAs')"
            :value="store.selectedPersonId"
            @change="store.selectPerson(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="person in store.data.people" :key="person.id" :value="person.id">
              {{ person.name }}, {{ person.role === "pm" ? t("common.pm") : t("common.member") }}
            </option>
          </select>
        </label>
      </div>
    </div>
  </header>

  <p v-if="store.error" class="error-bar" role="alert">{{ store.error }}</p>
  <RouterView />

  <Transition name="toast">
    <div v-if="store.notice" class="toast" role="status">
      <Check :size="16" /> {{ store.notice }}
    </div>
  </Transition>
</template>
