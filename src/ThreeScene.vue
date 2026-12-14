<template>
	<div ref="container" class="three-container"></div>

	<div v-if="selectedShelf">
		<h3>선택된 서가 정보</h3>
		<p>서가 ID : {{ selectedShelf.shelfId }}</p>
		<p>서가 이름 : {{ selectedShelf.name }}</p>
		<p>위치 : {{ selectedShelf.location }}</p>
	</div>

	<p v-else>선택된 서가가 없습니다</p>

	<div v-if="selectedBook">
		<h3>선택된 책 정보</h3>
		<p>책 ID : {{ selectedBook.bookId }}</p>
		<p>책 제목 : {{ selectedBook.title }}</p>
		<p>서가 ID : {{ selectedBook.shelfId }}</p>
		<p>
			책 위치 : {{ selectedBook.tier }}층, {{ selectedBook.position }}번째
		</p>
		<p>책 상태 : {{ selectedBook.status }}</p>
	</div>
</template>

<script setup lang="ts">
	import { onMounted, ref, onBeforeUnmount } from "vue";
	import * as Three from "three";
	import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
	import { OrbitControls } from "three/addons/controls/OrbitControls.js";

	const container = ref<HTMLDivElement | null>(null);

	let renderer: Three.WebGLRenderer | null = null;

	// 현재 선택된 객체
	let selectedObject: Three.Object3D | null = null;

	// 선택된 서가 ID
	const selectedShelfId = ref<string | null>(null);

	const selectedShelf = ref<Shelf | null>(null);

	const selectedBook = ref<Book | null>(null);

	// 서가 정보
	interface Shelf {
		shelfId: string;
		name: string;
		location: string;
	}

	// const shelfList: Shelf[] = [
	// 	{
	// 		shelfId: "A-001",
	// 		name: "1층 A구역 서가",
	// 		location: "1층 A구역",
	// 	},
	// ];

	const shelfList: Shelf[] = Array.from({ length: 60 }, (_, index) => ({
		shelfId: `A-${String(index + 1).padStart(3, "0")}`,
		name: `${index + 1}번 서가`,
		location: `1층 A구역`,
	}));

	interface Book {
		bookId: string;
		title: string;
		shelfId: string;
		tier: number;
		position: number;
		status: "normal" | "misplaced" | "missing";
	}

	// const bookList: Book[] = [
	// 	{
	// 		bookId: "BOOK-001",
	// 		title: "자바스크립트 입문",
	// 		shelfId: "A-001",
	// 		tier: 1,
	// 		position: 0,
	// 		status: "normal",
	// 	},
	// ];

	const bookList: Book[] = Array.from({ length: 3000 }, (_, index) => {
		// 어느 서가에 배치할지 계산
		const shelfIndex = index % shelfList.length;

		// 해당 서가에서 몇 번째 책인기 계산
		const bookIndex = Math.floor(index / shelfList.length);

		return {
			bookId: `BOOK-${String(index + 1).padStart(4, "0")}`,
			title: `책 제목 ${index + 1}`,
			shelfId: shelfList[shelfIndex].shelfId,
			tier: Math.floor(bookIndex / 10) + 1, // 10권마다 한 층씩 올라감
			position: bookIndex % 10, // 한 층에 최대 10권
			status: "normal",
		};
	});

	// 객체별 원래 색상 저장
	const originalColors = new Map<Three.Material, Three.Color>();

	// 책 ID별 3D 객체 저장
	const bookObjectMap = new Map<string, Three.Mesh>();

	// InstanceMesh 객체 저장
	let bookInstancedMesh: Three.InstancedMesh | null = null;

	// 인스턴스 번호로 책 데이터 찾기
	const instanceBookMap = new Map<number, Book>();

	// 책 ID로 인스턴스 번호 찾기
	const bookInstanceIdMap = new Map<string, number>();

	// 책별 원래 색상 저장
	const bookOriginalColors = new Map<number, Three.Color>();

	// 선택된 책의 인스턴스 번호
	let selectedBoookInstanceId: number | null = null;

	// 책 상태 변경 함수
	const updateBookStatus = (bookId: string, status: Book["status"]) => {
		// 1. bookId로 책 데이터 찾기
		const bookData = bookList.find((item) => item.bookId === bookId);

		if (!bookData) return;

		// 2. 책 데이터의 상태 변경
		bookData.status = status;

		// 3. Map 에서 3D 객체 찾기
		const book = bookObjectMap.get(bookId);

		if (!book) return;

		// 4. 상태에 따라 색상 변경
		if (status === "normal") {
			(book.material as Three.MeshStandardMaterial).color.set(0x006400); // 초록색
		} else if (status === "misplaced") {
			(book.material as Three.MeshStandardMaterial).color.set(0xff0000); // 빨간색
		}
		// 5. missing 상태면 숨기기
		book.visible = status !== "missing";
	};

	// 객체 하이라이트 함수
	const highlightObject = (object: Three.Object3D) => {
		// 1. 이전에 선택한 객체가 있다면 색상 복구
		if (selectedObject) {
			selectedObject.traverse((child) => {
				if (child instanceof Three.Mesh) {
					const materials = Array.isArray(child.material)
						? child.material
						: [child.material];

					materials.forEach((mat) => {
						const originalColor = originalColors.get(mat);

						if (originalColor && "color" in mat) {
							mat.color.copy(originalColor);
						}
					});
				}
			});
		}

		// 2. 새 객체 선택
		selectedObject = object;

		// 3. 선택된 객체의 모든 Mesh 색상 변경
		selectedObject.traverse((child) => {
			if (child instanceof Three.Mesh) {
				const materials = Array.isArray(child.material)
					? child.material
					: [child.material];

				materials.forEach((mat) => {
					if ("color" in mat) {
						// 최초 선택 시 원래 색상 저장
						if (!originalColors.has(mat)) {
							originalColors.set(mat, mat.color.clone());
						}

						// 노란색 하이라이트
						mat.color.set(0xffff00);
					}
				});
			}
		});
	};

	// 객체 강조 해제 함수
	const unhighlightObject = () => {
		// 1. 이전에 선택한 객체가 있다면 색상 복구
		if (selectedObject) {
			selectedObject.traverse((child) => {
				if (child instanceof Three.Mesh) {
					const materials = Array.isArray(child.material)
						? child.material
						: [child.material];

					materials.forEach((mat) => {
						const originalColor = originalColors.get(mat);

						if (originalColor && "color" in mat) {
							mat.color.copy(originalColor);
						}
					});
				}
			});
			// 선택된 객체 초기화
			selectedObject = null;
		}
	};

	// InstancedMEsh 책 하이라이트
	const highlightBookInstance = (instanceId: number) => {
		if (!bookInstancedMesh) return;

		// 이전에 선택한 책의 색상 복구
		if (selectedBoookInstanceId !== null) {
			const originalColor = bookOriginalColors.get(
				selectedBoookInstanceId,
			);

			if (originalColor) {
				bookInstancedMesh.setColorAt(
					selectedBoookInstanceId,
					originalColor,
				);
			}
		}

		// 새로 선택한 책의 인스턴스 번호 저장
		selectedBoookInstanceId = instanceId;

		// 선택한 책을 노란색으로 변경
		bookInstancedMesh.setColorAt(instanceId, new Three.Color(0xffff00));

		// GPU 업데이트
		if (bookInstancedMesh.instanceColor) {
			bookInstancedMesh.instanceColor.needsUpdate = true;
		}
	};

	// InstancedMesh 책 하이라이트 해제
	const unhightlightBookInstance = () => {
		if (!bookInstancedMesh) return;
		if (selectedBoookInstanceId === null) return;

		const originalColor = bookOriginalColors.get(selectedBoookInstanceId);

		if (originalColor) {
			bookInstancedMesh.setColorAt(
				selectedBoookInstanceId,
				originalColor,
			);
		}

		selectedBoookInstanceId = null;

		if (bookInstancedMesh.instanceColor) {
			bookInstancedMesh.instanceColor.needsUpdate = true;
		}
	};

	onMounted(() => {
		if (!container.value) return;

		// 1. Scene 생성
		const scene = new Three.Scene();
		scene.background = new Three.Color(0xf0f0f0);

		// 2. Camera 생성
		const camera = new Three.PerspectiveCamera(
			75,
			container.value.clientWidth / container.value.clientHeight,
			0.1,
			1000,
		);

		// Raycaster 생성
		const raycaster = new Three.Raycaster();

		// 마우스 좌표 저장
		const mouse = new Three.Vector2();

		camera.position.set(20, 20, 50);
		camera.lookAt(10, 0, 0);

		// 3. Renderer 생성
		renderer = new Three.WebGLRenderer({ antialias: true });

		renderer.setSize(
			container.value.clientWidth,
			container.value.clientHeight,
		);

		container.value.appendChild(renderer.domElement);

		// 마우스 클릭 이벤트
		const handleMouseClick = (event: MouseEvent) => {
			// Canvas의 화면상 위치와 크기 확인
			const rect = renderer!.domElement.getBoundingClientRect();

			// 마우스 좌표를 NDC 좌표로 변환
			mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
			mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

			console.log("마우스 x:", mouse.x);
			console.log("마우스 y:", mouse.y);

			// 마우스 좌표 방향으로 광선 설정
			raycaster.setFromCamera(mouse, camera);

			// 광선과 3D 객체의 교차 여부 검사
			const intersects = raycaster.intersectObjects(scene.children, true);

			console.log("교차한 객체:", intersects);

			// 교차한 객체의 이름 출력
			intersects.forEach((item, index) => {
				console.log(`객체 ${index + 1}:`, item.object.name);
			});

			// 가장 가까운 객체 선택 및 하이라이트 적용
			// 교차한 객체가 있다면
			if (intersects.length > 0) {
				// 실제 클릭된 Mesh
				const clickedObject = intersects[0].object;

				// 1. InstancedMesh 책 클릭 여부 확인
				if (
					clickedObject === bookInstancedMesh &&
					intersects[0].instanceId !== undefined
				) {
					// 클릭한 책의 인스턴스 번호
					const instanceId = intersects[0].instanceId;

					// 인스턴스 번호로 책 데이터 찾기
					const bookData = instanceBookMap.get(instanceId);

					if (bookData) {
						// 기존 책 및 서가 선택 초기화
						unhightlightBookInstance();
						unhighlightObject();

						selectedShelfId.value = null;
						selectedShelf.value = null;
						selectedBook.value = null;

						// 책 상세 정보 표시
						selectedBook.value = bookData;

						console.log("선택된 책 ID:", bookData.bookId);
						console.log("선택된 인스턴스 번호:", instanceId);

						// 선택한 책 하이라이트
						highlightBookInstance(instanceId);
					}
				} else {
					// 3. 책이 아니라면 서가 객체 찾기
					let shelfObject: Three.Object3D | null = clickedObject;

					while (shelfObject && !shelfObject.userData.shelfId) {
						shelfObject = shelfObject.parent;
					}

					// 4. 서가를 클릭한 경우
					if (shelfObject) {
						// 기존 책 하이라이트 해제
						unhightlightBookInstance();

						// 기존 선택 초기화
						unhighlightObject();

						// 책 상세정보 초기화
						selectedBook.value = null;

						// 서가 하이라이트
						highlightObject(shelfObject);

						// 서가 상세정보 찾기
						selectedShelfId.value = shelfObject.userData.shelfId;

						selectedShelf.value =
							shelfList.find(
								(item) =>
									item.shelfId === selectedShelfId.value,
							) ?? null;

						console.log("선택된 서가 ID:", selectedShelfId.value);
					}
				}
			} else {
				// 교차한 객체가 없다면 선택 해제
				unhighlightObject();

				selectedShelfId.value = null;
				selectedShelf.value = null;
				selectedBook.value = null;
			}
		};

		// Canvas 클릭 이벤트 등록
		renderer.domElement.addEventListener("click", handleMouseClick);

		// OrbitControls 생성하기
		// 마우스로 카메라 조작하기
		const controls = new OrbitControls(camera, renderer.domElement);

		// 부드러운 움직임 활성화
		controls.enableDamping = true;

		// 부드러운 움직임 정도
		controls.dampingFactor = 0.05;

		// 화면 확대 및 축소 활성화
		controls.enableZoom = true;

		// 화면 및 축소 속도
		controls.zoomSpeed = 2;

		// 최소 및 최대 확대 거리
		controls.minDistance = 0.5;
		controls.maxDistance = 200;

		// 오른쪽 마우스 드래그 이동 활성화
		controls.enablePan = true;

		// 조명 추가
		const light = new Three.HemisphereLight(0xffffff, 0x444444, 2);

		scene.add(light);

		// GLB 로더 생성
		const loader = new GLTFLoader();

		// GLB 파일 불러오기
		loader.load(
			"/models/bookshelf.glb",

			// ① 로딩 성공
			(gltf) => {
				const model = gltf.scene;

				// GLB 모델 내부 계층 구조(이름, 타입, 부모) 확인
				gltf.scene.traverse((object) => {
					console.log(
						"객체 이름:",
						object.name,
						"객체 타입:",
						object.type,
						"부모 객체:",
						object.parent?.name,
					);
				});

				// 1. 모델의 실제 크기 확인
				const box = new Three.Box3().setFromObject(model);
				const size = box.getSize(new Three.Vector3());
				console.log("모델 크기:", size);

				// 2. 모델 크기 자동 조정
				const maxDimension = Math.max(size.x, size.y, size.z);

				if (maxDimension > 0) {
					model.scale.setScalar(4 / maxDimension);
				}

				// 3. 모델의 중심 위치 계산
				const scaledBox = new Three.Box3().setFromObject(model);

				const center = scaledBox.getCenter(new Three.Vector3());

				// 4. 모델 중심을 원점(0, 0, 0)에 배치
				model.position.sub(center);

				// 서가 객체 저장용 Map
				const shelfMap = new Map<string, Three.Object3D>();

				// 반복문으로 여러개의 서가 자동 배치하기
				shelfList.forEach((shelfData, index) => {
					const shelf = model.clone(true);

					// 서가마다 Material 을 개별 복제
					shelf.traverse((child) => {
						if (child instanceof Three.Mesh) {
							if (Array.isArray(child.material)) {
								child.material = child.material.map(
									(material) => material.clone(),
								);
							} else {
								child.material = child.material.clone();
							}
						}
					});

					// 서가별 고유 ID 부여
					shelf.userData.shelfId = shelfData.shelfId;

					// 위치 배치
					const column = index % 10; // 10개씩 한 줄
					const row = Math.floor(index / 10); // 행 계산

					shelf.position.x = column * 4;
					shelf.position.z = row * 5;

					// Map에 서가 객체 저장
					shelfMap.set(shelfData.shelfId, shelf);

					// Scene에 추가
					scene.add(shelf);
				});

				// InstancedMesh로 책 3,000권 생성

				// 1. 책 GEometry 생성 (모든 책이 공유)
				const geometry = new Three.BoxGeometry(0.06, 0.2, 0.3);

				// 2. 책 Material 생성 (모든 책이 공유)
				const material = new Three.MeshStandardMaterial({
					color: 0xffffff,
				});

				// 3. InstancedMesh 생성
				bookInstancedMesh = new Three.InstancedMesh(
					geometry,
					material,
					bookList.length,
				);

				// 위치와 색상을 설정하기 위한 객체
				const dummy = new Three.Object3D();

				// 색상 객체
				const color = new Three.Color();

				// 생성된 책 개수
				let instanceCount = 0;

				// 서가의 월드 좌표 행렬 갱신
				scene.updateMatrixWorld(true);

				// 4. 책 데이터 반복
				bookList.forEach((bookData, index) => {
					const shelf = shelfMap.get(bookData.shelfId);

					if (!shelf) {
						console.log(
							"해당 서가를 찾을 수 없습니다:",
							bookData.shelfId,
						);
						return;
					}

					// 책의 서가 내부 위치 설정
					dummy.position.set(
						-0.3 + bookData.position * 0.07,
						(5.1 - bookData.tier) * 0.4,
						0,
					);

					dummy.rotation.set(0, 0, 0);

					// missing 상태는 크기를 0으로 설정하여 숨김
					if (bookData.status === "missing") {
						dummy.scale.set(0, 0, 0);
					} else {
						dummy.scale.set(1, 1, 1);
					}

					// 책의 로컬 행렬 생성
					dummy.updateMatrix();

					// 서가의 월드 행렬과 책의 로컬 행렬 결합
					const worldMatrix = new Three.Matrix4();

					worldMatrix.multiplyMatrices(
						shelf.matrixWorld,
						dummy.matrix,
					);

					// InstancedMesh에 위치 적용
					bookInstancedMesh!.setMatrixAt(instanceCount, worldMatrix);

					// 책 상태에 따른 색상 설정
					if (bookData.status === "misplaced") {
						color.setHex(0xff0000);
					} else {
						color.setHex(0x006400);
					}

					// 인스턴스별 색상 적용
					bookInstancedMesh!.setColorAt(instanceCount, color);

					// 인스턴스 번호와 책 데이터 연결
					instanceBookMap.set(instanceCount, bookData);

					// 책 ID와 인스턴스 번호 연결
					bookInstanceIdMap.set(bookData.bookId, instanceCount);

					// 원래 색상 저장
					bookOriginalColors.set(instanceCount, color.clone());

					instanceCount++;
				});

				// 실제 생성된 인스턴스 개수 설정
				bookInstancedMesh.count = instanceCount;

				// GPU에 변경 사항 전달
				bookInstancedMesh.instanceMatrix.needsUpdate = true;

				if (bookInstancedMesh.instanceColor) {
					bookInstancedMesh.instanceColor.needsUpdate = true;
				}

				// Scene에 InstancedMesh 추가
				scene.add(bookInstancedMesh);
			},

			// ② 로딩 진행 상황
			(progress) => {
				console.log(
					"로딩 진행률:",
					(progress.loaded / progress.total) * 100,
					"%",
				);
			},

			// ③ 로딩 실패
			(error) => {
				console.error("3D 모델 로딩 실패:", error);
			},
		);

		const animate = () => {
			requestAnimationFrame(animate);

			controls.update();

			// 화면 렌더링
			renderer?.render(scene, camera);
		};

		animate();
	});

	onBeforeUnmount(() => {
		renderer?.dispose();
	});
</script>

<style scoped>
	.three-container {
		width: 100%;
		height: 500px;
	}
</style>
