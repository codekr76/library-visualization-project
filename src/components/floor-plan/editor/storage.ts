import type { Drawing, FloorPlanData, ShapeGeometry, Shelf } from "./types";
import { STATUS } from "./status";

// 저장·불러오기

// 도면 파일/크기가 바뀌면 다른 키를 사용 → 좌표가 섞이지 않음
const storageKey = (d: Drawing) =>
	`floor-plan-editor:v1:${d.fileName}:${d.width}x${d.height}`;

export const emptyData = (drawing: Drawing): FloorPlanData => ({
	version: 2,
	drawing,
	shelves: [],
	inspections: {},
});

const isNum = (v: unknown) => typeof v === "number" && Number.isFinite(v);

const isShape = (s: any): s is ShapeGeometry => {
	if (s?.type === "rect") return [s.x, s.y, s.width, s.height].every(isNum);
	if (s?.type === "circle") return [s.cx, s.cy, s.r].every(isNum);
	if (s?.type === "polygon") {
		return (
			Array.isArray(s.points) &&
			s.points.length >= 3 &&
			s.points.every((p: any) => isNum(p?.x) && isNum(p?.y))
		);
	}
	return false;
};

export const parseData = (json: string, drawing: Drawing): FloorPlanData => {
	const data = JSON.parse(json);
	const d = data?.drawing;

	if (![1, 2].includes(data?.version) || !Array.isArray(data.shelves)) {
		throw new Error("평면도 데이터 형식이 아닙니다.");
	}
	if (
		d?.fileName !== drawing.fileName ||
		d?.width !== drawing.width ||
		d?.height !== drawing.height
	) {
		throw new Error("다른 도면을 기준으로 만든 좌표입니다.");
	}
	const validShelves = data.shelves.every(
		(s: any) =>
			typeof s?.id === "string" &&
			typeof s?.name === "string" &&
			isShape(s.shape),
	);
	if (!validShelves) throw new Error("서가 데이터가 손상되었습니다.");

	// v1: 서가 코드가 없고 테스트 결과만 있음 → 영역은 유지하고 코드를 부여
	if (data.version === 1) {
		const shelves: Shelf[] = [];
		for (const s of data.shelves) {
			shelves.push({ ...s, code: nextCode(shelves) });
		}
		return { version: 2, drawing, shelves, inspections: {} };
	}

	const validInspections = Object.values(data.inspections ?? {}).every(
		(i: any) =>
			Array.isArray(i?.items) &&
			i.items.every((item: any) => item?.code in STATUS),
	);
	if (
		!validInspections ||
		!data.shelves.every((s: any) => typeof s.code === "string")
	) {
		throw new Error("점검 데이터가 손상되었습니다.");
	}
	return { ...data, inspections: data.inspections ?? {} };
};

export const nextCode = (shelves: Shelf[]) => {
	const numbers = shelves.map((s) =>
		Number(/^A-(\d+)$/.exec(s.code)?.[1] ?? 0),
	);
	return `A-${String(Math.max(0, ...numbers) + 1).padStart(3, "0")}`;
};

export const loadData = (drawing: Drawing): FloorPlanData => {
	const saved = localStorage.getItem(storageKey(drawing));
	return saved ? parseData(saved, drawing) : emptyData(drawing);
};

export const saveData = (data: FloorPlanData) => {
	localStorage.setItem(storageKey(data.drawing), JSON.stringify(data));
};
