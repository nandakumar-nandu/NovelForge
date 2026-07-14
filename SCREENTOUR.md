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

## Planned Interface Screens

### 1. Project Dashboard (Primary Hub)
- **Purpose**: Displays the novelist's library of manuscripts, overall word count progress, and active generation statuses.
- **Key Elements**:
  - Grid of project cards (Title, Genre, completion percentage, word counts, last updated timestamp).
  - "New Project" button launching the manuscript creation modal.
  - Sidebar widget displaying real-time status of BullMQ active tasks (drafting, editing, reflecting).
  - Database & Redis server health badges in the sidebar.

### 2. Story Bible Workspace
- **Purpose**: Manage world-building rules, historical timelines, character profiles, and locations.
- **Key Elements**:
  - Category tabs: Characters, Locations, Lore, Style Guides.
  - Detail panels for each entry with traits like Name, Role, Appearance, Backstory, and Relationship Logs.
  - Auto-generate asset buttons to let AI draft character sketches from raw premises.

### 3. Outlining & Chapter Planner
- **Purpose**: Structure the novel's flow, organize character arrivals, and define narrative beats before generation begins.
- **Key Elements**:
  - Horizontal timelines or vertical list of chapters.
  - Text fields for Chapter Title, Chapter Goal, and Detailed Scene Outlines.
  - "Assign Characters" dropdowns linking chapters directly to Story Bible characters for context gathering.

### 4. Interactive Manuscript Editor
- **Purpose**: The main writing and revision workspace.
- **Key Elements**:
  - **Left Pane**: Rich text editor for writing or tweaking the prose.
  - **Right Pane (Context Panel)**: Sliding drawers showing the current chapter's outline, relevant Story Bible entries, and a critique feedback log.
  - **Actions Bar**: Buttons to trigger "Generate Next Scene," "Critique Draft," or "Auto-Rewrite Selection."

### 5. Worker Queue & Agent Log Center
- **Purpose**: Complete transparency for background tasks, token consumption, and debugging logs.
- **Key Elements**:
  - Table of past and current queue jobs.
  - Visual timeline showing AI steps: Outline parsing -> Context Hydration -> Prose Drafting -> Editing Critique -> Completed.
  - Token counters and cost estimates per chapter.

### 6. Configuration Panel
- **Purpose**: Settings for keys, server endpoints, and model configurations.
- **Key Elements**:
  - OpenAI API Key form input.
  - LLM Model selection parameters (e.g. GPT-4o, GPT-3.5, temperature settings).
  - Port configurations and MongoDB uri custom paths.
