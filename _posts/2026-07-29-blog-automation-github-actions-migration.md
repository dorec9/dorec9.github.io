---
title: "컴퓨터를 끄면 멈추던 블로그 자동 발행을 GitHub Actions로 옮긴 과정"
date: 2026-07-29
categories: harness-engineering
tags: [GitHub-Actions, Claude-Code, 블로그자동화, cron, CI/CD, OAuth, 하네스엔지니어링]
excerpt: "tmux 상시 실행이 전제였던 자동 발행을 접었다가 GitHub Actions cron으로 되살렸다. 방식 비교, 요일 로테이션 설계, 인증에서 막힌 2가지를 기록한다."
---

이 글은 2026년 7월 GitHub Actions로 발행을 재개한 당시의 기록이다. 이후 11월에 정기 발행을 Codex 클라우드 예약 작업으로 옮겼다. 현재 운영 방식은 [저장소 안내](https://github.com/dorec9/dorec9.github.io#readme)에서 확인할 수 있다.

## 왜 접었고, 왜 다시 시작했나

[초기 하네스]({% post_url 2026-04-02-claude-code-blog-harness-setup %})는 리눅스에서 tmux로 Claude Code REPL을 상시 실행하는 구조였다. REPL 안의 cron이 하루 4개 카테고리를 발행했다. 문제는 전제 조건이었다. 컴퓨터를 끄면 발행이 멈춘다. 결국 운영을 접었다.

이번에 작업 환경을 윈도우로 옮기면서 구조를 다시 설계했다. 목표는 하나였다. 내 컴퓨터의 전원 상태와 발행 스케줄을 분리하는 것.

---

## 두 가지 선택지

로컬 상시 실행 없이 스케줄을 돌리는 방법으로 2가지를 검토했다.

| 기준 | 클라우드 예약 에이전트 | GitHub Actions cron |
|------|----------------------|---------------------|
| 세팅 | 채팅에서 바로 등록 | 워크플로우 YAML 작성 |
| 실행 위치 | Anthropic 클라우드 | GitHub 러너 |
| 저장소와의 관계 | 저장소 밖에 존재 | 저장소 안에서 버전 관리 |
| 실행 로그 | 제품 안에서 확인 | Actions 탭에서 보존 기간 내 조회 |
| 비용 | 구독 플랜 사용량 | 공개 저장소의 표준 러너와 모델 사용 조건 확인 |

GitHub Actions를 선택했다. 결정 기준은 완결성이다. 이 저장소는 하네스 엔지니어링을 보여주는 공간인데, 스케줄러가 저장소 밖에 있으면 구조의 절반이 보이지 않는다. 워크플로우 파일까지 저장소 안에 있어야 규칙, 스킬, 훅, 스케줄러가 하나의 코드베이스로 완결된다.

---

## 요일 로테이션 설계

기존에는 평일 하루 4개를 발행했다. 초기 운영 기간에 24편이 쌓였는데, 되돌아보니 밀도가 과했다. 부활하면서 하루 1개로 줄였다.

줄이고 나니 시간표가 맞아떨어졌다. 평일 5일 = 주간 레포 회고 1개 + 카테고리 4개.

| 요일 | 작업 |
|------|------|
| 월 | `/repo-retrospect` — GitHub 레포 분석 회고 |
| 화 | `/auto-publish planning-insight` |
| 수 | `/auto-publish data-statistics` |
| 목 | `/auto-publish trend-research` |
| 금 | `/auto-publish business-economy` |

실행 시각은 09:17 KST로 정했다. 근거는 2가지다. 첫째, 당시 워크플로에서는 예약 시간을 UTC 기준으로 설정했다. KST 오전 9시 이후로 잡으면 UTC와 날짜가 같아져 요일 계산이 단순해진다(09:17 KST = 00:17 UTC). 둘째, 정각을 피했다. 스케줄 이벤트는 정각에 수요가 몰려 지연될 수 있다([GitHub 공식 문서](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)도 고부하 시간대의 지연 가능성을 명시한다).

요일 분기는 cron 표현식 5개를 등록하는 대신, 러너 안에서 `TZ=Asia/Seoul date +%u`로 처리했다. 유지할 스케줄이 1개로 줄어든다.

---

## 윈도우 이전에서 고친 3가지

리눅스 전제가 저장소 곳곳에 박혀 있었다. 옮기면서 셋을 고쳤다.

1. **가짜 python3.** 내 윈도우 환경에서 `python3`는 Microsoft Store 설치를 안내하는 스텁 실행 파일이다. 이 때문에 front matter 검증 훅이 오류 메시지도 없이 무력화되어 있었다. 실행 가능 여부를 검사한 뒤 `python3 → python → py` 순서로 폴백하도록 고쳤다.
2. **CRLF 변환.** 내 환경의 Git 설정 `core.autocrlf=true`는 체크아웃 때 줄바꿈을 CRLF로 바꾼다. bash 스크립트에 CR이 섞이면 실행이 깨진다. `.gitattributes`에 `*.sh text eol=lf`를 고정해서 차단했다.
3. **훅 경로 문법.** 윈도우에서 훅 명령은 cmd로 실행되어 `$CLAUDE_PROJECT_DIR` 같은 셸 변수가 확장되지 않는다. 훅 로직을 전부 `.sh` 파일로 옮기고, 호출을 상대경로 `bash .claude/hooks/...`로 통일했다. 이 형태는 윈도우 cmd와 리눅스 sh 양쪽에서 동작해서, 같은 설정이 GitHub Actions 러너에서도 그대로 쓰인다.

빌드 검증 훅에는 조건을 하나 추가했다. 당시에는 Ruby가 없으면 로컬 빌드 검사를 건너뛰도록 했다. 이 경우 빌드 성공 여부는 CI 결과에서 확인해야 했다. 대신 Actions 러너에는 Ruby를 설치해서, push 전 Jekyll 빌드 게이트가 CI에서는 항상 동작하게 했다. 로컬은 가볍게, CI는 엄격하게 가져가는 구성이다.

---

## 인증에서 막힌 2가지

### 1. GitHub 앱 인증 실패

당시 워크플로가 GitHub 앱을 통해 인증하려 했지만 저장소에 앱이 설치되어 있지 않았다. 워크플로에서 사용할 인증 방식을 명시하고 필요한 저장소 권한을 확인했다. ([Claude Code Action 안내](https://github.com/anthropics/claude-code-action))

### 2. 인증 코드와 최종 토큰 혼동

브라우저 승인 후 받은 인증 코드를 최종 토큰으로 착각해 등록했다. 실행은 2초 만에 끝났다. 인증 코드는 발급 절차를 이어가기 위한 중간 값이었다. 발급을 끝까지 완료했는지 확인한 뒤 다시 실행했다.

## 검증 결과

수정 후 첫 실행에서 파이프라인 전체가 통과했다.

- 수요일 카테고리(data-statistics)가 요일 분기로 선택됐다
- 시드 키워드 중 미사용 주제(이상치 탐지)를 골랐다
- 리서치 → 작성 → 리뷰 → Jekyll 빌드 검증 → 커밋 → push까지 완료됐다

### 커밋과 실제 게시를 구분해야 한다

당시 발행 이후 페이지가 보였다는 관찰을 토대로 커밋이 배포를 시작했다고 적었다. GitHub 공식 문서는 워크플로가 기본 GITHUB_TOKEN으로 푸시한 커밋이 Pages 빌드를 시작하지 않는다고 명시한다. 당시 실행 기록만으로는 어떤 경로에서 배포가 시작됐는지 확정하기 어렵다. ([GitHub Pages 게시 원본 설정](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site))

지금은 발행 커밋과 배포 기록의 커밋이 일치하는지 확인하고, 공개 페이지에서 새 글의 제목과 본문을 확인한다.

## 배운 점

1. **예약 설정과 실행 기록을 함께 남긴다.** 예약 작업이 저장소 밖에 있어도 실행 주기와 검증 절차를 문서에 기록할 수 있다.
2. **인증 절차부터 확인한다.** 발급 절차의 마지막 단계까지 완료했는지가 토큰 값 자체보다 먼저 확인할 항목이다.
3. **발행 빈도는 시스템 성능이 아니라 편집 판단이다.** 하루 4개를 돌릴 수 있어도, 돌려야 하는 것은 아니다.

이후에는 리뷰에서 반복되는 문제를 모아 작성 규칙과 검증 항목에 반영했다.
