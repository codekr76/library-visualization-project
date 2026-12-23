// 기준: 장서점검_상태값_261217
export const GROUPS = {
	normal: { label: "정상", color: "#15803d" },
	misplaced: { label: "오배가", color: "#b45309" },
	issue: { label: "관리 이상", color: "#dc2626" },
	check: { label: "확인 필요", color: "#0e7490" },
	missing: { label: "소재불명", color: "#7c3aed" },
	other: { label: "별도 관리", color: "#64748b" },
} as const;

export type GroupKey = keyof typeof GROUPS;

export const STATUS = {
	M01: { label: "정상", group: "normal" },
	S02: { label: "위치 오배가", group: "misplaced" },
	S03: { label: "순서 오배가", group: "misplaced" },
	M02: { label: "미반납 배가", group: "issue" },
	M03: { label: "등록번호 중복", group: "issue" },
	M04: { label: "미등록 자료", group: "issue" },
	M05: { label: "제적자료 배가", group: "issue" },
	M06: { label: "소재불명자료 발견", group: "issue" },
	M07: { label: "소장처 불일치", group: "issue" },
	M08: { label: "식별정보 불일치", group: "issue" },
	M09: { label: "관리상태 불일치", group: "issue" },
	R02: { label: "부분 인식", group: "check" },
	R03: { label: "미인식", group: "check" },
	S04: { label: "배가 판정 불가", group: "check" },
	L02: { label: "미발견", group: "check" },
	L03: { label: "소재불명", group: "missing" },
	L04: { label: "정상 부재", group: "other" },
	P01: { label: "미점검", group: "other" },
	P02: { label: "점검 제외", group: "other" },
} as const satisfies Record<string, { label: string; group: GroupKey }>;

export type StatusCode = keyof typeof STATUS;
