<template>
	<section class="home">
		<h1>장서점검 시스템</h1>
		<p>메뉴를 선택해 주세요.</p>

		<div class="cards">
			<RouterLink to="/floor-plan" class="card">
				<h3>2D 평면도 v1</h3>
				<p>도서관 구역별 서가 현황</p>
			</RouterLink>

			<RouterLink to="/floor-plan-prototype" class="card">
				<h3>2D 평면도 v2</h3>
				<p>도서관 구역별 서가 현황</p>
			</RouterLink>

			<RouterLink to="/three" class="card">
				<h3>3D 서가</h3>
				<p>서가와 도서 위치 3D 확인</p>
			</RouterLink>
		</div>
	</section>
</template>

<style scoped>
	.home {
		text-align: center;
	}

	.cards {
		display: flex;
		justify-content: center;
		gap: 20px;
		margin-top: 30px;
	}

	.card {
		width: 220px;
		padding: 24px;
		border: 1px solid #e2e8f0;
		border-radius: 12px;
		color: inherit;
		text-decoration: none;
		transition: box-shadow 0.2s;
	}

	.card:hover {
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
	}
</style>
