import { createRouter, createWebHistory } from "vue-router";

const router = createRouter({
	history: createWebHistory(),
	routes: [
		{
			path: "/",
			name: "home",
			component: () => import("../views/HomeView.vue"),
			meta: { title: "메인" },
		},
		{
			path: "/floor-plan",
			name: "floor-plan",
			component: () => import("../views/FloorPlanView.vue"),
			meta: { title: "2D 평면도" },
		},
		{
			path: "/three",
			name: "three",
			component: () => import("../views/ThreeView.vue"),
			meta: { title: "3D 서가" },
		},
		{
			path: "/floor-plan-prototype",
			name: "floor-plan-prototype",
			component: () => import("../views/FloorPlanPrototypeView.vue"),
			meta: { title: "2D 평면도 프로토타입" },
		},
	],
});

export default router;
