import type { Inspection } from "./types";
import { itemsOf } from "./report";

export const LEVELS = [
	{ max: 0, label: "0권 (정상)", color: "#d1d5db", text: "#111827" },
	{ max: 10, label: "1~10권 (양호)", color: "#fef3a5", text: "#111827" },
	{ max: 20, label: "11~20권 (낮은 수준)", color: "#facc15", text: "#111827" },
	{ max: 50, label: "21~50권 (주의)", color: "#fb923c", text: "#111827" },
	{ max: 100, label: "51~100권 (높은 수준)", color: "#ea580c", text: "#ffffff" },
	{ max: Infinity, label: "101권 이상 (집중 점검)", color: "#991b1b", text: "#ffffff" },
] as const;

// 색상은 오배가(S02+S03) 권수만 셈. 기록이 없거나 실패면 null
export const getLevel = (inspection?: Inspection) =>
	inspection?.status === "done"
		? LEVELS.find((level) => itemsOf(inspection, "misplaced").length <= level.max)!
		: null;
