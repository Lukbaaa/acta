import { createRouter, createWebHistory } from "vue-router"
import AppShell from "@/components/AppShell.vue"

export const router = createRouter({
  history: createWebHistory(),
  routes: [{
    path: "/",
    component: AppShell,
    redirect: "/tasks",
    children: [
      { path: "tasks", component: () => import("@/pages/MyTasksPage.vue") },
      { path: "inbox", component: () => import("@/pages/InboxPage.vue") },
      { path: "board", component: () => import("@/pages/BoardPage.vue") },
      { path: "dev", component: () => import("@/pages/DevPage.vue") },
    ],
  }],
})
