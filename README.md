# Construction Engineering Lab Management System Contract Consistency Verification Repo

English | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md) | [日本語](README.ja.md)

Construction Engineering Lab Management System contract consistency verification repo (`lab-management-system-contract-test`) — one-sentence system positioning (TBD).

This repository is the runnable companion project for the case (TBD) of the book "(book info TBD)" and serves as the **source of truth** for the book's code blocks.

## Quick Start

```bash
# Prerequisites: node + npm (dependencies always via npmmirror)
npm install --registry=https://registry.npmmirror.com                    # Install dependencies
node scripts/check_ssot_coverage.mjs    # L2 SSOT coverage check
npx --no tsc --noEmit                   # L3 types
npx --no vitest run                     # L4 contract tests
```

## Features

Describe the core features point by point (see `docs/functions/function-tree.md`).

## Tech Stack

| Technology | Version |
| :--- | :--- |
| vitest / TypeScript | see package.json (pinned) |

> Dependency versions match the `version_lock` in `version-lock.json`; no libraries outside the lock are introduced.

## Companion Book and Chapter Mapping

| Chapter | Topic | Source files |
| :--- | :--- | :--- |
| (TBD) | | |

### Book 1: ASP.NET Core: From Basics to Real-World Projects

- Book positioning: xr-know-016; the body code blocks of chapter 36 anchor to this repo via `source=`
- Companion version: `v0.3.5-20260923` (registry frozen tag; the code follows this)

| Chapter | Chapter title | Source files |
| :--- | :--- | :--- |
| 36 | Frontend-Backend Collaboration: REST Contracts and Frontend Integration | — |
## Quick Links

- [CLAUDE.md](CLAUDE.md) — Development conventions and coding standards
- System Architecture (docs/ARCHITECTURE.md not yet created) — Structure / boundaries / data flow / decisions
- [Function Spec](docs/functions/function-tree.md) — Feature names, descriptions, and acceptance criteria
- Future Development Plan (PLAN.md not yet created) — Backlog and iteration direction
- Changelog (CHANGELOG.md not yet created) — Version change history
