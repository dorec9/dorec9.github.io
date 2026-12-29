---
title: "소개"
permalink: /about/
layout: single
author_profile: false
---

## 이도현

경영기획/IT기획 직무를 지향하는 기획자입니다.

데이터 기반 의사결정, 프로젝트 설계, AI 활용 업무 자동화에 관심을 갖고 있으며, 이 블로그에서는 실무 관점의 인사이트를 기록합니다.

### 설계와 개선 기록

- [프로젝트 회고](/categories/project-retrospect/)에서 설계 판단과 변경 과정을 살펴보세요.
- [자동 발행 설계 일지](/categories/harness-engineering/)에서 AI로 글을 발행하는 과정과 개선 기록을 확인하세요.

### 주제별 글

{% for item in site.data.navigation.main %}
{% if item.url contains '/categories/' %}
- [{{ item.title }}]({{ item.url | relative_url }})
{% endif %}
{% endfor %}
