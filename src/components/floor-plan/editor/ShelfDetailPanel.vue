<template>
	<aside class="detail-panel">
		<div class="detail-header">
			<h3>{{ shelf.name }}</h3>
			<button type="button" @click="emit('close')">닫기</button>
		</div>

		<template v-if="mode === 'edit'">
			<label class="field">
				서가 이름
				<input :value="shelf.name" maxlength="30" @change="onRename" />
			</label>
			<label class="field">
				서가 코드 (로봇 데이터 연결용)
				<input :value="shelf.code" maxlength="30" @change="onRecode" />
			</label>
			<div class="actions">
				<button type="button" @click="emit('duplicate')">복제</button>
				<button type="button" class="danger" @click="emit('remove')">삭제</button>
			</div>

			<fieldset>
				<legend>테스트용 점검 결과</legend>
				<label class="field">
					오배가 권수
					<input v-model.number="testCount" type="number" min="0" max="500" />
				</label>
				<div class="actions">
					<button type="button" @click="applyCount">적용</button>
					<button type="button" @click="emit('setCount', null)">미점검으로</button>
				</div>
			</fieldset>
		</template>

		<template v-else>
			<p class="code">서가 코드 {{ shelf.code }}</p>
			<p v-if="inspecting" class="status">로봇이 점검 중입니다...</p>
			<p v-else-if="!inspection" class="status">미점검</p>
			<p v-else-if="inspection.status === 'failed'" class="status failed">
				점검 실패 · 다시 점검해 주세요
			</p>
			<template v-else>
				<p class="status">
					<span class="chip" :style="{ background: level!.color }"></span>
					오배가 {{ itemsOf(inspection, "misplaced").length }}권 · {{ level!.label }}
				</p>
				<p>점검 시각: {{ new Date(inspection.inspectedAt).toLocaleString("ko-KR") }}</p>
				<p>정상 {{ inspection.normalCount }}권</p>

				<section v-for="group in groups" :key="group.key">
					<h4 :style="{ color: group.color }">{{ group.label }} {{ group.items.length }}권</h4>
					<ul class="book-list">
						<li v-for="item in group.items" :key="item.itemId">
							<strong>{{ item.title }}</strong>
							<small>
								{{ STATUS[item.code].label }} ({{ item.code }}) · 원래 서가 {{ item.homeShelfCode }}
							</small>
						</li>
					</ul>
				</section>
			</template>
			<RouterLink :to="{ name: 'three', query: { shelfId: shelf.id } }">3D 화면 보기 →</RouterLink>
		</template>
	</aside>
</template>

<script setup lang="ts">
	import { computed, ref, watch } from "vue";
	import type { Inspection, Mode, Shelf } from "./types";
	import { getLevel } from "./levels";
	import { itemsOf } from "./report";
	import { GROUPS, STATUS, type GroupKey } from "./status";

	const props = defineProps<{
		shelf: Shelf;
		inspection?: Inspection;
		inspecting: boolean;
		mode: Mode;
	}>();

	const emit = defineEmits<{
		close: [];
		rename: [name: string];
		recode: [code: string];
		duplicate: [];
		remove: [];
		setCount: [count: number | null];
	}>();

	const level = computed(() => getLevel(props.inspection));
	const testCount = ref(0);

	const groups = computed(() =>
		(["misplaced", "issue", "check", "missing", "other"] as GroupKey[])
			.map((key) => ({ key, ...GROUPS[key], items: itemsOf(props.inspection, key) }))
			.filter((group) => group.items.length),
	);

	watch(
		() => [props.shelf.id, props.inspection],
		() => (testCount.value = itemsOf(props.inspection, "misplaced").length),
		{ immediate: true },
	);

	const onRename = (event: Event) => {
		const input = event.target as HTMLInputElement;
		const name = input.value.trim();
		if (name) emit("rename", name);
		input.value = name || props.shelf.name;
	};

	const onRecode = (event: Event) => {
		const input = event.target as HTMLInputElement;
		const code = input.value.trim();
		input.value = props.shelf.code;
		if (code) emit("recode", code);
	};

	const applyCount = () => {
		const count = Math.min(500, Math.max(0, Math.floor(Number(testCount.value) || 0)));
		testCount.value = count;
		emit("setCount", count);
	};
</script>

<style scoped lang="scss">
	.detail-panel {
		padding: 16px;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--bg);
		overflow-y: auto;
		max-height: 75vh;
	}

	.detail-header,
	.actions {
		display: flex;
		gap: 8px;
		align-items: center;
	}

	.detail-header {
		justify-content: space-between;

		h3 {
			margin: 0;
			color: var(--text-h);
		}
	}

	button,
	input {
		min-height: 44px;
		padding: 0 12px;
		font-size: 16px; // 모바일 입력 시 자동 확대 방지
	}

	.field {
		display: grid;
		gap: 4px;
		margin: 12px 0;

		input {
			width: 100%;
		}
	}

	.danger {
		color: #dc2626;
	}

	fieldset {
		margin-top: 16px;
		border: 1px dashed var(--border);
		border-radius: 6px;
	}

	.chip {
		display: inline-block;
		width: 14px;
		height: 14px;
		margin-right: 6px;
		border-radius: 3px;
		border: 1px solid #334155;
	}

	.status {
		color: var(--text-h);
		font-weight: 600;
	}

	.failed {
		color: #dc2626;
	}

	h4 {
		margin: 16px 0 4px;
	}

	.book-list {
		padding-left: 18px;

		small {
			display: block;
		}
	}

	// 모바일: 화면 아래에서 올라오는 패널
	@media (max-width: 800px) {
		.detail-panel {
			position: fixed;
			left: 0;
			right: 0;
			bottom: 0;
			z-index: 20;
			max-height: 45vh;
			border-radius: 16px 16px 0 0;
			box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.25);
		}
	}
</style>
