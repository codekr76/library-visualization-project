<template>
	<div class="editor-page">
		<header class="page-header">
			<h2>서가 영역 편집</h2>
			<p>Mediathek Puzzle Library</p>
		</header>

		<p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>

		<template v-if="data">
			<div class="toolbar">
				<div class="group">
					<button type="button" :class="{ active: mode === 'view' }" @click="setMode('view')">
						보기
					</button>
					<button type="button" :class="{ active: mode === 'edit' }" @click="setMode('edit')">
						편집
					</button>
				</div>

				<template v-if="mode === 'edit'">
					<div class="group">
						<button
							v-for="item in TOOLS"
							:key="item.value"
							type="button"
							:class="{ active: tool === item.value }"
							@click="setTool(item.value)"
						>
							{{ item.label }}
						</button>
					</div>
					<div class="group">
						<button type="button" @click="exportJson">JSON 내보내기</button>
						<button type="button" @click="fileRef?.click()">가져오기</button>
						<input ref="fileRef" type="file" accept=".json,application/json" hidden @change="importJson" />
					</div>
				</template>
			</div>

			<div v-if="mode === 'view'" class="simulation">
				<button v-if="!running" type="button" :disabled="!data.shelves.length" @click="startSimulation">
					점검 시뮬레이션
				</button>
				<button v-else type="button" @click="stopSimulation">중지</button>
				<button type="button" :disabled="running" @click="resetInspections">결과 초기화</button>
				<span>점검 {{ summary.done }} / {{ data.shelves.length }} 서가</span>
				<span v-for="group in summary.groups" :key="group.label" :style="{ color: group.color }">
					{{ group.label }} {{ group.count }}
				</span>
				<span v-if="summary.failed" class="error">실패 {{ summary.failed }} 서가</span>
			</div>

			<p class="hint">{{ hint }}</p>

			<div class="workspace">
				<FloorPlanCanvas
					:src="IMAGE_SRC"
					:drawing="data.drawing"
					:shelves="data.shelves"
					:inspections="data.inspections"
					:selected-id="selectedId"
					:mode="mode"
					:tool="tool"
					:inspecting-code="inspectingCode"
					@select="selectedId = $event"
					@create="createShelf"
					@update="updateShape"
				/>

				<ShelfDetailPanel
					v-if="selectedShelf"
					:shelf="selectedShelf"
					:inspection="data.inspections[selectedShelf.code]"
					:inspecting="selectedShelf.code === inspectingCode"
					:mode="mode"
					@close="selectedId = null"
					@rename="selectedShelf.name = $event"
					@recode="recodeShelf"
					@duplicate="duplicateShelf"
					@remove="removeShelf"
					@set-count="setCount(selectedShelf.code, $event)"
				/>
				<!-- 선택할 때 도면 크기가 바뀌지 않도록 자리를 유지 -->
				<aside v-else class="panel-placeholder">서가를 선택하면 상세 정보가 표시됩니다.</aside>
			</div>

			<ul class="legend">
				<li v-for="level in LEVELS" :key="level.label">
					<span class="chip" :style="{ background: level.color }"></span>{{ level.label }}
				</li>
				<li><span class="chip uninspected"></span>미점검</li>
				<li><span class="chip inspecting"></span>점검 중</li>
				<li><span class="chip uninspected failed"></span>점검 실패</li>
			</ul>
		</template>

		<p v-else-if="!errorMessage">도면을 불러오는 중...</p>
	</div>
</template>

<script setup lang="ts">
	import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
	import FloorPlanCanvas from "./FloorPlanCanvas.vue";
	import ShelfDetailPanel from "./ShelfDetailPanel.vue";
	import type { FloorPlanData, Mode, RobotReport, ShapeGeometry, Shelf, Tool } from "./types";
	import { GROUPS, type GroupKey } from "./status";
	import { applyReport, itemsOf } from "./report";
	import { startMockRobot } from "./mockRobot";
	import { LEVELS } from "./levels";
	import { getBounds, moveShape } from "./geometry";
	import { loadData, nextCode, parseData, saveData } from "./storage";

	const IMAGE_FILE = "mediathek-puzzle.jpg";
	const IMAGE_SRC = `${import.meta.env.BASE_URL}images/${IMAGE_FILE}`;

	const TOOLS: { value: Tool; label: string }[] = [
		{ value: "select", label: "선택" },
		{ value: "rect", label: "사각형" },
		{ value: "circle", label: "원" },
		{ value: "polygon", label: "다각형" },
	];

	const data = ref<FloorPlanData | null>(null);
	const mode = ref<Mode>("edit");
	const tool = ref<Tool>("rect");
	const selectedId = ref<string | null>(null);
	const errorMessage = ref("");
	const fileRef = ref<HTMLInputElement | null>(null);

	const selectedShelf = computed(
		() => data.value?.shelves.find((s) => s.id === selectedId.value) ?? null,
	);

	const hint = computed(() => {
		if (mode.value === "view") return "서가를 누르면 상세 정보가 열립니다.";
		return {
			select: "서가를 끌어 이동, 동그란 핸들로 크기 조절 · Delete 삭제 · Ctrl+D 복제 · 방향키 미세 이동",
			rect: "서가 위를 대각선으로 끌어서 그리세요. (확대: 휠 또는 두 손가락)",
			circle: "중심에서 바깥으로 끌어서 그리세요.",
			polygon: "꼭짓점을 차례로 누른 뒤, 첫 점을 다시 누르거나 '완료'를 누르세요.",
		}[tool.value];
	});

	// ---------- 점검 시뮬레이션 ----------
	const running = ref(false);
	const inspectingCode = ref<string | null>(null);
	let stopRobot: (() => void) | null = null;

	// 실제 로봇 데이터도 이 함수로 받으면 됩니다
	const handleReport = (report: RobotReport) => {
		if (!data.value) return;
		if (report.status === "inspecting") {
			inspectingCode.value = report.shelfCode;
			return;
		}
		inspectingCode.value = null;
		applyReport(data.value.inspections, report.shelfCode, report);
	};

	const stopSimulation = () => {
		stopRobot?.();
		stopRobot = null;
		running.value = false;
		inspectingCode.value = null;
	};

	const startSimulation = () => {
		if (!data.value) return;
		data.value.inspections = {};
		running.value = true;
		stopRobot = startMockRobot(
			data.value.shelves.map((s) => s.code),
			handleReport,
			stopSimulation,
		);
	};

	const resetInspections = () => {
		if (data.value && confirm("점검 결과를 모두 지울까요?")) data.value.inspections = {};
	};

	const summary = computed(() => {
		const list = (data.value?.shelves ?? []).map((s) => data.value!.inspections[s.code]);
		return {
			done: list.filter((i) => i?.status === "done").length,
			failed: list.filter((i) => i?.status === "failed").length,
			groups: (["misplaced", "issue", "check"] as GroupKey[]).map((key) => ({
				...GROUPS[key],
				count: list.reduce((sum, i) => sum + itemsOf(i, key).length, 0),
			})),
		};
	});

	const recodeShelf = (code: string) => {
		const shelf = selectedShelf.value;
		if (!shelf || code === shelf.code) return;
		if (data.value!.shelves.some((s) => s.code === code)) {
			alert(`${code}는 이미 다른 서가에서 사용 중입니다.`);
			return;
		}
		shelf.code = code;
	};

	const setMode = (value: Mode) => {
		stopSimulation();
		mode.value = value;
		selectedId.value = null;
	};

	const setTool = (value: Tool) => {
		tool.value = value;
		if (value !== "select") selectedId.value = null;
	};

	// http 환경(휴대폰에서 IP로 접속)에서는 crypto.randomUUID를 쓸 수 없음
	const createId = () => `shelf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

	const nextName = () => {
		const numbers = data.value!.shelves.map((s) => Number(/^(\d+)번 서가$/.exec(s.name)?.[1] ?? 0));
		return `${Math.max(0, ...numbers) + 1}번 서가`;
	};

	// 연속으로 그릴 수 있게 새로 만든 서가는 선택하지 않음
	const createShelf = (shape: ShapeGeometry) => {
		data.value!.shelves.push({
			id: createId(),
			name: nextName(),
			code: nextCode(data.value!.shelves),
			shape,
		});
	};

	const updateShape = (id: string, shape: ShapeGeometry) => {
		const shelf = data.value!.shelves.find((s) => s.id === id);
		if (shelf) shelf.shape = shape;
	};

	const duplicateShelf = () => {
		const source = selectedShelf.value;
		if (!source || !data.value) return;

		// 가로로 긴 서가는 아래, 세로로 긴 서가는 오른쪽에 복제
		const b = getBounds(source.shape);
		const horizontal = b.width >= b.height;
		const copy: Shelf = {
			id: createId(),
			name: nextName(),
			code: nextCode(data.value.shelves),
			shape: moveShape(
				source.shape,
				horizontal ? 0 : b.width + 8,
				horizontal ? b.height + 8 : 0,
				data.value.drawing,
			),
		};
		data.value.shelves.push(copy);
		tool.value = "select";
		selectedId.value = copy.id;
	};

	const removeShelf = () => {
		const shelf = selectedShelf.value;
		if (!shelf || !data.value || !confirm(`${shelf.name}를 삭제할까요?`)) return;

		data.value.shelves = data.value.shelves.filter((s) => s.id !== shelf.id);
		delete data.value.inspections[shelf.code];
		selectedId.value = null;
	};

	// 색상 경계값 확인용 수동 입력
	const setCount = (code: string, count: number | null) => {
		if (!data.value) return;
		if (count === null) {
			delete data.value.inspections[code];
			return;
		}
		data.value.inspections[code] = {
			status: "done",
			inspectedAt: new Date().toISOString(),
			normalCount: 0,
			items: Array.from({ length: count }, (_, i) => ({
				itemId: `${code}-TEST-${i + 1}`,
				title: `테스트 도서 ${i + 1}`,
				code: "S02" as const,
				homeShelfCode: "다른 서가",
			})),
		};
	};

	const exportJson = () => {
		const blob = new Blob([JSON.stringify(data.value, null, 2)], { type: "application/json" });
		const link = document.createElement("a");
		link.href = URL.createObjectURL(blob);
		link.download = "floor-plan-shelves.json";
		link.click();
		setTimeout(() => URL.revokeObjectURL(link.href), 1000);
	};

	const importJson = async (event: Event) => {
		const input = event.target as HTMLInputElement;
		const file = input.files?.[0];
		input.value = "";
		if (!file || !data.value) return;

		try {
			const imported = parseData(await file.text(), data.value.drawing);
			if (data.value.shelves.length && !confirm("현재 서가 데이터를 덮어쓸까요?")) return;
			selectedId.value = null;
			stopSimulation();
			data.value = imported;
			errorMessage.value = "";
		} catch (error) {
			errorMessage.value = `가져오기 실패: ${(error as Error).message}`;
		}
	};

	const onKeyDown = (event: KeyboardEvent) => {
		const target = event.target as HTMLElement;
		const shelf = selectedShelf.value;
		if (["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)) return;
		if (mode.value !== "edit" || !shelf || !data.value) return;

		const step = event.shiftKey ? 10 : 1;
		const arrows: Record<string, [number, number]> = {
			ArrowLeft: [-step, 0],
			ArrowRight: [step, 0],
			ArrowUp: [0, -step],
			ArrowDown: [0, step],
		};

		if (event.key === "Delete" || event.key === "Backspace") removeShelf();
		else if (event.key === "Escape") selectedId.value = null;
		else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "d") duplicateShelf();
		else if (arrows[event.key]) {
			shelf.shape = moveShape(shelf.shape, ...arrows[event.key], data.value.drawing);
		} else return;
		event.preventDefault();
	};

	watch(
		data,
		(value) => {
			if (!value) return;
			try {
				saveData(value);
			} catch (error) {
				errorMessage.value = "저장에 실패했습니다. JSON으로 내보내 백업해 주세요.";
			}
		},
		{ deep: true },
	);

	onMounted(() => {
		window.addEventListener("keydown", onKeyDown);

		const image = new Image();
		image.onload = () => {
			try {
				data.value = loadData({
					fileName: IMAGE_FILE,
					width: image.naturalWidth,
					height: image.naturalHeight,
				});
			} catch (error) {
				// 손상된 저장 데이터는 덮어쓰지 않고 알려준다
				errorMessage.value = `저장 데이터 불러오기 실패: ${(error as Error).message}`;
			}
		};
		image.onerror = () => (errorMessage.value = `도면을 찾을 수 없습니다: ${IMAGE_SRC}`);
		image.src = IMAGE_SRC;
	});

	onBeforeUnmount(() => {
		stopSimulation();
		window.removeEventListener("keydown", onKeyDown);
	});
</script>

<style scoped lang="scss">
	.editor-page {
		padding: 16px;
	}

	.page-header h2 {
		margin: 0;
		color: var(--text-h);
	}

	.toolbar,
	.group,
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}

	.toolbar {
		gap: 16px;

		button {
			min-height: 44px;
			padding: 0 14px;
			border: 1px solid var(--border);
			border-radius: 6px;
			background: var(--bg);
			color: var(--text-h);
			cursor: pointer;

			&.active {
				border-color: #1d4ed8;
				background: #1d4ed8;
				color: #fff;
			}
		}
	}

	.simulation {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 16px;
		margin-top: 12px;
		font-weight: 600;

		button {
			min-height: 44px;
			padding: 0 14px;
			cursor: pointer;
		}
	}

	.hint {
		font-size: 14px;
	}

	.workspace {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 320px;
		gap: 16px;
		align-items: start;
	}

	.panel-placeholder {
		padding: 16px;
		border: 1px dashed var(--border);
		border-radius: 8px;
	}

	.legend {
		gap: 8px 16px;
		padding: 0;
		list-style: none;
		font-size: 14px;

		li {
			display: flex;
			align-items: center;
			gap: 6px;
		}
	}

	.chip {
		width: 16px;
		height: 16px;
		border: 1px solid #334155;
		border-radius: 3px;

		&.uninspected {
			border-style: dashed;
			background: repeating-linear-gradient(45deg, #fff 0 3px, #64748b 3px 5px);
		}
	}

	.chip.inspecting {
		background: #3b82f6;
	}

	.chip.failed {
		border: 2px dashed #dc2626;
	}

	.error {
		color: #dc2626;
		font-weight: 600;
	}

	@media (max-width: 800px) {
		.editor-page {
			padding: 12px 12px 48vh; // 하단 패널에 가려지지 않게
		}

		.workspace {
			grid-template-columns: minmax(0, 1fr);
		}

		.panel-placeholder {
			display: none;
		}
	}
</style>
