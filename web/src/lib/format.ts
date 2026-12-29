const DAY = 86_400_000

export const initials = (name?: string | null) =>
  name ? name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase() : "?"

export const startOfToday = () => {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  return date
}

export const parseDay = (iso: string) => new Date(`${iso}T00:00:00`)

export const daysUntil = (iso: string) =>
  Math.round((parseDay(iso).getTime() - startOfToday().getTime()) / DAY)

export const formatDay = (iso: string, locale: string) =>
  parseDay(iso).toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" })

export function relativeDay(iso: string, locale: string) {
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(daysUntil(iso), "day")
}

export function relativeTime(iso: string, locale: string) {
  const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000)
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" })
  if (Math.abs(seconds) < 60) return format.format(Math.min(seconds, 0), "second")
  if (Math.abs(seconds) < 3600) return format.format(Math.round(seconds / 60), "minute")
  if (Math.abs(seconds) < DAY / 1000) return format.format(Math.round(seconds / 3600), "hour")
  return format.format(Math.round(seconds / (DAY / 1000)), "day")
}

export const formatHours = (hours: number) =>
  hours >= 8 && hours % 8 === 0 ? `${hours / 8} d` : `${hours} h`
