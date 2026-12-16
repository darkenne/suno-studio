# Suno Studio — Claude Code Rules

## UI 작업 규칙

새로운 페이지, 컴포넌트, 패턴을 만들거나 기존 UI를 수정할 때는 **반드시 `DESIGN.md`를 먼저 읽고** 시작한다.

- 색상, 폰트, 간격, 컴포넌트는 `DESIGN.md`에 정의된 토큰과 패턴만 사용한다.
- 임의의 하드코딩된 색상(`#fff`, `rgba(...)` 등)이나 픽셀 값을 새로 만들지 않는다.
- 기존 글로벌 클래스(`.btn`, `.seg`, `.input`, `.label`, `.hint`, `.section` 등)를 우선 재사용한다.
- 새 컴포넌트를 만들면 `DESIGN.md` 섹션 10의 체크리스트를 확인한다.

## 프로젝트 구조

```
web/
├── src/
│   ├── app/
│   │   ├── globals.css       ← 모든 디자인 토큰 및 글로벌 컴포넌트 스타일
│   │   └── api/              ← API routes (Next.js App Router)
│   ├── components/
│   │   ├── ui/               ← 범용 UI 컴포넌트 (Seg, Select, Slider, Chip, Menu, Waveform)
│   │   ├── shell/            ← 앱 셸 (TopBar, Nav, Aside, Player, LyricsOverlay, Tweaks)
│   │   ├── create/           ← 음악 생성 패널
│   │   ├── library/          ← 라이브러리 뷰
│   │   ├── home/             ← 홈 뷰
│   │   ├── playlists/        ← 플레이리스트 뷰
│   │   └── cover/            ← 커버 이미지 컴포넌트
│   ├── hooks/                ← 커스텀 훅
│   ├── lib/                  ← 유틸리티, Supabase 클라이언트
│   └── types/                ← TypeScript 타입 정의
├── supabase/                 ← DB 스키마 및 마이그레이션 SQL
└── DESIGN.md                 ← 디자인 시스템 문서 (UI 작업 시 필수 참조)
```

## 데이터 저장 구조

- 트랙/플레이리스트 데이터는 Supabase `studio_snapshots` 테이블에 `user_id` 기준으로 저장
- 생성된 음원/커버는 Supabase Storage `media` 버킷의 `<user_id>/` 아래에 자동 보관 (`/api/storage/archive`, Suno 원본은 14일 후 삭제됨)
- 로그인하지 않은 방문자는 Supabase 익명 계정(게스트)으로 자동 시작. 공용 Suno 키 사용 시 게스트 전체 합산 하루 20곡 한도 (`guest_usage`, `/api/generate`)
- 모든 API 호출에 `Authorization: Bearer <access_token>` 헤더 필요
- 클라이언트에서 `accessToken` 상태를 관리하며 fetch에 전달


# CLAUDE.md

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.
