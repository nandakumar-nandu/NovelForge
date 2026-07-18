# Changelog

All notable changes to the NovelForge project will be documented in this file.

## [0.8.0] - 2026-07-18 11:35:00+05:30

### Added
- **Chapter Editor**: A new interface to read chapters in sequence and manually edit them using a rich text area.
- **Version History**: Saves the original generated chapter content alongside manual edits, with a toggle to view the original version.
- **Single Chapter Regeneration**: "Regenerate Chapter" button allows re-running generation for just one chapter, maintaining narrative consistency using the existing story bible and continuity ledger up to that point.
- Updated `WALKTHROUGH.md` with "Editing Chapters" and "Chapter Regeneration" sections.
- Updated `SCREENTOUR.md` detailing the "Chapter Editor" screen.

## [0.7.0] - 2026-07-18 10:59:18+05:30

### Added
- Socket.io real-time project dashboard in `GenerationPanel.tsx` with generation stage indicator, progress bar, live word count, estimated API cost, error display with retry button, and Pause / Resume / Stop controls.
- `GET /api/projects/:id/export?format=docx|txt` endpoint using the `docx` library to export the novel with title page, copyright placeholder, chapter headings with page breaks, and clean paragraph formatting.
- Updated `WALKTHROUGH.md` with "Live Dashboard" and "Exporting Your Novel" sections.
- Updated `SCREENTOUR.md` detailing the "Project Dashboard" real-time elements.

## [0.6.0] - 2026-07-18 10:55:49+05:30

### Added
- `/backend/src/services/continuityService.ts` — `updateLedger(chapter, currentLedger)`: After each chapter, calls OpenAI to extract updates: character locations, emotional states, injuries, secrets revealed, promises made, active subplots, timeline progression.
- `/backend/src/services/reviewService.ts` — `reviewChapter(chapter, storyBible, ledger)`: Auto-reviews checking for: contradictions, POV errors, timeline errors, character inconsistencies, repetition, weak transitions. Revises and returns a corrected version if issues are found.
- Updated `README.md` with Mermaid diagram for the per-chapter processing loop.
- Updated `WALKTHROUGH.md` with "Continuity System" section.

## [0.5.0] - 2026-07-18 10:37:00+05:30

### Added
- `backend/src/queues/novelQueue.ts` — BullMQ queue connected to Redis with exponential back-off retry.
- `backend/src/workers/novelWorker.ts` — Persistent background worker that sequentially writes each chapter via OpenAI, saves prose to MongoDB immediately after generation, extracts new narrative facts to the ContinuityLedger, and emits Socket.io progress events.
- `POST /api/projects/:id/generate-novel` — REST endpoint that enqueues the generation job and immediately returns HTTP 202 (job persists even if browser is closed).
- Socket.io integration: `socket.io` on backend, `socket.io-client` on frontend, with `QueueEvents` bridging BullMQ → Socket.io.
- `GenerationPanel.tsx` — Live progress slide-over with real-time Socket.io logs, chapter completion grid, and job status badges.
- `"Write Novel"` project card button (`id="btn-write-novel-card-{id}"`) to open the generation panel.
- Replaced simulated job state in `App.tsx` with live Socket.io-driven `jobs` state.
- Vite proxy config updated to pass WebSocket `/socket.io` traffic to the backend.

## [0.4.0] - 2026-07-18 09:32:00+05:30

### Added
- `/backend/src/services/plotService.ts` — Core plot structuring service providing:
  - `generatePlotStructure(project, storyBible, charBible)`: generates openingHook, incitingIncident, mainConflict, turningPoints[], midpoint, majorReversal, lowestPoint, climax, and resolution using OpenAI.
  - `generateChapterOutlines(project, plot)`: generates detailed scene outlines for every chapter with word count distribution dynamically fitted to narrative pacing.
- `POST /api/projects/:id/generate-plot` — API endpoint that calls plotService and updates project details and chapters in MongoDB.
- `PlotOutlinePanel.tsx` — Full slide-over panel displaying overall master plot structure and collapsible chapter lists with detailed outlines (POV, location, events, conflict, character development, continuity requirements, target word counts).
- "Plot & Outline" dashboard project buttons (`id="btn-view-outline-{id}"`) to open the plot slide-over.
- Tech stack badges in `README.md` containing version numbers.
- Mermaid flowchart in `README.md` for pre-generation pipeline.
- Detailed user guides for plot outlines in `WALKTHROUGH.md`.

## [0.3.0] - 2026-07-16 11:28:00+05:30

### Added
- `openai@^4.52.0` SDK installed in `/backend`.
- `/backend/src/services/bibleService.ts` — Three exported async functions:
  - `extractCharacterNames(outline)` — lightweight call to pull named characters from the outline.
  - `generateStoryBible(project)` — two-phase prompt (system + user) that extracts 8 structured world sections: `worldRules`, `history`, `timeline`, `locations`, `factions`, `magicTechRules`, `terminology`, `namingConventions`. Every prompt section is commented explaining why that instruction produces better output.
  - `generateCharacterBible(project, storyBible, names)` — parallel per-character extraction with 14-field profiles including `voicePatterns`, `secrets`, `characterArc`, etc. Each character gets a dedicated focused API call for higher quality output.
- `POST /api/projects/:id/generate-bible` — Orchestrates two-phase generation and persists results to MongoDB.
- `PATCH /api/projects/:id/bible` — Persists user-edited Story Bible changes back to MongoDB.
- `/frontend/src/components/BibleEditor.tsx` — Full slide-over panel with:
  - AI-powered "Generate Bible" button with multi-step loading animation.
  - Collapsible sections for World Rules, Locations, Lore/Terminology, and Character Bible.
  - Inline editable `<textarea>` fields for every Story Bible property.
  - `CharacterCard` sub-component with 9 editable fields per character.
  - "Save Changes" / "Save All Changes" buttons calling the `PATCH` endpoint.
  - Secret field reveal/hide toggle for character secrets.
- "Story Bible" button on each Dashboard project card (`id="btn-view-bible-{id}"`) triggers the slide-over.
- `OPENAI_MODEL` env var support — defaults to `gpt-4o-mini`, overrideable per deployment.
- Mermaid sequence diagram added to `README.md` for the Bible generation flow.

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
