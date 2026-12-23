<template>
	<div class="canvas-wrap">
		<svg
			ref="svgRef"
			class="canvas"
			:class="`tool-${activeTool}`"
			:viewBox="`0 0 ${drawing.width} ${drawing.height}`"
			:style="{ aspectRatio: `${drawing.width} / ${drawing.height}` }"
			@pointerdown="onPointerDown"
			@pointermove="onPointerMove"
			@pointerup="onPointerUp"
			@pointercancel="onPointerCancel"
			@pointerleave="hoveredId = null"
			@wheel.prevent="onWheel"
			@contextmenu.prevent
		>
			<defs>
				<pattern
					id="uninspected-hatch"
					patternUnits="userSpaceOnUse"
					patternTransform="rotate(45)"
					:width="6 * unit"
					:height="6 * unit"
				>
					<rect :width="6 * unit" :height="6 * unit" fill="#fff" />
					<rect :width="2 * unit" :height="6 * unit" fill="#64748b" />
				</pattern>
			</defs>

			<g :transform="`translate(${view.x} ${view.y}) scale(${view.scale})`">
				<image :href="src" :width="drawing.width" :height="drawing.height" />

				<g
					v-for="item in items"
					:key="item.id"
					class="shelf"
					:data-shelf-id="item.id"
					:data-testid="`shelf-${item.name}`"
				>
					<!-- 터치하기 쉽게 만드는 투명 테두리 -->
					<component :is="item.tag" v-bind="item.attrs" class="hit-area" />
					<component
						:is="item.tag"
						v-bind="item.attrs"
						class="shape"
						:class="{
							uninspected: !item.level,
							failed: item.failed,
							inspecting: item.inspecting,
							selected: item.id === selectedId,
						}"
						:fill="item.level ? item.level.color : 'url(#uninspected-hatch)'"
					/>
				</g>

				<!-- 권수 라벨: 확대했거나, 마우스를 올렸거나, 선택했을 때 -->
				<g v-for="item in labelItems" :key="`label-${item.id}`" class="label">
					<rect
						:x="item.center.x - item.labelWidth / 2"
						:y="item.center.y - 9 * unit"
						:width="item.labelWidth"
						:height="18 * unit"
						:rx="4 * unit"
					/>
					<text :x="item.center.x" :y="item.center.y" :font-size="11 * unit">
						{{ item.label }}
					</text>
				</g>

				<!-- 그리는 중인 도형 -->
				<component
					v-if="draft"
					:is="toElement(draft).tag"
					v-bind="toElement(draft).attrs"
					class="draft"
				/>
				<template v-if="polygonPoints.length">
					<polyline
						class="draft"
						:points="polygonPoints.map((p) => `${p.x},${p.y}`).join(' ')"
					/>
					<circle
						v-for="(p, index) in polygonPoints"
						:key="index"
						class="vertex"
						:cx="p.x"
						:cy="p.y"
						:r="(index === 0 ? 7 : 4) * unit"
					/>
				</template>

				<!-- 크기 조절 핸들 -->
				<template v-if="selection">
					<rect class="selection-box" v-bind="selection.box" />
					<g
						v-for="handle in selection.handles"
						:key="handle.key"
						:data-handle="handle.key"
						:class="`handle handle-${handle.key}`"
					>
						<circle class="handle-hit" :cx="handle.x" :cy="handle.y" :r="14 * unit" />
						<circle class="handle-dot" :cx="handle.x" :cy="handle.y" :r="6 * unit" />
					</g>
				</template>
			</g>
		</svg>

		<div class="zoom-controls">
			<button type="button" aria-label="확대" @click="zoomByButton(1.5)">＋</button>
			<button type="button" aria-label="축소" @click="zoomByButton(1 / 1.5)">－</button>
			<button type="button" @click="resetView">맞춤</button>
			<span>{{ Math.round(view.scale * 100) }}%</span>
		</div>

		<div v-if="polygonPoints.length" class="polygon-controls">
			<span>점 {{ polygonPoints.length }}개</span>
			<button type="button" :disabled="polygonPoints.length < 3" @click="finishPolygon">
				완료
			</button>
			<button type="button" @click="polygonPoints.pop()">마지막 점 취소</button>
			<button type="button" @click="polygonPoints = []">취소</button>
		</div>
	</div>
</template>

<script setup lang="ts">
	import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
	import type { Drawing, Inspection, Mode, Point, ShapeGeometry, Shelf, Tool } from "./types";
	import { getLevel } from "./levels";
	import { itemsOf } from "./report";
	import {
		circleFromPoints,
		clamp,
		getBounds,
		getCenter,
		moveShape,
		rectFromPoints,
	} from "./geometry";

	const props = defineProps<{
		src: string;
		drawing: Drawing;
		shelves: Shelf[];
		inspections: Record<string, Inspection>;
		selectedId: string | null;
		mode: Mode;
		tool: Tool;
		inspectingCode: string | null;
	}>();

	const emit = defineEmits<{
		select: [id: string | null];
		create: [shape: ShapeGeometry];
		update: [id: string, shape: ShapeGeometry];
	}>();

	const MIN_SCALE = 1;
	const MAX_SCALE = 10;
	const TAP_SLOP = 6; // px: 이보다 적게 움직이면 클릭/탭

	const svgRef = ref<SVGSVGElement | null>(null);
	const view = reactive({ x: 0, y: 0, scale: 1 });
	const baseRatio = ref(1); // 확대 100%일 때 화면 px / 이미지 px

	// 화면 1px에 해당하는 이미지 좌표 길이 (핸들·글자 크기 고정용)
	const unit = computed(() => 1 / (baseRatio.value * view.scale));
	const activeTool = computed<Tool>(() => (props.mode === "edit" ? props.tool : "select"));

	const hoveredId = ref<string | null>(null);
	const draft = ref<ShapeGeometry | null>(null);
	const preview = ref<{ id: string; shape: ShapeGeometry } | null>(null);
	const polygonPoints = ref<Point[]>([]);

	type Gesture =
		| { type: "pan" }
		| { type: "move"; id: string; origin: ShapeGeometry }
		| { type: "resize"; id: string; handle: string; origin: ShapeGeometry }
		| { type: "draw" };

	let gesture: Gesture | null = null;
	let startClient: Point = { x: 0, y: 0 };
	let lastClient: Point = { x: 0, y: 0 };
	let startImage: Point = { x: 0, y: 0 };
	let moved = false;
	let pinched = false; // 두 손가락 조작 후 손을 모두 뗄 때까지 무시
	const pointers = new Map<number, Point>();

	// ---------- 좌표 변환 ----------
	const toViewBox = (client: Point): Point => {
		const matrix = svgRef.value!.getScreenCTM()!.inverse();
		const p = new DOMPoint(client.x, client.y).matrixTransform(matrix);
		return { x: p.x, y: p.y };
	};

	const toImage = (client: Point): Point => {
		const p = toViewBox(client);
		return {
			x: clamp((p.x - view.x) / view.scale, 0, props.drawing.width),
			y: clamp((p.y - view.y) / view.scale, 0, props.drawing.height),
		};
	};

	// ---------- 확대 / 이동 ----------
	const clampView = () => {
		view.x = clamp(view.x, props.drawing.width * (1 - view.scale), 0);
		view.y = clamp(view.y, props.drawing.height * (1 - view.scale), 0);
	};

	const zoomAt = (center: Point, factor: number) => {
		const next = clamp(view.scale * factor, MIN_SCALE, MAX_SCALE);
		const ratio = next / view.scale;
		view.x = center.x - (center.x - view.x) * ratio;
		view.y = center.y - (center.y - view.y) * ratio;
		view.scale = next;
		clampView();
	};

	const panBy = (from: Point, to: Point) => {
		const a = toViewBox(from);
		const b = toViewBox(to);
		view.x += b.x - a.x;
		view.y += b.y - a.y;
		clampView();
	};

	const zoomByButton = (factor: number) =>
		zoomAt({ x: props.drawing.width / 2, y: props.drawing.height / 2 }, factor);

	const resetView = () => Object.assign(view, { x: 0, y: 0, scale: 1 });

	const onWheel = (event: WheelEvent) => {
		zoomAt(toViewBox({ x: event.clientX, y: event.clientY }), event.deltaY < 0 ? 1.2 : 1 / 1.2);
	};

	// ---------- 포인터 (마우스 + 터치 공통) ----------
	const findShelf = (id: string) => props.shelves.find((s) => s.id === id);

	const cancelGesture = () => {
		gesture = null;
		draft.value = null;
		preview.value = null;
	};

	const onPointerDown = (event: PointerEvent) => {
		const client = { x: event.clientX, y: event.clientY };
		svgRef.value!.setPointerCapture(event.pointerId);
		pointers.set(event.pointerId, client);

		if (pointers.size > 1) {
			pinched = true;
			cancelGesture();
			return;
		}

		startClient = lastClient = client;
		startImage = toImage(client);
		moved = false;

		// 가운데/오른쪽 버튼은 어떤 도구에서든 화면 이동
		if (event.button !== 0) {
			gesture = { type: "pan" };
			return;
		}

		const tool = activeTool.value;

		if (tool === "rect" || tool === "circle") {
			gesture = { type: "draw" };
			return;
		}

		const target = event.target as Element;

		if (props.mode === "edit" && tool === "select") {
			const handle = target.closest("[data-handle]")?.getAttribute("data-handle");
			const selected = props.selectedId ? findShelf(props.selectedId) : undefined;

			if (handle && selected) {
				gesture = { type: "resize", id: selected.id, handle, origin: selected.shape };
				return;
			}

			const id = target.closest("[data-shelf-id]")?.getAttribute("data-shelf-id");
			const shelf = id ? findShelf(id) : undefined;

			if (shelf) {
				emit("select", shelf.id);
				gesture = { type: "move", id: shelf.id, origin: shelf.shape };
				return;
			}
		}

		gesture = { type: "pan" };
	};

	const resizeShape = (origin: ShapeGeometry, handle: string, point: Point): ShapeGeometry => {
		if (origin.type === "circle") {
			// 핸들은 원 바깥에 있으므로 이동한 거리만큼 반지름 변경
			const r = Math.max(3, origin.r + point.x - startImage.x);
			return circleFromPoints({ x: origin.cx, y: origin.cy }, { x: origin.cx + r, y: origin.cy }, props.drawing);
		}
		if (origin.type !== "rect") return origin;

		const dx = point.x - startImage.x;
		const dy = point.y - startImage.y;
		let left = origin.x;
		let top = origin.y;
		let right = origin.x + origin.width;
		let bottom = origin.y + origin.height;

		if (handle.includes("w")) left = clamp(left + dx, 0, right - 3);
		if (handle.includes("e")) right = clamp(right + dx, left + 3, props.drawing.width);
		if (handle.includes("n")) top = clamp(top + dy, 0, bottom - 3);
		if (handle.includes("s")) bottom = clamp(bottom + dy, top + 3, props.drawing.height);

		return rectFromPoints({ x: left, y: top }, { x: right, y: bottom });
	};

	const onPointerMove = (event: PointerEvent) => {
		const client = { x: event.clientX, y: event.clientY };

		if (event.pointerType === "mouse") {
			hoveredId.value =
				(event.target as Element).closest?.("[data-shelf-id]")?.getAttribute("data-shelf-id") ??
				null;
		}

		if (!pointers.has(event.pointerId)) return;

		// 두 손가락: 확대 + 이동
		if (pointers.size === 2) {
			const [a1, b1] = [...pointers.values()];
			pointers.set(event.pointerId, client);
			const [a2, b2] = [...pointers.values()];
			const mid = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
			const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) || 1;

			panBy(mid(a1, b1), mid(a2, b2));
			zoomAt(toViewBox(mid(a2, b2)), dist(a2, b2) / dist(a1, b1));
			return;
		}

		pointers.set(event.pointerId, client);
		if (!gesture || pinched) return;

		if (Math.hypot(client.x - startClient.x, client.y - startClient.y) > TAP_SLOP) {
			moved = true;
		}
		if (!moved) return;

		const point = toImage(client);

		if (gesture.type === "pan") {
			panBy(lastClient, client);
		} else if (gesture.type === "move") {
			preview.value = {
				id: gesture.id,
				shape: moveShape(gesture.origin, point.x - startImage.x, point.y - startImage.y, props.drawing),
			};
		} else if (gesture.type === "resize") {
			preview.value = { id: gesture.id, shape: resizeShape(gesture.origin, gesture.handle, point) };
		} else {
			draft.value =
				activeTool.value === "circle"
					? circleFromPoints(startImage, point, props.drawing)
					: rectFromPoints(startImage, point);
		}
		lastClient = client;
	};

	const handleTap = (event: PointerEvent) => {
		if (activeTool.value === "polygon") {
			const point = toImage({ x: event.clientX, y: event.clientY });
			const first = polygonPoints.value[0];

			// 첫 점을 다시 누르면 완성
			if (
				first &&
				polygonPoints.value.length >= 3 &&
				Math.hypot(point.x - first.x, point.y - first.y) < 14 * unit.value
			) {
				finishPolygon();
				return;
			}
			polygonPoints.value.push({ x: Math.round(point.x), y: Math.round(point.y) });
			return;
		}

		// 포인터 캡처 중에는 event.target이 svg이므로 좌표로 다시 찾는다
		const element = document.elementFromPoint(event.clientX, event.clientY);
		emit("select", element?.closest("[data-shelf-id]")?.getAttribute("data-shelf-id") ?? null);
	};

	const endPointer = (event: PointerEvent) => {
		pointers.delete(event.pointerId);
		if (pointers.size === 0) pinched = false;
	};

	const onPointerUp = (event: PointerEvent) => {
		if (!pointers.has(event.pointerId)) return;

		if (gesture && !pinched) {
			if (gesture.type === "pan" && !moved && event.button === 0) {
				handleTap(event);
			} else if (gesture.type === "draw" && draft.value) {
				const b = getBounds(draft.value);
				if (b.width >= 3 && b.height >= 3) emit("create", draft.value);
			} else if (preview.value) {
				emit("update", preview.value.id, preview.value.shape);
			}
		}
		cancelGesture();
		endPointer(event);
	};

	const onPointerCancel = (event: PointerEvent) => {
		cancelGesture();
		endPointer(event);
	};

	const finishPolygon = () => {
		if (polygonPoints.value.length < 3) return;
		emit("create", { type: "polygon", points: [...polygonPoints.value] });
		polygonPoints.value = [];
	};

	// ---------- 화면 표시용 데이터 ----------
	const toElement = (shape: ShapeGeometry) => {
		if (shape.type === "rect") {
			const { type, ...attrs } = shape;
			return { tag: "rect", attrs };
		}
		if (shape.type === "circle") {
			return { tag: "circle", attrs: { cx: shape.cx, cy: shape.cy, r: shape.r } };
		}
		return { tag: "polygon", attrs: { points: shape.points.map((p) => `${p.x},${p.y}`).join(" ") } };
	};

	const items = computed(() =>
		props.shelves.map((shelf) => {
			const shape = preview.value?.id === shelf.id ? preview.value.shape : shelf.shape;
			const inspection = props.inspections[shelf.code];
			const inspecting = shelf.code === props.inspectingCode;
			const failed = inspection?.status === "failed";
			const state = inspecting
				? "점검 중"
				: failed
					? "점검 실패"
					: inspection
						? `오배가 ${itemsOf(inspection, "misplaced").length}권`
						: "미점검";
			const label = `${shelf.name} · ${state}`;
			return {
				id: shelf.id,
				name: shelf.name,
				shape,
				...toElement(shape),
				level: getLevel(inspection),
				inspecting,
				failed,
				label,
				labelWidth: (label.length * 9 + 10) * unit.value,
				center: getCenter(shape),
			};
		}),
	);

	const labelItems = computed(() =>
		items.value.filter(
			(item) =>
				!preview.value &&
				(item.id === hoveredId.value ||
					item.inspecting ||
					// 편집 중 선택한 도형은 라벨이 가리지 않게 숨김
					(props.mode === "view" && (item.id === props.selectedId || view.scale >= 3))),
		),
	);

	// 선택 상자와 핸들은 도형보다 조금 바깥에 둔다 (얇은 서가도 이동 가능하도록)
	const selection = computed(() => {
		if (props.mode !== "edit" || activeTool.value !== "select") return null;
		const item = items.value.find((i) => i.id === props.selectedId);
		if (!item) return null;

		const b = getBounds(item.shape);
		const pad = 12 * unit.value;
		const x1 = b.x - pad;
		const y1 = b.y - pad;
		const x2 = b.x + b.width + pad;
		const y2 = b.y + b.height + pad;

		const handles =
			item.shape.type === "rect"
				? [
						{ key: "nw", x: x1, y: y1 },
						{ key: "ne", x: x2, y: y1 },
						{ key: "sw", x: x1, y: y2 },
						{ key: "se", x: x2, y: y2 },
					]
				: item.shape.type === "circle"
					? [{ key: "e", x: x2, y: (y1 + y2) / 2 }]
					: [];

		return { box: { x: x1, y: y1, width: x2 - x1, height: y2 - y1 }, handles };
	});

	watch([() => props.tool, () => props.mode], () => {
		polygonPoints.value = [];
		cancelGesture();
	});

	// ---------- 키보드 ----------
	const onKeyDown = (event: KeyboardEvent) => {
		if (!polygonPoints.value.length) return;
		if (event.key === "Enter") finishPolygon();
		else if (event.key === "Escape") polygonPoints.value = [];
		else if (event.key === "Backspace") polygonPoints.value.pop();
		else return;
		event.preventDefault();
	};

	let observer: ResizeObserver | null = null;

	onMounted(() => {
		observer = new ResizeObserver(() => {
			const ratio = svgRef.value?.getScreenCTM()?.a;
			if (ratio) baseRatio.value = ratio;
		});
		observer.observe(svgRef.value!);
		window.addEventListener("keydown", onKeyDown);
	});

	onBeforeUnmount(() => {
		observer?.disconnect();
		window.removeEventListener("keydown", onKeyDown);
	});
</script>

<style scoped lang="scss">
	.canvas-wrap {
		min-width: 0;
	}

	.canvas {
		display: block;
		width: 100%;
		max-height: 75vh;
		background: #fff;
		border: 1px solid var(--border);
		border-radius: 8px;
		touch-action: none; // 터치 시 페이지 스크롤 대신 도면 조작
		user-select: none;

		&.tool-rect,
		&.tool-circle,
		&.tool-polygon {
			cursor: crosshair;
		}
	}

	.shelf {
		cursor: pointer;
	}

	.hit-area {
		fill: none;
		stroke: transparent;
		stroke-width: 8px;
		pointer-events: stroke;
		vector-effect: non-scaling-stroke;
	}

	.shape {
		fill-opacity: 0.8;
		stroke: #334155;
		stroke-width: 1px;
		vector-effect: non-scaling-stroke;

		&.uninspected {
			stroke-dasharray: 4 3;
		}

		&.failed {
			stroke: #dc2626;
			stroke-width: 3px;
		}

		&.inspecting {
			fill: #3b82f6;
			stroke: #1d4ed8;
			stroke-width: 4px;
			animation: blink 0.8s ease-in-out infinite alternate;
		}

		&.selected {
			stroke: #1d4ed8;
			stroke-width: 3px;
		}
	}

	@keyframes blink {
		to {
			fill-opacity: 0.25;
		}
	}

	.label,
	.draft,
	.vertex {
		pointer-events: none;
	}

	.label {
		rect {
			fill: #111827;
			fill-opacity: 0.85;
		}

		text {
			fill: #fff;
			text-anchor: middle;
			dominant-baseline: central;
		}
	}

	.draft {
		fill: rgba(33, 150, 243, 0.2);
		stroke: #1d4ed8;
		stroke-width: 2px;
		vector-effect: non-scaling-stroke;
	}

	.vertex {
		fill: #1d4ed8;
	}

	.selection-box {
		fill: none;
		stroke: #1d4ed8;
		stroke-dasharray: 4 3;
		vector-effect: non-scaling-stroke;
		pointer-events: none;
	}

	.handle {
		cursor: nwse-resize;

		&-ne,
		&-sw {
			cursor: nesw-resize;
		}

		&-e {
			cursor: ew-resize;
		}
	}

	.handle-hit {
		fill: transparent;
	}

	.handle-dot {
		fill: #fff;
		stroke: #1d4ed8;
		stroke-width: 2px;
		vector-effect: non-scaling-stroke;
	}

	.zoom-controls,
	.polygon-controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		margin-top: 8px;

		button {
			min-width: 44px;
			min-height: 44px;
			padding: 0 12px;
			cursor: pointer;
		}
	}
</style>
