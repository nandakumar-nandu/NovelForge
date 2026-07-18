# Screen Tour: NovelForge Interface Architecture

This document describes the planned user interface layouts and screen interactions for the NovelForge application.

---

## Screen Mapping Blueprint

The NovelForge workspace is centered around a unified sidebar layout allowing immediate navigation between planning, writing, monitoring, and export workflows:

```mermaid
graph TD
    Dashboard["1. Project Dashboard<br/>(Central Hub)"]
    
    Dashboard --> StoryBible["2. Story Bible Workspace<br/>(Characters, Locations, Lore)"]
    Dashboard --> Planner["3. Chapter Planner<br/>(Outline & Structuring)"]
    Dashboard --> Editor["4. Manuscript Editor<br/>(Split-pane Writing Workspace)"]
    Dashboard --> Settings["5. Configuration Panel<br/>(API Keys & Models)"]
    Dashboard --> Logs["6. Worker Queue & Logs<br/>(BullMQ Activity Feed)"]
    
    Planner --> |Double-click Chapter| Editor
    Editor <--> |Sidebar Reference| StoryBible
```

---

## Implemented Screens

### 1. Project Dashboard ✅

**Route**: `/` (root)

The central command centre for all manuscript work. Implemented in `frontend/src/App.tsx`.

**Left Sidebar**:
- **NovelForge logo** with gradient icon and "AI Writer Engine" subtitle.
- **Navigation links**: Dashboard (active), Story Bible, Chapter Generator, Agent Workflows, Document Export, Configuration.
- **Service Health widget** — live-polling `/api/health` every 8 s to display coloured status indicators for the API Gateway, MongoDB, and Redis.
- **User profile stub** (name + tier badge).

**Header Bar**:
- Global search input (placeholder, wired for future implementation).
- OpenAI connection status badge.

**Main Content Area**:
- **Welcome banner** with a gradient headline and the primary **"New Project"** CTA button (`id="btn-new-project"`).
- **Stats row** — four cards showing: Active Manuscripts, Total Word Count, Chapters Generated, Average Completion %. All values are derived live from the projects API response.
- **Project list** (`lg:col-span-2`):
  - Fetches `GET /api/projects` on mount and on manual refresh (`id="btn-refresh-projects"`).
  - **Loading state**: spinner + "Loading manuscripts from database…"
  - **Error state**: rose-coloured alert with backend error message and hint to check if the server is running.
  - **Empty state**: centred icon + "No manuscripts yet" prompt.
  - **Project cards** (id `project-card-{id}`): title, genre badge, `StatusBadge` component, summary excerpt, audience/tone/style meta-tags, animated word-count progress bar, chapter count, creation date, and "Open Editor" chevron link.
- **Right column widgets**:
  - **Active Generation Queue** — simulated BullMQ job list with live progress bars.
  - **Generation Pipeline** — 4-step numbered list with animated active indicator on step 4.

---

### 2. New Project Form — 3-Step Wizard ✅

**Trigger**: "New Project" button on Dashboard → opens a full-screen backdrop modal.

Implemented as an inline wizard in `App.tsx`, composed of a reusable `StepIndicator` component.

#### `StepIndicator` Component

Renders a horizontal stepper with three named steps: **Concept → Outline → Structure**.

| State | Visual |
|---|---|
| Completed step | Filled violet circle with ✓ icon; connector line turns violet |
| Active step | Violet-border circle with step number; label turns violet |
| Pending step | Dark circle with grey number; grey connector; grey label |

---

#### Step 1 — Concept (`id="btn-wizard-next"` advances)

| Field | Element | ID |
|---|---|---|
| Novel Title | Text input (required) | `input-title` |
| Genre | `<select>` — 10 genre options | `select-genre` |
| Target Audience | `<select>` — YA / NA / Adult / Middle Grade | `select-audience` |
| Prose Tone | Toggle-button pill group — 8 tone options | (inline buttons) |

**Advance condition**: Title must be non-empty.

---

#### Step 2 — Outline (`id="btn-wizard-next"` advances)

| Field | Element | ID |
|---|---|---|
| Story Outline / Premise | Large `<textarea>` (10 rows) with live char counter | `input-summary` |

- Blue info box explains what to paste (1–3 pages of synopsis).
- Amber warning shown if text < 30 chars and user has started typing.

**Advance condition**: Summary must be ≥ 30 characters.

---

#### Step 3 — Structure (`id="btn-wizard-submit"` submits)

| Field | Element | ID |
|---|---|---|
| Target Word Count | Number input (step 5000) | `input-wordcount` |
| Chapter Count | Number input; shows computed words/chapter | `input-chapters` |
| Writing Style / POV | Toggle-button pill group — 6 style options | (inline buttons) |
| Configuration Preview | Read-only summary grid of all chosen values | — |

**Submit**: `POST /api/projects` → on success, closes modal and re-fetches project list. Shows `Loader2` spinner and "Forging…" label while request is in-flight.

**Back / Cancel**: `id="btn-wizard-back"` — returns to previous step (or closes modal if on Step 1). `id="btn-close-wizard"` — always closes.

---

### 3. Project Dashboard (Live Controls) ✅

**Trigger**: Click "Write Novel" on any project card (or the corresponding button) opens the **GenerationPanel**.

**Real-Time Elements**:
- **Generation Stage Indicator**: Active visual feedback of the current worker state (e.g., queued, generating, completed, failed, paused).
- **Progress Bar**: An animated visual bar that progresses from 0% to 100% as chapters are generated, driven by live socket events.
# Screen Tour: NovelForge Interface Architecture

This document describes the planned user interface layouts and screen interactions for the NovelForge application.

---

## Screen Mapping Blueprint

The NovelForge workspace is centered around a unified sidebar layout allowing immediate navigation between planning, writing, monitoring, and export workflows:

```mermaid
graph TD
    Dashboard["1. Project Dashboard<br/>(Central Hub)"]
    
    Dashboard --> StoryBible["2. Story Bible Workspace<br/>(Characters, Locations, Lore)"]
    Dashboard --> Planner["3. Chapter Planner<br/>(Outline & Structuring)"]
    Dashboard --> Editor["4. Manuscript Editor<br/>(Split-pane Writing Workspace)"]
    Dashboard --> Settings["5. Configuration Panel<br/>(API Keys & Models)"]
    Dashboard --> Logs["6. Worker Queue & Logs<br/>(BullMQ Activity Feed)"]
    
    Planner --> |Double-click Chapter| Editor
    Editor <--> |Sidebar Reference| StoryBible
```

---

## Implemented Screens

### 1. Project Dashboard ✅

**Route**: `/` (root)

The central command centre for all manuscript work. Implemented in `frontend/src/App.tsx`.

**Left Sidebar**:
- **NovelForge logo** with gradient icon and "AI Writer Engine" subtitle.
- **Navigation links**: Dashboard (active), Story Bible, Chapter Generator, Agent Workflows, Document Export, Configuration.
- **Service Health widget** — live-polling `/api/health` every 8 s to display coloured status indicators for the API Gateway, MongoDB, and Redis.
- **User profile stub** (name + tier badge).

**Header Bar**:
- Global search input (placeholder, wired for future implementation).
- OpenAI connection status badge.

**Main Content Area**:
- **Welcome banner** with a gradient headline and the primary **"New Project"** CTA button (`id="btn-new-project"`).
- **Stats row** — four cards showing: Active Manuscripts, Total Word Count, Chapters Generated, Average Completion %. All values are derived live from the projects API response.
- **Project list** (`lg:col-span-2`):
  - Fetches `GET /api/projects` on mount and on manual refresh (`id="btn-refresh-projects"`).
  - **Loading state**: spinner + "Loading manuscripts from database…"
  - **Error state**: rose-coloured alert with backend error message and hint to check if the server is running.
  - **Empty state**: centred icon + "No manuscripts yet" prompt.
  - **Project cards** (id `project-card-{id}`): title, genre badge, `StatusBadge` component, summary excerpt, audience/tone/style meta-tags, animated word-count progress bar, chapter count, creation date, and "Open Editor" chevron link.
- **Right column widgets**:
  - **Active Generation Queue** — simulated BullMQ job list with live progress bars.
  - **Generation Pipeline** — 4-step numbered list with animated active indicator on step 4.

---

### 2. New Project Form — 3-Step Wizard ✅

**Trigger**: "New Project" button on Dashboard → opens a full-screen backdrop modal.

Implemented as an inline wizard in `App.tsx`, composed of a reusable `StepIndicator` component.

#### `StepIndicator` Component

Renders a horizontal stepper with three named steps: **Concept → Outline → Structure**.

| State | Visual |
|---|---|
| Completed step | Filled violet circle with ✓ icon; connector line turns violet |
| Active step | Violet-border circle with step number; label turns violet |
| Pending step | Dark circle with grey number; grey connector; grey label |

---

#### Step 1 — Concept (`id="btn-wizard-next"` advances)

| Field | Element | ID |
|---|---|---|
| Novel Title | Text input (required) | `input-title` |
| Genre | `<select>` — 10 genre options | `select-genre` |
| Target Audience | `<select>` — YA / NA / Adult / Middle Grade | `select-audience` |
| Prose Tone | Toggle-button pill group — 8 tone options | (inline buttons) |

**Advance condition**: Title must be non-empty.

---

#### Step 2 — Outline (`id="btn-wizard-next"` advances)

| Field | Element | ID |
|---|---|---|
| Story Outline / Premise | Large `<textarea>` (10 rows) with live char counter | `input-summary` |

- Blue info box explains what to paste (1–3 pages of synopsis).
- Amber warning shown if text < 30 chars and user has started typing.

**Advance condition**: Summary must be ≥ 30 characters.

---

#### Step 3 — Structure (`id="btn-wizard-submit"` submits)

| Field | Element | ID |
|---|---|---|
| Target Word Count | Number input (step 5000) | `input-wordcount` |
| Chapter Count | Number input; shows computed words/chapter | `input-chapters` |
| Writing Style / POV | Toggle-button pill group — 6 style options | (inline buttons) |
| Configuration Preview | Read-only summary grid of all chosen values | — |

**Submit**: `POST /api/projects` → on success, closes modal and re-fetches project list. Shows `Loader2` spinner and "Forging…" label while request is in-flight.

**Back / Cancel**: `id="btn-wizard-back"` — returns to previous step (or closes modal if on Step 1). `id="btn-close-wizard"` — always closes.

---

### 3. Project Dashboard (Live Controls) ✅

**Trigger**: Click "Write Novel" on any project card (or the corresponding button) opens the **GenerationPanel**.

**Real-Time Elements**:
- **Generation Stage Indicator**: Active visual feedback of the current worker state (e.g., queued, generating, completed, failed, paused).
- **Progress Bar**: An animated visual bar that progresses from 0% to 100% as chapters are generated, driven by live socket events.
- **Chapter Completion Grid**: A visual grid of squares representing each chapter; updates colors in real-time (grey -> pulsing violet -> emerald) as generation moves through chapters.
- **Live Word Count**: Automatically increments as each chapter completes.
- **Estimated API Cost**: Calculates and displays an approximate cost for the generation based on cumulative word count (roughly converting words to tokens and applying current GPT pricing).
- **Worker Logs**: Scrollable, timestamped text log showing detailed updates from the generation worker.
- **Queue Controls**: 
  - **Pause / Resume buttons**: Allows the user to pause generation (updates worker status) and resume later.
  - **Stop button**: Aborts the generation process.
  - **Retry button**: Automatically appears if a chapter generation fails, allowing the user to easily restart the failed job.

---

### 4. Manuscript Editor ✅

**Trigger**: Click "Open Editor" on any project card (or the corresponding button) opens the **ChapterEditor**.

**Layout**:
- **Sidebar**:
  - Displays the project title.
  - Lists all chapters with their number and title. Active chapter is highlighted.
- **Main Area**:
  - **Header**: Shows chapter number, title, word count, and status.
  - **Controls**:
    - **View Original / Viewing Original**: Toggles the textarea to show the original AI-generated prose (read-only) if manual edits have been saved.
    - **Regenerate Chapter**: Queues a background job specifically for this single chapter, allowing a targeted rewrite using the exact context available up to that point.
    - **Save Edits**: Commits manual changes made in the textarea to the database.
  - **Textarea**: A large, distraction-free, styled text area for manual prose editing.
