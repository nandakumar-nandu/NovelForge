# Changelog

All notable changes to the NovelForge project will be documented in this file.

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
