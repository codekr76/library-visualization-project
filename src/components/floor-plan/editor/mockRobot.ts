// 가짜 로봇. 실제 연동 때는 이 파일만 WebSocket 등으로 교체하면 됩니다.
import type { InspectionItem, RobotReport } from "./types";
import type { StatusCode } from "./status";

// 그린 순서대로 반복: 색상 단계 전부 + 점검 실패
const MISPLACED_COUNTS = [0, 5, 15, 35, 75, 120, null];
const EXTRA_CODES: StatusCode[] = ["M02", "M04", "M08", "R02", "R03", "S04"];
const LOST_ITEM_ID = "BOOK-LOST-001";

const createReport = (codes: string[], index: number): RobotReport => {
	const shelfCode = codes[index];
	const count = MISPLACED_COUNTS[index % MISPLACED_COUNTS.length];
	const base = { shelfCode, inspectedAt: new Date().toISOString() };

	if (count === null) return { ...base, status: "failed", normalCount: 0, items: [] };

	const item = (i: number, code: StatusCode, homeShelfCode: string): InspectionItem => ({
		itemId: `${shelfCode}-${code}-${i + 1}`,
		title: `테스트 도서 ${i + 1}`,
		code,
		homeShelfCode,
	});

	const otherShelf = codes[(index + 1) % codes.length];
	const items = Array.from({ length: count }, (_, i) =>
		i % 3 === 2 ? item(i, "S03", shelfCode) : item(i, "S02", otherShelf),
	);
	if (index % 2 === 1) items.push(item(0, EXTRA_CODES[index % EXTRA_CODES.length], shelfCode));

	// 시나리오: 2번째 서가에서 미발견 → 4번째 서가에서 발견
	if (codes.length >= 4) {
		const lost = { itemId: LOST_ITEM_ID, title: "자리를 벗어난 도서", homeShelfCode: codes[1] };
		if (index === 1) items.push({ ...lost, code: "L02" });
		if (index === 3) items.push({ ...lost, code: "S02" });
	}

	return { ...base, status: "done", normalCount: 80 + ((index * 7) % 40), items };
};

export const startMockRobot = (
	shelfCodes: string[],
	onReport: (report: RobotReport) => void,
	onFinish: () => void,
	interval = 1200,
) => {
	let index = 0;
	let timer: ReturnType<typeof setTimeout>;

	const next = () => {
		if (index >= shelfCodes.length) return onFinish();
		onReport({ shelfCode: shelfCodes[index], status: "inspecting" });
		timer = setTimeout(() => {
			onReport(createReport(shelfCodes, index));
			index += 1;
			next();
		}, interval);
	};
	next();

	return () => clearTimeout(timer);
};
