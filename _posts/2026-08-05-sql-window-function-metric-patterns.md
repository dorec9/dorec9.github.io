---
title: "SQL 윈도우 함수로 지표 계산하기 — 누적합·전기대비·리텐션을 쿼리 한 번에 뽑는 5가지 패턴"
date: 2026-08-05
categories: data-statistics
tags: [SQL, 윈도우함수, ROW_NUMBER, LAG, 누적합, 리텐션쿼리, 지표계산, 데이터분석]
excerpt: "SQLite에서 최신 기록, 누적합, 전월 대비 증감률, 코호트 리텐션, 매출 구성비를 계산하는 쿼리 다섯 개를 정리한다."
---

월간 보고서를 만들 때마다 스프레드시트에서 수식 범위를 다시 잡았다. 원본 행이 늘어나면 일부 주문이 계산에서 빠졌다. 이 계산을 SQL로 옮기면서 가장 먼저 확인한 것은 한 행이 무엇을 뜻하는지였다.

윈도우 함수는 여러 행의 값을 함께 계산하면서도 원래 행을 유지한다. 예를 들어 주문마다 그 시점까지의 누적 매출을 붙일 수 있다. ([PostgreSQL 윈도우 함수 설명](https://www.postgresql.org/docs/current/tutorial-window.html))

아래 다섯 쿼리는 SQLite 3.25.0 이상을 기준으로 작성했다. 날짜는 YYYY-MM-DD, 월은 YYYY-MM 형식의 문자열로 저장했다고 가정한다. ([SQLite 윈도우 함수 문서](https://sqlite.org/windowfunctions.html))

| 원하는 결과 | 입력 한 행 | 주요 함수 |
|---|---|---|
| 최신 구독 정보 | 구독 변경 기록 | ROW_NUMBER |
| 누적 매출 | 주문 한 건 | SUM |
| 전월 대비 증감률 | 한 달 매출 | LAG |
| 리텐션 | 사용자 활동 | MIN, COUNT |
| 매출 구성비 | 한 달 매출 | SUM |

## 1. 사용자별 최신 기록 한 건

사용자별로 변경 시각이 가장 늦은 기록을 고른다. 시각이 같다면 더 큰 기록 번호가 최신이라고 가정한다. 이 기준이 없으면 같은 시각에 입력된 두 행 중 어느 쪽이 선택될지 불분명하다.

~~~sql
WITH ranked AS (
  SELECT user_id, plan,
    ROW_NUMBER() OVER (
      PARTITION BY user_id
      ORDER BY updated_at DESC, id DESC
    ) AS rn
  FROM subscriptions
)
SELECT user_id, plan
FROM ranked
WHERE rn = 1;
~~~

SQLite에서는 윈도우 함수 결과를 같은 단계의 WHERE에서 바로 필터링할 수 없다. 먼저 순번을 붙인 다음 바깥 쿼리에서 거른다. BigQuery에서는 QUALIFY를 사용할 수도 있다. ([BigQuery 쿼리 문법](https://docs.cloud.google.com/bigquery/docs/reference/standard-sql/query-syntax))

## 2. 주문별 누적 매출

같은 날 주문이 여러 건이면 주문 번호까지 정렬 기준에 넣는다. ROWS는 첫 행부터 현재 행까지를 계산 범위로 지정한다.

~~~sql
SELECT order_date, id, revenue,
  SUM(revenue) OVER (
    ORDER BY order_date, id
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
  ) AS cum_revenue
FROM orders
ORDER BY order_date, id;
~~~

같은 날 100원과 200원 주문이 순서대로 들어왔다면 누적액은 100원과 300원이다. 날짜만 정렬 기준으로 쓰고 기본 범위를 적용하면 두 주문 모두 300원으로 표시될 수 있다.

## 3. 전월 대비 매출 증감률

LAG는 이전 달이 아니라 이전 행을 읽는다. 4월 자료가 빠지면 5월의 이전 행은 3월이다. 월별 자료가 비어 있을 때는 전월 비교를 건너뛴다.

~~~sql
WITH monthly AS (
  SELECT month, revenue,
    LAG(month) OVER (ORDER BY month) AS prev_month,
    LAG(revenue) OVER (ORDER BY month) AS prev_sales
  FROM sales
)
SELECT month, revenue,
  CASE WHEN prev_month = strftime(
    '%Y-%m', month || '-01', '-1 month'
  ) THEN ROUND(
    100.0 * (revenue - prev_sales) / NULLIF(prev_sales, 0), 1
  ) END AS mom_pct
FROM monthly
ORDER BY month;
~~~

전월 매출이 0원이면 증감률은 정의되지 않는다. NULLIF로 분모를 비워 둔다. 전년 동월도 같은 원리로 비교한다. 12행 전이 정확히 1년 전인지 확인해야 한다.

## 4. 첫 활동일 기준 리텐션

같은 날 처음 활동한 사용자를 한 집단으로 묶는다. 한 사람이 하루에 여러 번 방문해도 한 명으로 세고, 첫날 인원으로 나눠 재방문율을 계산한다.

~~~sql
WITH base AS (
  SELECT user_id, activity_date,
    MIN(activity_date) OVER (
      PARTITION BY user_id
    ) AS cohort_date
  FROM activities
), daily AS (
  SELECT cohort_date,
    CAST(julianday(activity_date)
      - julianday(cohort_date) AS INTEGER) AS day_n,
    COUNT(DISTINCT user_id) AS users
  FROM base
  GROUP BY 1, 2
)
SELECT cohort_date, day_n, users,
  ROUND(100.0 * users / MAX(
    CASE WHEN day_n = 0 THEN users END
  ) OVER (PARTITION BY cohort_date), 1) AS retention_pct
FROM daily
ORDER BY cohort_date, day_n;
~~~

첫날 두 명이 방문하고 다음 날 한 명만 돌아오면 D1 리텐션은 50%다. 활동이 없는 날은 결과에 행이 생기지 않는다. 보고서에서는 관찰이 끝난 날의 0명과 아직 관찰하지 못한 날을 구분한다. 첫 활동일은 조회 기간 이전의 기록까지 포함해 계산한다.

## 5. 전체 매출에서 월별 비중 계산하기

OVER 안을 비우면 조회한 행 전체가 하나의 계산 범위가 된다. 합계가 0이면 비중을 빈 값으로 둔다.

~~~sql
SELECT month, revenue,
  ROUND(100.0 * revenue /
    NULLIF(SUM(revenue) OVER (), 0), 1) AS share_pct
FROM sales
ORDER BY month;
~~~

나는 쿼리를 보고서에 넣기 전에 같은 시각의 기록, 빠진 달, 매출 0원, 중복 방문을 넣어 시험한다. 합계만 맞는지 보는 것보다 예상 결과가 분명한 작은 자료로 확인하는 편이 오류를 찾기 쉽다.
