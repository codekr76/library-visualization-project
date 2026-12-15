<template>
	<AppHeader />

	<main class="content">
		<RouterView />
	</main>
</template>

<script setup lang="ts">
	import AppHeader from "./components/layout/AppHeader.vue";
</script>

<style scoped>
	.content {
		max-width: 1200px;
		margin: 0 auto;
		padding: 24px;
	}
</style>
