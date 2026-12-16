<template>
	<div class="prototype-page">
		<header class="page-header">
			<h2>2D 도서관 평면도 프로토타입</h2>
			<p>Mediathek Puzzle Library</p>
		</header>

		<section class="floor-plan-container">
			<!-- 이미지 및 좌표 표시 영역 -->
			<div class="image-wrapper">
				<img
					ref="floorPlanRef"
					src="/images/mediathek-puzzle.jpg"
					alt="Mediathek Puzzle 도서관 평면도"
					class="floor-plan-image"
					@load="handleImageLoad"
					@click="handleImageClick"
				/>

				<!-- 클릭 위치 표시 -->
				<div
					v-if="selectedPoint"
					class="coordinate-marker"
					:style="{
						left: `${(selectedPoint.x / imageSize.width) * 100}%`,
						top: `${(selectedPoint.y / imageSize.height) * 100}%`,
					}"
				></div>
			</div>
		</section>

		<!-- 좌표 측정 도구 -->
		<section class="coordinate-panel">
			<div>
				<h3>좌표 측정 도구</h3>

				<template v-if="selectedPoint">
					<p>X 좌표 : {{ selectedPoint.x }} px</p>
					<p>Y 좌표 : {{ selectedPoint.y }} px</p>
				</template>

				<p v-else>평면도를 클릭하면 좌표가 표시됩니다.</p>
			</div>

			<button @click="resetPoint">좌표 초기화</button>
		</section>
	</div>
</template>

<script setup lang="ts">
	import { ref } from "vue";

	interface Coordinate {
		x: number;
		y: number;
	}

	const floorPlanRef = ref<HTMLImageElement | null>(null);

	const selectedPoint = ref<Coordinate | null>(null);

	// 원본 이미지 크기
	const imageSize = ref({
		width: 0,
		height: 0,
	});

	// 이미지 로드
	const handleImageLoad = (event: Event) => {
		const image = event.target as HTMLImageElement;

		imageSize.value = {
			width: image.naturalWidth,
			height: image.naturalHeight,
		};

		console.log("원본 이미지 너비:", image.naturalWidth);
		console.log("원본 이미지 높이:", image.naturalHeight);
	};

	// 이미지 클릭 좌표 계산
	const handleImageClick = (event: MouseEvent) => {
		const image = floorPlanRef.value;

		if (!image) return;

		const rect = image.getBoundingClientRect();

		// 화면 좌표를 원본 이미지 좌표로 변환
		const x = Math.floor(
			((event.clientX - rect.left) / rect.width) * image.naturalWidth,
		);

		const y = Math.floor(
			((event.clientY - rect.top) / rect.height) * image.naturalHeight,
		);

		selectedPoint.value = {
			x: Math.max(0, Math.min(x, image.naturalWidth - 1)),
			y: Math.max(0, Math.min(y, image.naturalHeight - 1)),
		};

		console.log("클릭 좌표:", selectedPoint.value);
	};

	// 좌표 초기화
	const resetPoint = () => {
		selectedPoint.value = null;
	};
</script>

<style scoped lang="scss">
	.prototype-page {
		padding: 24px;
	}

	.page-header {
		margin-bottom: 20px;

		h2 {
			margin-bottom: 8px;
		}

		p {
			color: #888;
			font-size: 14px;
		}
	}

	.floor-plan-container {
		width: 100%;
		min-height: 400px;
		padding: 20px;
		background-color: #f5f5f5;
		border: 1px solid #ddd;
		border-radius: 8px;
		display: flex;
		justify-content: center;
		align-items: center;
	}

	.image-wrapper {
		position: relative;
		display: inline-block;
		line-height: 0;
	}

	.floor-plan-image {
		display: block;
		max-width: 100%;
		max-height: 700px;
		width: auto;
		height: auto;
		object-fit: contain;
		cursor: crosshair;
	}

	.coordinate-marker {
		position: absolute;
		width: 16px;
		height: 16px;
		border: 2px solid red;
		border-radius: 50%;
		background-color: rgba(255, 0, 0, 0.2);
		transform: translate(-50%, -50%);
		pointer-events: none;
	}

	.coordinate-panel {
		margin-top: 20px;
		padding: 20px;
		border: 1px solid #ddd;
		border-radius: 8px;
		display: flex;
		justify-content: space-between;
		align-items: center;

		h3 {
			margin-bottom: 12px;
		}

		p {
			margin: 6px 0;
			color: #555;
		}

		button {
			padding: 8px 16px;
			border: 1px solid #ccc;
			border-radius: 4px;
			cursor: pointer;
		}
	}
</style>
