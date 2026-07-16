# NovelForge ✍️

NovelForge is an AI-powered workspace for creating full-length novels. Instead of relying on single-shot GPT prompts which lead to continuity drift and character inconsistencies, NovelForge uses a structured, queue-based multi-agent pipeline to generate context-continuous chapters that strictly adhere to a central "Story Bible."

---

## Technical Stack Decisions

We selected a robust, scalable stack suited for asynchronous generative AI workloads. Below is our rationale:

### 1. React + TypeScript + Vite (Frontend)
- **Why**: React's component-driven architecture is ideal for constructing dense, interactive dashboard workspaces (editor view, story bible panels, queue monitoring). Vite offers lightning-fast HMR and bundle speeds compared to classic create-react-app setups. TypeScript adds robust interfaces matching our backend payloads.

### 2. Node.js + Express + TypeScript (Backend)
- **Why**: Express provides a light, non-opinionated API framework. Keeping both frontend and backend in TypeScript allows us to share core schemas (e.g. `Project`, `Chapter`, `StoryBible`) in a `/shared` package, minimizing serialization bugs. Node's non-blocking I/O easily orchestrates database operations, API requests, and job submissions.

### 3. MongoDB (Database)
- **Why**: Novels are hierarchical but polymorphic documents: chapters contain arbitrary scenes, and the "Story Bible" dynamically grows (containing custom lists of characters, locations, lore entries, and timeline schemas). MongoDB's flexible BSON document model stores nested structures like the `StoryBible` and character indexes far more naturally than rigid SQL joins.

### 4. Redis + BullMQ (Job Queue)
- **Why**: Generating a single chapter (~2,000-4,000 words) using LLMs can take 30 to 120 seconds because of multi-pass refinement, character checks, and critique steps. HTTP requests would time out. BullMQ provides a robust Redis-backed queue to manage these jobs asynchronously with full tracking, retries, and active progress reporting.

### 5. OpenAI API (AI Intelligence)
- **Why**: OpenAI models (such as GPT-4o) exhibit industry-leading instruction-following capabilities, which are essential for aligning prose style to custom style guides and analyzing chapter outline structures without dropping minor narrative instructions.

---

## System Architecture

```mermaid
graph TD
    %% Frontend Layer
    subgraph Frontend ["Client Workspace (Vite + React + TS)"]
        UI["Dashboard & Manuscript Editor"]
        State["State Manager (Polling / API Proxy)"]
    end

    %% API Backend Layer
    subgraph Backend ["API Gateway (Express + TS)"]
        API["REST Controllers (/health, /projects, etc.)"]
        QueueClient["BullMQ Queue Producer"]
    end

    %% State and Cache Layer
    subgraph Storage ["Storage Layer"]
        DB[(MongoDB - Persistent Assets)]
        Cache[(Redis - Job Queue & Cache)]
    end

    %% Asynchronous Processing Layer
    subgraph Queue ["Async Engine (BullMQ Workers)"]
        Worker["Queue Worker"]
        AIClient["OpenAI API Client"]
    end

    %% Connections
    UI <--> State
    State <--> |HTTP Requests / Proxy| API
    API <--> |Mongoose ODM| DB
    API <--> |Queue Produce| Cache
    Cache <--> |Queue Consume| Worker
    Worker <--> |Fetch / Update Context| DB
    Worker <--> |LLM Multi-pass Prompting| AIClient
```

---

## Novel Generation Pipeline

The NovelForge engine uses an iterative loop to ensure character traits, plot points, and stylistic choices remain continuous from chapter 1 to chapter 50:

```mermaid
flowchart TD
    Start([1. Concept Outline]) --> StoryBible[2. Extract Story Bible<br/>Characters, Locations, Lore]
    StoryBible --> Outline[3. Chapter Outlining<br/>Scene-by-scene blueprints]
    
    subgraph IterativeLoop ["Iterative Chapter Drafting Loop"]
        GetOutline[4. Load Chapter Outline] --> LoadBible[5. Load Story Bible Context]
        LoadBible --> LLMGenerate[6. Generate Draft Chapters<br/>via OpenAI API]
        LLMGenerate --> Reflection[7. Critique & Rewrite<br/>Style, pace, character integrity check]
        Reflection --> DBWrite[8. Save Completed Chapter Draft]
        DBWrite --> UpdateBible[9. Update Continuity Log<br/>Track newly introduced items/status changes]
    end
    
    Outline --> GetOutline
    UpdateBible --> |Is there a next chapter?| GetOutline
    UpdateBible --> |All Chapters Done| End([10. Final Compile & DOCX Download])
```

---

## Job Queue Flow (BullMQ)

Generative steps run as background tasks to prevent HTTP timeouts. The workflow progresses as follows:

```mermaid
sequenceDiagram
    autonumber
    actor User as Novelist
    participant FE as Frontend Dashboard
    participant BE as Express Backend
    participant Redis as Redis Cache
    participant Worker as BullMQ Worker
    participant DB as MongoDB
    
    User->>FE: Click "Generate Chapter"
    FE->>BE: POST /api/projects/:id/chapters/:chId/generate
    BE->>DB: Set status = "generating"
    BE->>Redis: Add Job to "chapter-generation" Queue
    BE-->>FE: Return Job ID (202 Accepted)
    Note over FE,BE: Frontend starts polling /api/health or job status
    
    Worker->>Redis: Pick up next job (State = Active)
    Worker->>DB: Retrieve Story Bible + Chapter Outline
    Worker->>Worker: Execute LLM generation & review steps (OpenAI)
    Worker->>DB: Save generated manuscript text & change status = "completed"
    Worker->>Redis: Mark job completed
    
    FE->>BE: GET /api/projects/:id (Polling)
    BE->>DB: Fetch latest project state
    DB-->>BE: Return updated chapter content
    BE-->>FE: Return chapter completed! UI updates
```

---

## Development Setup

To run NovelForge locally:

1. **Prerequisites**: Ensure you have Node.js (v18+), MongoDB, and Redis installed and running locally.
2. **Installation**:
   ```bash
   npm run install:all
   ```
3. **Configure Environment**:
   Duplicate `backend/.env.example` as `backend/.env` and update the connection values:
   ```bash
   cp backend/.env.example backend/.env
   ```
4. **Run Services**:
   ```bash
   # Run both frontend and backend concurrently
   npm run dev:all
   
   # Or run them separately
   npm run dev:backend
   npm run dev:frontend
   ```

---

## Project Schema — Entity Relationship Diagram

The `Project` document is the central data unit in NovelForge. All generation, continuity tracking, and job management data hangs off this single top-level entity:

```mermaid
erDiagram
    PROJECT {
        string id PK
        string title
        string genre
        string targetAudience
        string tone
        string summary
        number targetWordCount
        number chapterCount
        string stylePreferences
        string status
        string createdAt
        string updatedAt
    }

    STORY_BIBLE {
        string styleGuide
    }

    CHARACTER_BIBLE {
        string id PK
        string name
        string role
        string description
        string appearance
        string backstory
        string personality
        string keyRelationships
        string arcOverview
        string continuityNotes
    }

    LOCATION_BIBLE {
        string id PK
        string name
        string description
        string loreContext
    }

    LORE_BIBLE {
        string id PK
        string title
        string content
    }

    CHAPTER {
        string id PK
        string projectId FK
        number number
        string title
        string content
        string status
        number wordCount
        string createdAt
        string updatedAt
    }

    CHAPTER_OUTLINE {
        number chapterNumber
        string title
        string synopsis
        string povCharacter
        string status
    }

    CONTINUITY_LEDGER {
        string[] entries
    }

    CONTINUITY_ENTRY {
        string id PK
        number chapterNumber
        string factDetails
        string status
        string createdAt
    }

    GENERATION_JOB {
        string id PK
        string chapterId FK
        string status
        number progress
        string error
        string result
        string createdAt
        string updatedAt
    }

    PROJECT ||--|| STORY_BIBLE : "has one"
    STORY_BIBLE ||--o{ CHARACTER_BIBLE : "contains"
    STORY_BIBLE ||--o{ LOCATION_BIBLE : "contains"
    STORY_BIBLE ||--o{ LORE_BIBLE : "contains"
    PROJECT ||--o{ CHAPTER : "has many"
    CHAPTER ||--|| CHAPTER_OUTLINE : "guided by"
    PROJECT ||--|| CONTINUITY_LEDGER : "tracks via"
    CONTINUITY_LEDGER ||--o{ CONTINUITY_ENTRY : "logs"
    PROJECT ||--o{ GENERATION_JOB : "dispatches"
    GENERATION_JOB }o--|| CHAPTER : "writes"
```

---

## Story Bible Generation — Sequence Diagram

When a user triggers **"Generate Bible"**, the following multi-phase pipeline executes:

```mermaid
sequenceDiagram
    actor User
    participant FE as Frontend<br/>(BibleEditor)
    participant API as Express API<br/>(/projects/:id/generate-bible)
    participant BS as bibleService.ts
    participant OAI as OpenAI API<br/>(gpt-4o-mini)
    participant DB as MongoDB

    User->>FE: Click "Generate Bible with AI"
    FE->>API: POST /api/projects/:id/generate-bible
    API->>DB: Load Project by ID
    DB-->>API: Project { title, genre, tone, summary }

    note over API,BS: Phase 1 — World Bible Extraction
    API->>BS: generateStoryBible(project)
    BS->>OAI: System prompt (expert world-builder persona)<br/>User prompt (8 structured sections)
    note over OAI: response_format: json_object<br/>temperature: 0.3
    OAI-->>BS: { worldRules, history, timeline,<br/>locations[], factions[], magicTechRules,<br/>terminology{}, namingConventions }
    BS-->>API: StoryBibleOutput

    note over API,BS: Phase 2a — Character Name Extraction
    API->>BS: extractCharacterNames(outline)
    BS->>OAI: Lightweight prompt → { characters: string[] }
    OAI-->>BS: ["Character A", "Character B", ...]
    BS-->>API: string[]

    note over API,BS: Phase 2b — Character Bible (Parallel)
    API->>BS: generateCharacterBible(project, storyBible, names)
    par For each character (Promise.all)
        BS->>OAI: Focused 14-field character prompt<br/>(cross-referenced with StoryBible context)
        note over OAI: temperature: 0.4
        OAI-->>BS: CharacterBibleEntry { name, age,<br/>physicalDescription, voicePatterns,<br/>secrets, characterArc, ... }
    end
    BS-->>API: CharacterBibleEntry[]

    note over API,DB: Persistence
    API->>DB: project.storyBible = { characters, locations, lore, styleGuide }
    API->>DB: project.save()
    DB-->>API: Updated Project

    API-->>FE: { success, message, project }
    FE->>FE: setBible(project.storyBible)
    FE-->>User: Render collapsible Bible sections
```
