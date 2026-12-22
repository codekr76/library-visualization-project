# library-visualization-project

Vue 3와 TypeScript를 활용해 **2D SVG 도서관 평면도**와 **3D 서가 시각화**를 단계별로 구현하는 프로젝트입니다.

## 주요 기술 스택
- **Frontend:** Vue 3 (`<script setup>`), TypeScript, Vite
- **2D 시각화:** SVG (`<svg>`, `<rect>`, `<text>`, `<g>`)
- **3D 시각화:** Three.js (`three`, `@types/three`)

## 진행 단계

### STEP 1. 2D 도서관 평면도 만들기 (완료)
- [x] **STEP 1-1:** Vue 3 + Vite + TypeScript 프로젝트 구성
- [x] **STEP 1-2:** SVG 좌표 기반 도서관 영역(A/B/C구역), 출입구, 서가 배치
- [x] **STEP 1-3:** 서가 ID 부여, 클릭 선택 상태 관리 및 선택된 서가 정보 패널 구현

### STEP 2. Three.js로 3D 서가 모델 불러오기 (완료)
- [x] STEP 2-1: Three.js 설치 (`three`, `@types/three`)
- [x] STEP 2-2: Scene, `PerspectiveCamera`, `WebGLRenderer` 기본 3D 화면 구성
- [x] STEP 2-3: `GLTFLoader`로 서가 `.glb` 모델 로드 및 조명 추가
- [x] STEP 2-4: `Box3` 기반 모델 크기 조정 및 중심 정렬, 카메라 시점 변경
- [x] STEP 2-5: `OrbitControls`로 마우스 회전·확대·축소·이동 구현

### STEP 3. Raycaster를 이용한 3D 서가 클릭 및 선택 (완료)
- [x] STEP 3-1: Raycaster 생성 및 마우스 좌표 변환
- [x] STEP 3-2: 3D 객체 교차 판정 구현
- [x] STEP 3-3: GLB 모델 내부 Mesh 탐색 및 객체 식별
- [x] STEP 3-4: 선택된 객체 하이라이트 및 선택 해제
- [x] STEP 3-5: Vue의 ref 상태와 선택된 서가 정보 연동

### STEP 4. 책 데이터 동적 배치 (완료)
- [x] **STEP 4-1:** 서가 모델 복제 및 배치
- [x] **STEP 4-2:** TypeScript 책 데이터 구조 만들기
- [x] **STEP 4-3:** 책 데이터 기반 3D 객체 생성
- [x] **STEP 4-3-2:** `bookList` 반복문으로 3D 책 객체 생성
- [x] **STEP 4-4:** 선반별 책 위치 배치
- [x] **STEP 4-4-3:** 책 위치를 데이터로 계산하기
- [x] **STEP 4-5:** 정상·오배치·분실 상태 표시
- [x] **STEP 4-6:** 책 클릭 및 상세정보 표시
- [x] **STEP 4-7:** 데이터 변경에 따른 화면 갱신

### STEP 5. 대량 데이터 성능 테스트 (완료)
- [x] **STEP 5-1:** 책 100권 생성 및 렌더링 확인
- [x] **STEP 5-2:** 책 1,000권 생성 및 성능 확인
- [x] **STEP 5-3:** 책 3,000권 생성 및 성능 확인
- [x] **STEP 5-4:** 렌더링 성능 비교
- [x] **STEP 5-5:** `InstancedMesh` 적용 필요성 검토
- [x] **STEP 5-6:** `InstancedMesh` 적용 및 비교

### STEP 6. 책 상태 관리 및 시각화 고도화 (완료)
- [x] 정상 도서(초록색), 오배치 도서(빨간색), 분실 도서(화면 숨김) 시각화
- [x] 도서 상태 변경 시 3D 화면 즉시 반영 (`InstancedMesh` 행렬/색상 동기화)
- [x] 선택 하이라이트와 도서 상태 색상 통합 및 선택 도서·서가 정보 연동

### STEP 7. 실제 도서관 평면도와 3D 서가 연동 (진행 예정)
- [ ] STEP 7-1: 2D 평면도와 3D 서가 데이터·선택 상태 연동 구조 설계
- [ ] STEP 7-2: 평면도 선택과 3D 시점/하이라이트 동기화 구현

### STEP 8. 2D 평면도 기반 서가 연동 프로토타입 (진행 중)

**평면도 준비 및 좌표 측정 도구 (완료)**
- [x] Mediathek Puzzle 평면도 JPG 준비
- [x] JPG의 실제 픽셀 크기 확인 (1024 × 1055px)
- [x] Vue3 화면에 JPG 표시
- [x] 마우스 클릭으로 좌표를 확인하는 임시 도구 개발
- [x] 서가별 좌표 측정
- [x] 측정한 좌표를 서가 데이터에 저장
- [x] 평면도 서가 영역과 오배치 도서 데이터 연결
