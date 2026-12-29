---
published: false
title: "PPT를 강의 영상으로 바꾸는 AI 에이전트를 만든 과정 — LangGraph 선형 파이프라인과 설계 판단"
date: 2026-04-03
categories: project-retrospect
tags: [LangGraph, GPT-4o-mini, OpenAI-TTS, MoviePy, Gradio, AI에이전트, 멀티모달, 강의자동화]
excerpt: "PPT 분석부터 영상 합성까지 세 단계로 설계한 과정과 공개 코드에서 발견한 구현 누락을 정리했다."
---

PPT를 올린 뒤 화면에 영상 경로가 표시되면 강의 제작이 끝난 걸까? KT AIVLE School에서 만든 강의 에이전트의 공개 코드를 다시 읽다가 이 질문에 걸렸다. 완료 상태를 반환하는 코드와 실제 영상 파일을 만드는 코드 사이에 빈틈이 있었다.

## 1. 프로젝트 배경과 목적

강의 영상을 만드는 과정에는 반복 작업이 많다.

슬라이드 내용을 읽고 대본을 쓰고, 음성으로 녹음하고, 영상을 편집한다.

이 흐름은 구조가 고정되어 있다. 자동화하기 적합한 형태다.

직전 프로젝트인 AI 면접 시뮬레이터는 사용자 답변에 따라 질문 흐름이 달라지는 조건 분기 구조였다.

강의 에이전트는 달랐다. 슬라이드 순서가 정해져 있고, 각 단계는 이전 단계의 출력을 받아 처리한다.

분기가 없으니 파이프라인 구조를 선택했다.

---

## 2. 슬라이드에서 영상까지

슬라이드에는 텍스트 외에도 표와 그림이 있다. 예를 들어 매출 그래프에서 범례를 읽지 못하면 어느 제품의 매출이 늘었는지 대본에 잘못 쓸 수 있다. 그래서 이미지와 텍스트를 함께 분석하는 구조를 계획했다.

LangGraph에서 세 단계를 한 방향으로 연결했다. Gradio 화면에서 PPT를 받아 마지막 단계가 돌려준 영상 경로를 출력한다. ([그래프 정의와 업로드 화면](https://github.com/dorec9/AI-Lecture-Agent/blob/3d3e3b10f640d7ef6d081b128f25e62d0236bb75/src/main.py))

| 단계 | 입력 | 기대하는 결과 |
|---|---|---|
| 슬라이드 분석 | PPT | 장별 이미지와 분석 내용 |
| 대본 작성 | 분석 내용 | 장별 설명 대본 |
| 영상 합성 | 이미지와 대본 | 음성 파일과 MP4 영상 |

### 단계별 결과를 기록하는 방법

`state.py`에서 파이프라인 전체 상태를 7개 필드로 정의했다.

```python
class State(TypedDict):
    ppt_path: str
    image_paths: List[str]
    ppt_analysis: List[str]
    scripts: List[str]
    audio_paths: List[str]
    final_video_path: Optional[str]
    status: str
```

각 필드가 어느 노드에서 채워지는지 추적할 수 있다.

- `ppt_path`: 사용자 입력, 초기값
- `image_paths`: analyze 노드에서 슬라이드 이미지 변환 후 채워짐
- `ppt_analysis`: analyze 노드에서 GPT-4o-mini 분석 결과
- `scripts`: generate_script 노드에서 생성
- `audio_paths`: synthesize 노드에서 OpenAI TTS 결과
- `final_video_path`: synthesize 노드 종료 시 MoviePy 렌더링 결과
- `status`: 진행 상태 문자열

이렇게 항목을 정하면 어떤 단계가 어떤 값을 채워야 하는지 읽기 쉽다. 다만 타입을 적어도 실행 중 파일이 실제로 생성됐는지 자동으로 확인해 주지는 않는다. ([상태 정의](https://github.com/dorec9/AI-Lecture-Agent/blob/3d3e3b10f640d7ef6d081b128f25e62d0236bb75/src/state.py))

## 3. 공개 코드에서 확인한 문제

### 모델 설명과 모듈의 차이

프로젝트 소개에는 GPT-4o mini로 슬라이드를 분석하고 Google Cloud TTS로 음성을 만든다고 적혀 있다. 영상 합성 도구는 MoviePy다. ([프로젝트 소개](https://github.com/dorec9/AI-Lecture-Agent/blob/3d3e3b10f640d7ef6d081b128f25e62d0236bb75/README.md))

반면 공개 모듈에는 Gemini 1.5 Flash를 초기화하는 코드가 남아 있다. 실제 분석 함수는 모델을 호출하지 않고 예시 문장을 돌려준다. 모델 이름만 보고 어떤 모델로 영상이 만들어졌는지 판단하기 어려운 이유다.

### 완료 상태와 영상 파일의 차이

대본 생성 함수도 예시 문장을 반환한다. 마지막 함수는 음성 합성과 영상 편집을 수행할 위치를 주석으로 남겨두고 고정 경로와 완료 상태를 반환한다. ([세 단계의 함수 구현](https://github.com/dorec9/AI-Lecture-Agent/blob/3d3e3b10f640d7ef6d081b128f25e62d0236bb75/src/nodes.py))

해당 위치에 파일이 없다면 재생할 영상도 없다. 이전 작업의 파일이 남아 있다면 새 PPT와 무관한 영상을 보여줄 위험도 있다.

## 4. 다시 만든다면 무엇부터 확인할까

먼저 세 장짜리 PPT로 전체 흐름을 검증하겠다. 각 슬라이드에 다른 제목을 넣고, 분석 내용과 대본에 해당 제목이 순서대로 나타나는지 확인한다. 음성 합성 전에는 이미지와 대본 개수가 같은지도 검사한다.

영상은 작업마다 새 경로에 저장한다. 저장한 파일을 열어 영상과 음성이 모두 재생되는지 확인한 뒤에만 완료로 표시한다. 표와 그래프가 들어간 슬라이드는 원본 수치와 대본의 수치를 비교한다.

슬라이드별 병렬 처리는 그다음이다. 처리 순서가 달라져도 슬라이드 번호를 기준으로 대본과 음성을 다시 맞춰야 한다. 먼저 한 장의 내용이 영상까지 제대로 전달되는지 확인해야 속도 개선도 의미가 있다.
