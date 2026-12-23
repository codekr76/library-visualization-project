import type { StatusCode } from "./status";

export type ShapeGeometry =
	| { type: "rect"; x: number; y: number; width: number; height: number }
	| { type: "circle"; cx: number; cy: number; r: number }
	| { type: "polygon"; points: Point[] };

export interface Point {
	x: number;
	y: number;
}

export interface Shelf {
	id: string; // 내부 ID (이름을 바꿔도 유지)
	name: string; // 화면 표시 이름
	code: string; // 로봇이 보내는 서가 코드 (예: A-001)
	shape: ShapeGeometry; // 원본 이미지 픽셀 좌표
}

// 로봇이 보내는 자료 1건 (정상 자료는 권수만 받음)
export interface InspectionItem {
	itemId: string;
	title: string;
	code: StatusCode;
	homeShelfCode: string; // 원래 있어야 할 서가
	face?: "front" | "back"; // 면별 로그가 붙을 때 사용
}

export interface Inspection {
	status: "done" | "failed";
	inspectedAt: string;
	normalCount: number;
	items: InspectionItem[];
}

// 서가 하나가 시작/종료될 때마다 받는 메시지 (형식 확정 전 초안)
export type RobotReport = { shelfCode: string } & (
	| { status: "inspecting" }
	| Inspection
);

export interface Drawing {
	fileName: string;
	width: number;
	height: number;
}

export interface FloorPlanData {
	version: 2;
	drawing: Drawing;
	shelves: Shelf[];
	inspections: Record<string, Inspection>; // key: Shelf.code, 없으면 미점검
}

export type Mode = "view" | "edit";
export type Tool = "select" | "rect" | "circle" | "polygon";
