<script setup lang="ts">
	const menus = [
		{ label: "메인", to: "/" },
		{ label: "2D 평면도 v1", to: "/floor-plan" },
		{ label: "2D 평면도 v2", to: "/floor-plan-prototype" },
		{ label: "2D 평면도 편집", to: "/floor-plan-editor" },

		{ label: "3D 서가", to: "/three" },
	];
</script>

<template>
	<header class="header">
		<RouterLink to="/" class="logo">장서점검</RouterLink>

		<nav class="nav">
			<RouterLink
				v-for="menu in menus"
				:key="menu.to"
				:to="menu.to"
				class="nav-item"
			>
				{{ menu.label }}
			</RouterLink>
		</nav>
	</header>
</template>

<style scoped>
	.header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 24px;
		height: 56px;
		background: #1e293b;
		color: #fff;
	}

	.logo {
		font-size: 18px;
		font-weight: bold;
		color: #fff;
		text-decoration: none;
	}

	.nav {
		display: flex;
		gap: 8px;
	}

	.nav-item {
		padding: 8px 14px;
		border-radius: 6px;
		color: #cbd5e1;
		text-decoration: none;
		transition: background 0.2s;
	}

	.nav-item:hover {
		background: #334155;
	}

	/* 현재 페이지 메뉴 강조 (RouterLink가 자동으로 붙여주는 클래스) */
	.nav-item.router-link-exact-active {
		background: #3b82f6;
		color: #fff;
	}
</style>
