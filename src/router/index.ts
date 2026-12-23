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
			meta: { title: "2D 평면도 v1" },
		},
		{
			path: "/floor-plan-prototype",
			name: "floor-plan-prototype",
			component: () =>
				import("../components/floor-plan/FloorPlanPrototype.vue"),
			meta: { title: "2D 평면도 v2" },
		},
		{
			path: "/floor-plan-editor",
			name: "floor-plan-editor",
			component: () => import("../views/FloorPlanEditorView.vue"),
			meta: { title: "2D 평면도 편집" },
		},
		{
			path: "/three",
			name: "three",
			component: () => import("../views/ThreeView.vue"),
			meta: { title: "3D 서가" },
		},
	],
});

export default router;
