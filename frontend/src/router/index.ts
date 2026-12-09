import { createRouter, createWebHistory, RouteRecordRaw } from "vue-router";

const routes: RouteRecordRaw[] = [
  {
    path: "/",
    redirect: "/plhebicite",
  },
  {
    path: "/plhebicite",
    name: "Plhebicite",
    component: () => import("../views/PlhebiciteView.vue"),
  },
  {
    path: "/playground",
    name: "Playground",
    component: () => import("../views/PlaygroundView.vue"),
  },
  {
    path: "/about",
    name: "About",
    component: () => import("../views/AboutView.vue"),
  },
  {
    path: "/spike",
    name: "Spike",
    component: () => import("../views/SpikeView.vue"),
  },
];

export default createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});
