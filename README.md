<div align="center">
  <img src="assets/Banner.png" alt="NovelForge Banner" width="100%"/>
</div>

<br />

NovelForge is an AI-powered workspace for creating full-length novels. Instead of relying on single-shot GPT prompts which lead to continuity drift and character inconsistencies, NovelForge uses a structured, queue-based multi-agent pipeline to generate context-continuous chapters that strictly adhere to a central "Story Bible."

## Screens

| SignIn | Dashboard | Story Bible |
|---|---|---|
| ![SignIn](assets/screenshots/SignIn.png) | ![Dashboard](assets/screenshots/Dashboard.png) | ![Story Bible](assets/screenshots/StoryBible.png) |

| ChapterGenerator | Plot and Outlines | Account Settings |
|---|---|---|
| ![ChapterGenerator](assets/screenshots/ChapterGenerator.png) | ![PlotOutlines](assets/screenshots/PlotOutlines.png) | ![AccountSettings](assets/screenshots/AccountSettings.png) |

---
## 🌐 Live Demo

Experience the live deployment of NovelForge:

🔗 **[https://www.novelforge.kpebble.com](https://www.novelforge.kpebble.com)**

> [!TIP]
> Click **"Explore Demo Sandbox"**


---

## Technical Stack

We selected a modern, highly performant stack to handle complex asynchronous AI generation workloads:

| Layer | Technologies & Badges |
|---|---|
| **Frontend** | [![React](https://img.shields.io/badge/React-v18.2.0-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://reactjs.org/) [![Vite](https://img.shields.io/badge/Vite-v5.2.8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/) [![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v3.4.3-38B2AC?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/) [![TypeScript](https://img.shields.io/badge/TypeScript-v5.2.2-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/) |
| **Backend** | [![Node.js](https://img.shields.io/badge/Node.js-v18+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/) [![Express](https://img.shields.io/badge/Express-v4.19.2-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/) [![TypeScript](https://img.shields.io/badge/TypeScript-v5.4.5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/) |
| **Database** | [![MongoDB](https://img.shields.io/badge/MongoDB-v8.3.1-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/) |
| **Queue & Cache** | [![Redis](https://img.shields.io/badge/Redis-v5.4.1-DC382D?style=for-the-badge&logo=redis&logoColor=white)](https://redis.io/) [![BullMQ](https://img.shields.io/badge/BullMQ-v5.8.3-FF3E00?style=for-the-badge&logo=bull&logoColor=white)](https://bullmq.io/) |
| **AI Engine** | [![OpenAI API](https://img.shields.io/badge/OpenAI_API-v4.104.0-412991?style=for-the-badge&logo=openai&logoColor=white)](https://openai.com/) |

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

## Per-Chapter Processing Loop

The detailed step-by-step loop for writing a single chapter ensures continuity and high-quality prose:

```mermaid
flowchart LR
    A[Generate Chapter] --> B[Review & Check Continuity]
    B --> C[Revise Prose]
    C --> D[Save Chapter]
    D --> E[Update Ledger]
```

---

## Pre-Generation Pipeline Flowchart

Before the background writing workers start drafting prose, NovelForge executes a sequential, multi-step pipeline to scaffold all narrative structures:

```mermaid
flowchart TD
    Start([User: Paste Concept & Summary]) --> Setup[1. Scaffold Project & Empty Chapters]
    Setup --> BibleGen[2. Story Bible Pipeline]
    
    subgraph BibleGenPipeline ["Story Bible Ingestion (Commit 3)"]
        WorldBible[World Lore Extraction<br/>8 structured JSON sections]
        CharNames[Lightweight Name Extraction]
        CharProfiles[Parallel Character Profiles<br/>14 psychological fields]
        
        WorldBible --> CharNames
        CharNames --> CharProfiles
    end
    
    BibleGen --> WorldBible
    CharProfiles --> PlotGen[3. Plot Structure Generation<br/>generatePlotStructure]
    PlotGen --> OutlinesGen["4. Chapter Outline Blueprints<br/>generateChapterOutlines<br/>(Paced word-count distribution)"]

    OutlinesGen --> QueueJob[5. Enqueue BullMQ Job<br/>POST /generate-novel → HTTP 202]

    subgraph WorkerProcess ["BullMQ Worker (Commit 5) — runs in Node.js, browser-independent"]
        direction TB
        W1["For each chapter sequentially:"]
        W2["Build context:<br/>Outline + Bible + Continuity Ledger<br/>+ Previous chapter summary"]
        W3["OpenAI: Generate chapter prose"]
        W4["Save prose to MongoDB IMMEDIATELY"]
        W5["ContinuityLedger: Extract new facts"]
        W6["Socket.io: Emit progress event"]

        W1 --> W2 --> W3 --> W4 --> W5 --> W6 --> W1
    end

    QueueJob --> W1
    W6 --> FE["Frontend: GenerationPanel<br/>receives live progress via Socket.io"]
    W4 --> Complete([Novel Complete<br/>All chapters persisted in MongoDB])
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


## Cost Management

NovelForge provides tools to estimate and control your OpenAI API costs:
- **Cost Estimation**: When creating a project, the dashboard calculates an estimated cost range based on your Target Word Count. It assumes approximately 1.5 tokens per word and accounts for multiple generation/review passes per chapter.
- **Spending Limits**: Users can set a "Max Spend Limit" in their Account Settings. 
- **Real-time Monitoring**: The background worker tracks token usage directly from the OpenAI API responses. Before generating each chapter, it checks if the cumulative cost of the project exceeds the user's spending limit. If the limit is reached, generation is paused automatically.


## Technical Q&A

This section directly answers the technical architecture and implementation questions for NovelForge:

**1. How do you preserve continuity over a 100,000-word novel so the AI doesn’t forget what happened in chapter 1?**
We use a **Continuity Ledger** system. After every chapter is generated, a background worker runs a secondary extraction pass using OpenAI to pull factual updates (character locations, injuries, emotional states, revealed secrets, timeline progression). These facts are appended to the ledger, which is then fed into the prompt for the next chapter.

**2. What happens if the user closes their browser halfway through generating chapter 5?**
Generation is entirely decoupled from the frontend. When you start generating a novel, the backend enqueues a job into **BullMQ**, which is persisted in **Redis**. The `novelWorker` processes this queue sequentially in the background. If the browser closes, the generation continues flawlessly. You can reconnect anytime, and Socket.io will re-sync the live progress.

**3. Where is the actual text of the book saved?**
Every chapter's content is stored in **MongoDB** as a `Chapter` document, nested or referenced within a `Project` document. It is saved incrementally the moment it is generated, meaning no data is lost between chapters.

**4. How do you handle errors like OpenAI timing out or rejecting a prompt?**
Our BullMQ worker employs **exponential backoff retries**. If the OpenAI API times out, returns a 5xx error, or fails a generation, the worker automatically re-queues the job with an increasing delay, logging the error but preventing the generation pipeline from permanently crashing.

**5. How does the user input their API key, and how is it kept secure?**
Users provide their OpenAI API key in the frontend **Account Settings Modal**. The key is transmitted over HTTPS via a JWT-authenticated API and stored securely in the MongoDB `User` document. The frontend never stores the key locally, and the backend injects it dynamically into the OpenAI client per user request.

**6. What if the AI generates a chapter that contradicts the story bible?**
NovelForge includes an **Auto-Review Pass**. After a chapter is drafted, it is passed to a critic prompt alongside the Story Bible and Continuity Ledger. The critic checks for POV errors, contradictions, and timeline issues. If flaws are found, a revision prompt automatically rewrites the chapter to correct them.

**7. How do you estimate costs before generating the novel?**
The frontend calculates an estimated token count based on the user's **Target Word Count**. Since we use approximately 1.5 tokens per word and run multiple passes (generation + review + extraction) per chapter, we project an estimated financial cost using the `gpt-4o-mini` pricing tiers.

**8. Can a user pause generation if they want to read what’s written so far?**
Yes. The **Real-Time Dashboard** exposes Pause/Resume controls hooked into BullMQ's `pause()` and `resume()` queue features. 

**9. Can they regenerate a single chapter without restarting the whole book?**
Yes. The Chapter Editor allows manual regeneration of any individual chapter. The backend re-runs the prompt using the *exact same* snapshot of the Story Bible and Continuity Ledger that existed at that point in the timeline, ensuring the regenerated chapter remains seamlessly integrated.

**10. How do users export the finished product?**
Users can export their novel to **DOCX or TXT** via the `GET /api/projects/:id/export` endpoint, which uses the `docx` npm library to compile a cleanly formatted manuscript with title pages, table of contents, and page breaks.

**11. How do you prevent users from racking up a $500 API bill by mistake?**
NovelForge employs **Max Spend Limits**. Users configure a limit in their settings. After every chapter, the worker checks the total token usage against the configured limit. If the cost exceeds the threshold, the generation automatically pauses.

**12. What technologies are you using to make this fast and responsive?**
- **Frontend**: React + Vite + Tailwind CSS for a premium, fast UI.
- **Real-Time**: Socket.io pushes events from backend workers to the UI instantly.
- **Backend**: Express + Node.js.
- **Queue**: BullMQ + Redis for resilient background processing.
- **Database**: MongoDB for document storage.
