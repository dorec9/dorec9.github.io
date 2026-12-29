---
title: "Ubuntu 24.04에서 AI 코딩 환경 구축하기 — Ghostty + tmux + Claude Code"
date: 2026-04-02
categories: harness-engineering
tags: [Ubuntu, Ghostty, tmux, Claude-Code, 환경구축]
excerpt: "블로그 자동화 하네스를 위한 개발 환경을 Ghostty, tmux, Claude Code 조합으로 세팅한 과정을 정리했다."
---

Ubuntu 24.04 데스크톱에서 블로그 작업을 시작하고, 터미널 창을 닫은 뒤에도 같은 작업 화면으로 돌아오는 것이 목표였다. 세 도구 중 작업을 유지하는 역할은 tmux가 맡는다.

| 도구 | 역할 |
|---|---|
| Ghostty | 터미널 창과 탭 표시 |
| tmux | 작업 세션 유지와 화면 분할 |
| Claude Code | 프로젝트 파일을 읽고 코드 작성 |

원격 서버에 접속한다면 작업을 이어갈 서버에서 tmux를 시작한다. 서버가 재부팅되면 세션도 끝난다.

## 1. 사전 준비

Ubuntu 24.04 LTS 기본 상태에서 curl과 git이 없었다.

```bash
sudo apt update && sudo apt install curl git -y
```

확인:

```bash
curl --version   # 8.5.0
git --version    # 2.43.0
```

---

## 2. Ghostty 설치

Ubuntu 24.04용 사전 빌드 패키지는 커뮤니티가 관리한다. 나는 당시 PPA를 사용했다. 설치할 때는 [Ghostty 배포 안내](https://ghostty.org/docs/install/binary)에서 Ubuntu 버전에 맞는 패키지를 확인한다.

[Ubuntu용 배포 페이지](https://github.com/mkasberg/ghostty-ubuntu/releases)에서 24.04와 CPU 아키텍처에 맞는 .deb 파일을 내려받는다. 다운로드한 폴더에서 아래 명령의 파일명을 실제 이름으로 바꾼다.

```bash
dpkg --print-architecture
sudo apt install ./ghostty-package.deb
ghostty +version
```

### 설정 파일 생성

Ghostty는 제로 설정 철학이라 설정 파일 없이도 동작하지만, 커스터마이징을 위해 직접 만들었다.

```bash
mkdir -p ~/.config/ghostty
nano ~/.config/ghostty/config.ghostty
```

Ghostty 1.2.3부터 기본 파일명은 `config.ghostty`다. 이전 버전은 `config`를 쓴다. 기존 설정이 있으면 해당 파일을 먼저 확인한다. ([Ghostty 설정 경로](https://ghostty.org/docs/config))

```ini
# 창 테마 (다크 모드)
window-theme = dark

# 테마 (다크/라이트 자동 전환)
theme = dark:Catppuccin Mocha,light:Catppuccin Latte

# 탭 전환 (Super+좌/우)
keybind = super+left=previous_tab
keybind = super+right=next_tab

# 분할 구분선 색상
split-divider-color = #ff6600
```

### 설정 확인

설정이 제대로 적용됐는지 확인:

```bash
ghostty +show-config 2>&1 | head -20
```

설정 변경 후 Ghostty 창에서 다시 불러온다. tmux 안에서는 터미널 종류를 나타내는 TERM 값이 바뀔 수 있다.

### 유용한 CLI 명령어

```bash
ghostty +list-themes          # 내장 테마 미리보기
ghostty +list-fonts           # 사용 가능 폰트 목록
ghostty +show-config --default --docs  # 모든 설정 옵션 + 설명
```

### 핵심 단축키

| 동작 | 단축키 |
|------|--------|
| 새 탭 | Ctrl+Shift+T |
| 수평 분할 (아래로) | Ctrl+Shift+E |
| 수직 분할 (오른쪽으로) | Ctrl+Shift+O |
| 분할 패인 이동 | Ctrl+Alt+방향키 |
| 스크롤백 검색 | Ctrl+Shift+F |
| 설정 리로드 | Ctrl+Shift+, |
| 복사 / 붙여넣기 | Ctrl+Shift+C / Ctrl+Shift+V |

---

## 3. tmux 설치 및 설정

### 설치

Ubuntu 24.04 공식 저장소에서 설치한다. ([tmux 시작 가이드](https://github.com/tmux/tmux/wiki/Getting-Started))

```bash
sudo apt install tmux -y
tmux -V   # tmux 3.4
```

### 설정 파일 작성

복사/붙여넣기 편의성과 직관적인 키바인딩에 초점을 맞췄다.

아래 복사 설정은 X11과 xclip을 기준으로 한다. Wayland 환경에서는 클립보드 연동이 다를 수 있다.

```bash
sudo apt install xclip -y
```

설정 파일 생성:

```bash
nano ~/.tmux.conf
```

```bash
# ── 프리픽스: Ctrl+a (Ctrl+b보다 손이 편함) ──
set-option -g prefix C-a
unbind C-b
bind C-a send-prefix

# ── 마우스 ──
set -g mouse on

# ── 복사/붙여넣기 (시스템 클립보드 연동) ──
setw -g mode-keys vi

# 마우스 드래그 → 자동 복사
bind -T copy-mode-vi MouseDragEnd1Pane send-keys -X copy-pipe-and-cancel "xclip -selection clipboard"

# v로 선택 시작, y로 복사 (vim 스타일)
bind -T copy-mode-vi v send-keys -X begin-selection
bind -T copy-mode-vi y send-keys -X copy-pipe-and-cancel "xclip -selection clipboard"

# Ctrl+a를 누른 뒤 Ctrl+v로 붙여넣기
bind C-v run "xclip -selection clipboard -o | tmux load-buffer - && tmux paste-buffer"

# ── 화면 분할 (직관적) ──
bind | split-window -h -c "#{pane_current_path}"
bind - split-window -v -c "#{pane_current_path}"
unbind '"'
unbind %

# ── 패인 이동 (Alt+방향키, 프리픽스 없이) ──
bind -n M-Left select-pane -L
bind -n M-Right select-pane -R
bind -n M-Up select-pane -U
bind -n M-Down select-pane -D

# ── 기본 설정 ──
set -g base-index 1
setw -g pane-base-index 1
set -g history-limit 10000
set -g default-terminal "screen-256color"

# ── 설정 리로드 ──
bind r source-file ~/.tmux.conf \; display "Config reloaded!"

# ── Ghostty 호환 ──
set -s extended-keys on
set -s extended-keys-format csi-u
```

실행 중인 tmux 세션이 있으면 서버를 종료하지 않고 설정을 다시 읽는다. 처음 시작하는 경우에는 아래 대신 다음 섹션의 세션 생성 명령을 실행한다.

```bash
tmux source-file ~/.tmux.conf
```

### 복사/붙여넣기 사용법

가장 편한 방법: 마우스 드래그로 텍스트 선택 → 손 떼면 자동 클립보드 복사 → Ctrl+Shift+V로 붙여넣기.

tmux 안에서 복사한 내용을 브라우저 등 외부 앱에 Ctrl+V로 붙여넣기도 가능하다.

### 핵심 단축키 (프리픽스: Ctrl+a)

| 동작 | 단축키 |
|------|--------|
| 수직 분할 (좌/우) | Ctrl+a → \| |
| 수평 분할 (위/아래) | Ctrl+a → - |
| 패인 이동 | Alt+방향키 (프리픽스 없이) |
| 새 윈도우 | Ctrl+a → c |
| 다음 윈도우 | Ctrl+a → n |
| 세션 분리 (백그라운드) | Ctrl+a → d |
| 세션 재접속 | tmux attach |
| 설정 리로드 | Ctrl+a → r |

---

## 4. Claude Code 설치

### 설치

[Claude Code 설치 안내](https://code.claude.com/docs/en/setup)에서 Linux용 네이티브 설치 방법을 확인했다.
Node.js 의존성 없이 단일 명령으로 설치되고, 자동 업데이트가 내장되어 있다.

```bash
curl -fsSL https://claude.ai/install.sh | bash
```

설치 완료 후 PATH 설정이 필요했다:

```bash
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.bashrc && source ~/.bashrc
```

확인:

```bash
claude --version
```

### 로그인

```bash
claude
```

처음 실행하면 브라우저가 열리면서 Anthropic 로그인 화면이 나온다.
사용 중인 계정이나 조직에서 제공하는 인증 방식을 선택한다.

### 진단

```bash
claude doctor
```

설치 방식과 업데이트 상태를 확인한다. 명령을 찾지 못하면 새 터미널에서 PATH를 점검한다.

### 프로젝트 초기화

```bash
mkdir -p ~/blog-harness
cd ~/blog-harness
git init -b main
```

### CLAUDE.md 생성

Claude Code 세션에서 직접 생성을 지시했다:

```bash
cd ~/blog-harness
claude
```

생성된 CLAUDE.md 핵심 내용:

```markdown
# Blog Automation Harness

## Project
- 취업용 기술 블로그 (경영기획/IT기획 타겟)
- GitHub Pages + Jekyll 기반
- 하네스 엔지니어링으로 AI 에이전트 블로그 자동화 설계

## Rules
- IMPORTANT: 한국어 작성, 실무자 시점
- IMPORTANT: 과장 표현 금지
- YOU MUST: 모든 주장에 데이터/소스 근거 포함
- 커밋 메시지 한국어

## Categories (6개)
1. 프로젝트 회고
2. 경영기획·IT기획 직무 인사이트
3. 데이터 분석/통계
4. 업계 트렌드 리서치
5. 경영·경제 분석
6. AI 하네스 엔지니어링 설계 일지
```

---

## 5. 세 도구 통합 워크플로우

```bash
# 1. Ghostty에서 tmux 세션 시작
tmux new -s harness

# 2. 수직 분할
# Ctrl+a → |

# 3. 왼쪽 패인: Claude Code
cd ~/blog-harness && claude

# 4. Alt+오른쪽 (오른쪽 패인으로 이동)
# 오른쪽 패인: 파일 확인, git, 빌드 등 일반 작업

# 5. 작업 중단 시
# Ctrl+a → d (세션 분리, 백그라운드 유지)

# 6. 다시 돌아올 때
tmux attach -t harness
```

---

## 세션 복귀 확인

터미널을 닫기 전에 Ctrl+a를 누르고 d를 눌러 세션을 분리한다. 새 창에서 `tmux ls`로 harness 세션을 확인한 뒤 다시 연결한다. 두 화면과 작업 디렉터리가 그대로 보이면 블로그 초기 설정을 이어갈 수 있다.
