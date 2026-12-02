<template>
	<div ref="container" class="three-container"></div>

	<div v-if="selectedShelfId">
		<h3>선택된 서가 정보</h3>
		<p>서가 ID : {{ selectedShelfId }}</p>
		<p>서가 이름 : {{ shelfInfo.name }}</p>
		<p>위치 : {{ shelfInfo.location }}</p>
	</div>

	<p v-else>선택된 서가가 없습니다</p>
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

	// 서가 정보
	const shelfInfo = {
		id: "A-001",
		name: "1층 A구역 서가",
		location: "1층 A구역",
	};

	// 객체별 원래 색상 저장
	const originalColors = new Map<Three.Material, Three.Color>();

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

		camera.position.set(0, 0, 4);
		camera.lookAt(0, 0, 0);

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

				// 서가 ID가 있는 부모 객체 찾기
				let shelfObject: Three.Object3D | null = clickedObject;

				while (shelfObject && !shelfObject.userData.shelfId) {
					shelfObject = shelfObject.parent;
				}

				if (shelfObject) {
					highlightObject(shelfObject);

					selectedShelfId.value = shelfObject.userData.shelfId;

					console.log("선택된 서가 ID:", selectedShelfId.value);
				}
			} else {
				// 교차한 객체가 없다면 선택 해제
				unhighlightObject();

				// 선택된 서가 ID 초기화
				selectedShelfId.value = null;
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

				// 서가 객체에 고유 ID 저장
				model.userData.shelfId = "A-001";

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

				// 5. scene에 모델 추가
				scene.add(model);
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

			// 모델이 추가된 후 화면 출력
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
