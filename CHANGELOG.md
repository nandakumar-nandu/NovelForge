# Changelog

All notable changes to the NovelForge project will be documented in this file.

## [0.2.0] - 2026-07-15 17:35:33+05:30

### Added
- `/shared/types/project.ts` — Fully-documented TypeScript interfaces: `Project`, `StoryBible`, `CharacterBible`, `LocationBible`, `LoreBible`, `ChapterOutline`, `Chapter`, `ContinuityEntry`, `ContinuityLedger`, and `GenerationJob`. Every field includes a JSDoc comment explaining its role in the novel generation pipeline.
- `/backend/src/models/Project.ts` — Mongoose schema mirroring all shared TypeScript interfaces, including nested sub-schemas for story bible assets, chapters, continuity logs, and generation jobs.
- `GET /projects` and `POST /projects` REST endpoints on the Express backend, automatically scaffolding empty chapter slots on project creation.
- Multi-step project creation wizard on the frontend (3 steps: Concept → Outline → Structure), featuring a visual `StepIndicator` component with animated progress states.
- Backend-connected project list on the Dashboard: real-time load, empty state, error state with retry, and rich project cards showing genre, audience, tone, style, word count progress bar, and chapter metrics.
- `/shared/index.ts` re-export entry-point; `shared/package.json` and `tsconfig.json` updated to match new multi-directory module layout.
- Mermaid ER diagram added to `README.md` documenting the full Project entity relationship tree.

## [0.1.0] - 2026-07-14 15:07:09+05:30


### Added
- Monorepo workspace architecture with NPM Workspaces for packages (`/frontend`, `/backend`, `/shared`).
- Shared package containing common TypeScript models (`Project`, `StoryBible`, `Chapter`, `JobStatus`).
- Express API server with MongoDB connection (Mongoose) and Redis connection (ioredis) client modules.
- REST `/health` service checking statuses of database and cache server subsystems.
- Vite + React + TypeScript + Tailwind CSS v3 application with a premium dark mode NovelForge dashboard UI, dynamic mock statuses, active generation job trackers, and an interactive "New Project" form modal.
- Multi-diagram system documentation:
  - System architecture in `README.md`
  - Narrative extraction and writing pipeline in `README.md`
  - Async task job queues sequence in `README.md`
  - User journeys in `WALKTHROUGH.md`
  - Screen mapping blueprints in `SCREENTOUR.md`
