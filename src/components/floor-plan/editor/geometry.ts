import type { Drawing, Point, ShapeGeometry } from "./types";

export const clamp = (value: number, min: number, max: number) =>
	Math.max(min, Math.min(value, max));

export const getBounds = (shape: ShapeGeometry) => {
	if (shape.type === "rect") {
		return { x: shape.x, y: shape.y, width: shape.width, height: shape.height };
	}
	if (shape.type === "circle") {
		const size = shape.r * 2;
		return { x: shape.cx - shape.r, y: shape.cy - shape.r, width: size, height: size };
	}
	const xs = shape.points.map((p) => p.x);
	const ys = shape.points.map((p) => p.y);
	const x = Math.min(...xs);
	const y = Math.min(...ys);
	return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
};

export const getCenter = (shape: ShapeGeometry): Point => {
	const b = getBounds(shape);
	return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

// 도형 이동 (도면 밖으로 나가지 않게 제한)
export const moveShape = (
	shape: ShapeGeometry,
	dx: number,
	dy: number,
	drawing: Drawing,
): ShapeGeometry => {
	const b = getBounds(shape);
	const mx = Math.round(clamp(dx, -b.x, drawing.width - b.x - b.width));
	const my = Math.round(clamp(dy, -b.y, drawing.height - b.y - b.height));

	if (shape.type === "rect") return { ...shape, x: shape.x + mx, y: shape.y + my };
	if (shape.type === "circle") return { ...shape, cx: shape.cx + mx, cy: shape.cy + my };
	return { type: "polygon", points: shape.points.map((p) => ({ x: p.x + mx, y: p.y + my })) };
};

export const rectFromPoints = (a: Point, b: Point): ShapeGeometry => ({
	type: "rect",
	x: Math.round(Math.min(a.x, b.x)),
	y: Math.round(Math.min(a.y, b.y)),
	width: Math.round(Math.abs(a.x - b.x)),
	height: Math.round(Math.abs(a.y - b.y)),
});

export const circleFromPoints = (
	center: Point,
	edge: Point,
	drawing: Drawing,
): ShapeGeometry => {
	const maxR = Math.min(
		center.x,
		center.y,
		drawing.width - center.x,
		drawing.height - center.y,
	);
	return {
		type: "circle",
		cx: Math.round(center.x),
		cy: Math.round(center.y),
		r: Math.floor(clamp(Math.hypot(edge.x - center.x, edge.y - center.y), 0, maxR)),
	};
};
