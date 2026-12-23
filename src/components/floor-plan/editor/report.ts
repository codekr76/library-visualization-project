import type { Inspection, InspectionItem } from "./types";
import { STATUS, type GroupKey } from "./status";

// 특정 상태 그룹의 도서만 골라내기
export const itemsOf = (
	inspection: Inspection | undefined,
	group: GroupKey,

	// 점검된 도서 목록에서 group이 일치하는 도서만 추출
): InspectionItem[] =>
	inspection?.items.filter((item) => STATUS[item.code]?.group === group) ??
	[];

// 서가 하나의 점검 결과를 반영
export const applyReport = (
	inspections: Record<string, Inspection>,
	shelfCode: string,
	report: Inspection,
) => {
	const others = Object.entries(inspections).filter(
		([code]) => code !== shelfCode,
	);
	const foundElsewhere = new Set(
		others.flatMap(([, i]) =>
			i.items
				.filter((item) => item.code !== "L02")
				.map((item) => item.itemId),
		),
	);
	const foundHere = new Set(
		report.items
			.filter((item) => item.code !== "L02")
			.map((item) => item.itemId),
	);

	// 미발견이던 자료가 여기서 발견되면 원래 서가의 미발견에서 제거
	for (const [, inspection] of others) {
		inspection.items = inspection.items.filter(
			(item) => item.code !== "L02" || !foundHere.has(item.itemId),
		);
	}

	inspections[shelfCode] = {
		status: report.status,
		inspectedAt: report.inspectedAt,
		normalCount: report.normalCount,
		// 이미 다른 서가에서 발견된 자료는 미발견으로 표시하지 않음
		items: report.items.filter(
			(item) => item.code !== "L02" || !foundElsewhere.has(item.itemId),
		),
	};
};
