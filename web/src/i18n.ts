import { createI18n } from "vue-i18n"
import de from "@/locales/de.json"
import en from "@/locales/en.json"

const saved = localStorage.getItem("locale")

export const i18n = createI18n({
  legacy: false,
  locale: saved ?? "en",
  fallbackLocale: "de",
  messages: { de, en },
})
