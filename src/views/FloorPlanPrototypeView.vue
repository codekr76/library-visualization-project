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

				<!-- 첫 번째 클릭 위치 -->
				<div
					v-if="startPoint"
					class="coordinate-marker start-marker"
					:style="{
						left: `${(startPoint.x / imageSize.width) * 100}%`,
						top: `${(startPoint.y / imageSize.height) * 100}%`,
					}"
				></div>

				<!-- 두 번째 클릭 위치 -->
				<div
					v-if="endPoint"
					class="coordinate-marker end-marker"
					:style="{
						left: `${(endPoint.x / imageSize.width) * 100}%`,
						top: `${(endPoint.y / imageSize.height) * 100}%`,
					}"
				></div>

				<!-- 측정 완료된 전체 서가 영역 -->
				<template v-for="shelf in shelfBookList" :key="shelf.shelfId">
					<div
						v-if="shelf.coordinates"
						class="shelf-area-marker"
						:class="{
							'misplaced-shelf': shelf.misplacedBooks.length > 0,
						}"
						:style="{
							left: `${(shelf.coordinates.x / imageSize.width) * 100}%`,
							top: `${(shelf.coordinates.y / imageSize.height) * 100}%`,
							width: `${(shelf.coordinates.width / imageSize.width) * 100}%`,
							height: `${(shelf.coordinates.height / imageSize.height) * 100}%`,
						}"
						@click.stop="handleShelfClick(shelf.shelfId)"
					>
						<span class="shelf-area-label">
							{{ shelf.shelfId }}
						</span>
					</div>
				</template>
			</div>
		</section>

		<!-- 오배치 도서 상세정보 -->
		<section v-if="clickedShelfId" class="book-detail-panel">
			<div class="detail-header">
				<h3>{{ clickedShelfId }} 서가</h3>
				<button @click="closeBookDetail">닫기</button>
			</div>

			<p>오배치 도서: {{ selectedShelfBooks.length }}권</p>

			<!-- 오배치 도서 목록 -->
			<div class="book-list">
				<button
					v-for="book in selectedShelfBooks"
					:key="book.bookId"
					class="book-item"
					:class="{
						'selected-book': selectedBook?.bookId === book.bookId,
					}"
					@click="handleBookClick(book)"
				>
					{{ book.title }}
				</button>
			</div>

			<!-- 선택한 도서 상세정보 -->
			<div v-if="selectedBook" class="book-info">
				<h4>도서 상세정보</h4>

				<p>도서 ID : {{ selectedBook.bookId }}</p>
				<p>도서명 : {{ selectedBook.title }}</p>
				<p>등록 서가 : {{ selectedBook.registeredShelfId }}</p>
				<p>실제 서가 : {{ selectedBook.actualShelfId }}</p>
				<p class="error-text">상태 : 오배치</p>
			</div>
		</section>

		<!-- 좌표 측정 도구 -->
		<section class="coordinate-panel">
			<div>
				<h3>좌표 측정 도구</h3>

				<!-- 서가 선택 -->
				<div class="shelf-select">
					<label for="shelfId">측정할 서가</label>
					<select id="shelfId" v-model="selectedShelfId">
						<option
							v-for="shelf in shelfList"
							:key="shelf.shelfId"
							:value="shelf.shelfId"
						>
							{{ shelf.shelfId }} - {{ shelf.name }}
						</option>
					</select>
				</div>

				<template v-if="startPoint">
					<p>X 좌표 : {{ startPoint.x }} px</p>
					<p>Y 좌표 : {{ startPoint.y }} px</p>
				</template>

				<p v-else>평면도를 클릭하면 좌표가 표시됩니다.</p>
			</div>

			<button @click="resetPoint">좌표 초기화</button>
		</section>
	</div>
</template>

<script setup lang="ts">
	import { ref, watch, computed } from "vue";

	interface Shelf {
		shelfId: string;
		name: string;
		coordinates?: ShelfArea;
	}

	interface Book {
		bookId: string;
		title: string;
		registeredShelfId: string;
		actualShelfId: string;
	}

	// 기본 서가 데이터
	const defaultShelfList: Shelf[] = [
		{ shelfId: "A-001", name: "1번 서가" },
		{ shelfId: "A-002", name: "2번 서가" },
		{ shelfId: "A-003", name: "3번 서가" },
	];

	const STORAGE_KEY = "library-shelf-coordinates";

	// 저장된 서가 데이터 불러오기
	const loadShelfList = (): Shelf[] => {
		try {
			const savedData = localStorage.getItem(STORAGE_KEY);

			if (!savedData) {
				return defaultShelfList;
			}

			const savedShelves = JSON.parse(savedData) as Shelf[];

			return defaultShelfList.map((shelf) => {
				const savedShelf = savedShelves.find(
					(item) => item.shelfId === shelf.shelfId,
				);

				return savedShelf
					? { ...shelf, coordinates: savedShelf.coordinates }
					: shelf;
			});
		} catch (error) {
			console.log("서가 데이터 불러오기 실패:", error);
			return defaultShelfList;
		}
	};

	// 서가 데이터
	const shelfList = ref<Shelf[]>(loadShelfList());

	// 임시 도서 데이터
	const bookList = ref<Book[]>([
		{
			bookId: "BOOK-001",
			title: "자바스크립트 입문",
			registeredShelfId: "A-001",
			actualShelfId: "A-001",
		},
		{
			bookId: "BOOK-002",
			title: "Vue.js 입문",
			registeredShelfId: "A-001",
			actualShelfId: "A-002",
		},
		{
			bookId: "BOOK-003",
			title: "React 완벽 가이드",
			registeredShelfId: "A-003",
			actualShelfId: "A-001",
		},
		{
			bookId: "BOOK-004",
			title: "TypeScript 기초",
			registeredShelfId: "A-002",
			actualShelfId: "A-002",
		},
	]);

	// 서가 데이터 변경 감지 및 자동 저장
	watch(
		shelfList,
		(newShelfList) => {
			try {
				localStorage.setItem(STORAGE_KEY, JSON.stringify(newShelfList));

				console.log("서가 데이터 저장 완료");
			} catch (error) {
				console.error("서가 데이터 저장 실패:", error);
			}
		},
		{ deep: true },
	);

	// 현재 선택한 서가
	const selectedShelfId = ref("A-001");

	interface Coordinate {
		x: number;
		y: number;
	}

	interface ShelfArea {
		x: number;
		y: number;
		width: number;
		height: number;
	}

	const startPoint = ref<Coordinate | null>(null);
	const endPoint = ref<Coordinate | null>(null);

	const floorPlanRef = ref<HTMLImageElement | null>(null);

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

		const point: Coordinate = {
			x: Math.max(0, Math.min(x, image.naturalWidth - 1)),
			y: Math.max(0, Math.min(y, image.naturalHeight - 1)),
		};

		// 첫 번째 클릭
		if (!startPoint.value || endPoint.value) {
			startPoint.value = point;
			endPoint.value = null;

			console.log("시작 좌표:", point);
			return;
		}

		// 두번째 클릭
		endPoint.value = point;

		console.log("끝 좌표:", point);

		// 서가 영역 계산
		const coordinates: ShelfArea = {
			x: Math.min(startPoint.value.x, endPoint.value.x),
			y: Math.min(startPoint.value.y, endPoint.value.y),
			width: Math.abs(endPoint.value.x - startPoint.value.x),
			height: Math.abs(endPoint.value.y - startPoint.value.y),
		};

		// 선택한 서가 찾기
		const targetShelf = shelfList.value.find(
			(shelf) => shelf.shelfId === selectedShelfId.value,
		);

		// 서가 데이터에 좌표 연결
		if (targetShelf) {
			targetShelf.coordinates = coordinates;
		}

		console.log("좌표가 연결된 서가:", targetShelf);
	};

	// 좌표 초기화
	const resetPoint = () => {
		startPoint.value = null;
		endPoint.value = null;
	};

	// 오배치 도서 목록
	const misplacedBookList = computed(() => {
		return bookList.value.filter(
			(book) => book.registeredShelfId !== book.actualShelfId,
		);
	});

	// 서가별 오배치 도서 연결
	const shelfBookList = computed(() => {
		return shelfList.value.map((shelf) => {
			const misplacedBooks = misplacedBookList.value.filter(
				(book) => book.actualShelfId === shelf.shelfId,
			);
			return {
				...shelf,
				misplacedBooks,
			};
		});
	});

	// 데이터 연결 확인
	watch(
		shelfBookList,
		(newList) => {
			console.log("서가별 도서 연결 결과:", newList);
		},
		{ immediate: true },
	);

	// 현재 선택한 서가
	const clickedShelfId = ref<string | null>(null);

	// 현재 선택한 도서
	const selectedBook = ref<Book | null>(null);

	// 선택한 서가의 오배치 도서 목록
	const selectedShelfBooks = computed(() => {
		return (
			shelfBookList.value.find(
				(shelf) => shelf.shelfId === clickedShelfId.value,
			)?.misplacedBooks ?? []
		);
	});

	// 서가 클릭
	const handleShelfClick = (shelfId: string) => {
		clickedShelfId.value = shelfId;

		// 다른 서가 선택 시 기존 도서 선택 초기화
		selectedBook.value = null;
	};

	// 도서 클릭
	const handleBookClick = (book: Book) => {
		selectedBook.value = book;
	};

	// 상세 정보 닫기
	const closeBookDetail = () => {
		clickedShelfId.value = null;
		selectedBook.value = null;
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

	.start-marker {
		border-color: #2196f3;
		background-color: rgba(33, 150, 243, 0.3);
	}

	.end-marker {
		border-color: #f44336;
		background-color: rgba(244, 67, 54, 0.3);
	}

	.shelf-area-marker {
		position: absolute;
		border: 2px solid #2196f3;
		background-color: rgba(33, 150, 243, 0.2);
		z-index: 1;
		cursor: pointer;

		&:hover {
			background-color: rgba(33, 150, 243, 0.4);
		}
	}

	.shelf-area-label {
		position: absolute;
		top: 2px;
		left: 2px;
		padding: 3px 6px;
		background-color: #2196f3;
		font-size: 11px;
		line-height: 1.2;
		border-radius: 3px;
	}

	// 오배치 도서가 존재하는 서가
	.misplaced-shelf {
		border-color: #f44336;
		background-color: rgba(244, 67, 54, 0.25);

		&:hover {
			background-color: rgba(244, 67, 54, 0.45);
		}

		.shelf-area-label {
			background-color: #f44336;
		}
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

	.book-detail-panel {
		margin-top: 20px;
		padding: 20px;
		border: 1px solid #ddd;
		border-radius: 8px;
		background-color: #fff;
		color: #555;
	}

	.detail-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 12px;

		button {
			padding: 6px 12px;
			cursor: pointer;
		}
	}

	.book-list {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin: 12px 0;
	}

	.book-item {
		padding: 8px 12px;
		border: 1px solid #ccc;
		border-radius: 4px;
		cursor: pointer;
		color: #555;

		&.selected-book {
			border-color: #f44336;
			background-color: #ffebee;
		}
	}

	.book-info {
		margin-top: 16px;
		padding: 16px;
		border: 1px solid #ddd;
		border-radius: 6px;
		background-color: #f9f9f9;

		h4 {
			margin-bottom: 12px;
		}

		p {
			margin: 6px 0;
		}
	}

	.error-text {
		color: #f44336;
		font-weight: bold;
	}

	// 가독성 보정 (다크모드 대응)
	.page-header p,
	.coordinate-panel p {
		color: var(--text);
	}

	.page-header h2,
	.coordinate-panel h3 {
		color: var(--text-h);
	}

	// 흰색 패널 안의 버튼은 라이트 스타일로
	.book-detail-panel {
		color-scheme: light;
	}

	.shelf-area-label {
		color: #fff;
		font-weight: 600;
		background-color: #1565c0;
	}

	.misplaced-shelf .shelf-area-label {
		background-color: #c62828;
	}
</style>
