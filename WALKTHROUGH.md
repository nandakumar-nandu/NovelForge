# Walkthrough: NovelForge Core Concepts & Workflows

## The Problem: AI Novel Generation Challenges

While LLMs are highly proficient at short-form writing (blog posts, emails, short summaries), writing a cohesive, 80,000-word novel presents three critical challenges:

1. **Context Window & Continuity Drift**: You cannot fit an entire book into a single model prompt. As you write chapter 10, the AI has no memory of the minor character introduced in chapter 2, leading to forgotten subplots and character contradictions.
2. **Character & Lore Inconsistencies**: The AI frequently forgets physical traits (e.g., changing eye color from blue to green), spatial details, or established world rules (e.g., magic systems, historical timelines).
3. **Flat, Robotic Prose**: Standard single-pass generations often yield predictable, clichéd sentences and lack pacing, thematic depth, or narrative tension.

---

## How NovelForge Solves These Challenges

NovelForge divides the creative process into a collaborative, structured framework powered by a sequence of specialized AI agent workers:

- **Centralized Story Bible**: All key characters, locations, and world-building facts are kept in a structured database. 
- **Contextual Hydration**: When writing a specific chapter outline, NovelForge analyzes the outline text, determines which characters and lore entries are mentioned, and injects only those relevant snippets into the generation prompt.
- **Asynchronous Chapter Writing**: Long-running writing tasks run inside background workers (via BullMQ). Workers perform multi-pass generations: drafting scenes, reviewing prose against style guides, and refining sentences.
- **Continuity Updates**: Once a chapter is completed, a "continuity observer agent" analyzes the text for changes (e.g., a character dies, an alliance forms) and suggests updates to the Story Bible automatically.

---

## User Journey Flow

```mermaid
journey
    title Novelist Journey in NovelForge
    section Idea & Planning
      Create New Manuscript: 5: User
      Define Genre & Premise: 4: User, AI
      Generate Story Bible Assets: 4: AI
    section Plot Structure
      Create Outline Blueprint: 4: User, AI
      Sequence Chapter Synopses: 4: User
    section Writing Loop
      Queue Chapter 1 Generation: 5: User, AI (BullMQ)
      Monitor Queue Status: 4: User
      Review & Edit Draft Prose: 3: User
      Continuity Auto-Updates: 4: AI
    section Compilation
      Compile Full Manuscript: 5: AI
      Download DOCX / EPUB: 5: User
```

---

## Planned Feature Roadmap (🚧)

- [ ] **Interactive Story Bible**: Add interface panels to manually edit, add, or search for character sheets, location maps, and historical lore.
- [ ] **Custom Style Presets**: Allow uploading or pasting text samples from your favorite authors to extract writing style guidelines (sentence complexity, pacing, vocabulary).
- [ ] **Chapter Outline Builder**: Visual drag-and-drop tool to arrange scene cards and outline plot points.
- [ ] **Agent Editor Panel**: Real-time critique sidebar where users can chat with an editing assistant to rewrite specific paragraphs on the fly.
- [ ] **Word Count Analytics**: Time-tracking dashboard displaying words written per day and projecting completion milestones.
- [ ] **Multiformat Compilation**: Export complete books to formatted `.docx`, `.epub`, or plain text files.

---

## Creating a Novel Project

### Step-by-Step Guide

Creating a project in NovelForge is a structured three-step process designed to collect enough context for the AI pipeline to generate high-quality, continuous prose without guesswork.

#### Step 1 — Concept

This step captures the creative identity of your manuscript:

| Field | Purpose |
|---|---|
| **Title** | Working title for the novel. Used in job labels and dashboard cards. |
| **Genre** | Establishes stylistic expectations (e.g., "Dark Fantasy" implies grim atmosphere, invented languages). |
| **Target Audience** | Guides vocabulary complexity, content sensitivity, and thematic depth (YA vs Adult). |
| **Tone** | Tells the LLM the emotional register to write in — dark & gritty, hopeful, humorous, etc. |

> [!TIP]
> Use a precise tone (e.g., "Dark & Gritty" rather than just "serious") — this directly influences the vocabulary weighting and pacing of each chapter draft.

#### Step 2 — Paste Your Outline

This is the most important step. Paste 1–3 pages of your raw story outline, synopsis, or premise. This text is the raw material for Story Bible synthesis:

- **Characters** are extracted and profiled automatically.
- **Locations** are identified and described.
- **Plot milestones** are mapped across chapter blueprints.
- **Themes and motifs** are tagged for thematic consistency.

> [!IMPORTANT]
> A richer outline produces a richer Story Bible. At minimum, describe your protagonist, central conflict, major turning points, and the ending. Vague premises result in generic chapter outlines.

#### Step 3 — Structure Constraints

Define the technical boundaries the writing pipeline must respect:

| Field | Purpose |
|---|---|
| **Target Word Count** | Determines chapter length calculations. A 90,000-word target across 18 chapters = ~5,000 words/chapter. |
| **Chapter Count** | Sets the number of chapter slots scaffolded in the database, each with a blank outline ready for the AI planner. |
| **Writing Style / POV** | Controls narrative perspective. "Third-person limited" vs "Multiple POVs" significantly affects how the story is chunked. |

After submitting, NovelForge:
1. Creates a `Project` document in MongoDB with all blank chapter slots pre-populated.
2. Initializes an empty `ContinuityLedger` ready to log facts as chapters are written.
3. Initializes an empty `StoryBible` ready for character/lore asset creation.
4. Returns the project to the dashboard where it appears as a **Planning** status card.

---

## Story Bible Generation

### What is a Story Bible?

A Story Bible is a structured knowledge document that captures the immutable rules, history, and world-building assets of your novel. Unlike a synopsis (which summarises *what happens*), a Story Bible defines *what is true* in the world — rules the AI cannot violate, locations it must describe consistently, and factions whose goals must remain coherent across all 80,000+ words.

### How Generation Works

Click the **"Story Bible"** button on any project card to open the Bible Editor slide-over. Click **"Generate Bible with AI"** to trigger the three-phase pipeline:

#### Phase 1 — World Bible Extraction

A carefully engineered system + user prompt is sent to OpenAI with `response_format: json_object`. The prompt extracts eight structured sections:

| Section | What it locks down | Why it matters |
|---|---|---|
| `worldRules` | Physics, metaphysics, societal laws | Prevents the AI inventing contradictory rules mid-novel |
| `history` | Pre-novel world backstory | Grounds character motivations in cause-and-effect history |
| `timeline` | Story milestones with act positions | Gives the chapter planner a map of narrative progression |
| `locations` | Name, layout, atmosphere per setting | Prevents location descriptions changing between chapters |
| `factions` | Goals, members, power balance | Drives conflict logic in political and group scenes |
| `magicTechRules` | Complete system ruleset | The most commonly hallucinated section — must be precise |
| `terminology` | World-specific nouns and spellings | Enforces consistent capitalisation and invented words |
| `namingConventions` | Character/place name rules | Prevents naming anachronisms and clashes |

> [!TIP]
> The prompt uses `temperature: 0.3` — low temperature means high factual consistency and minimal hallucination. This is intentional: you want rules, not creativity, at this stage.

#### Phase 2 — Character Name Extraction

A lightweight separate call extracts all named characters from the outline. Running this as a separate call (rather than part of the world-bible prompt) keeps the context window focused and is faster/cheaper.

#### Phase 3 — Character Bible (Parallel)

Each named character gets a **dedicated API call** with its own 14-field extraction prompt. Running them in parallel via `Promise.all` keeps generation time manageable even for casts of 8–12 characters.

> [!IMPORTANT]
> Each character gets its own focused call rather than batching all characters together. This produces noticeably richer profiles because the model has full context-window focus on one character at a time.

### Editing the Story Bible

All Bible sections are fully editable in the slide-over panel. Each section is a collapsible card with inline `<textarea>` inputs — no raw JSON required. After editing, click **"Save All Changes"** to persist to MongoDB via `PATCH /api/projects/:id/bible`.

---

## Character Bible

### 14-Field Character Profiles

Each character profile extracted by `generateCharacterBible()` contains these fields, each serving a specific role in the generation pipeline:

| Field | Generation Role |
|---|---|
| `name` | Canonical spelling injected into every scene mentioning this character |
| `age` | Sets vocabulary, cultural references, and physical capability assumptions |
| `physicalDescription` | Injected into scene prompts to prevent the AI changing appearance |
| `personality` | Drives consistent decision-making and reaction patterns |
| `voicePatterns` | **Single most impactful field for dialogue authenticity** — speech quirks, sentence patterns, vocabulary level |
| `strengths` | Creates believable competence in relevant scenes |
| `flaws` | Generates authentic failure moments and interpersonal friction |
| `fears` | Drives avoidance behaviour; can be exploited by antagonists |
| `goals` | Feeds the chapter planner's scene-goal assignment |
| `motivations` | The emotional/ideological engine behind all actions |
| `secrets` | Stored but **never sent to public chapter prompts** — used only to infer how a character behaves when secrets are at risk |
| `relationships` | JSON map of character → dynamic; maintains social consistency |
| `backstory` | Injected into chapters where a character's history is relevant |
| `characterArc` | Referenced by the chapter planner to track emotional state at each story milestone |

### The `secrets` field

The `secrets` field has a reveal/hide toggle (👁 icon) in the editor. It is stored in the database but intentionally excluded from chapter-generation prompts. Instead, it informs *how* the character behaves (nervous, evasive, deflecting) without the AI explicitly writing "Character X is hiding Y."

> [!NOTE]
> After generation, review the `voicePatterns` field for each character carefully. This field has the highest impact on dialogue quality and is worth refining manually before beginning chapter generation.

---

## Plot Structure & Chapter Outlines

### The Scaffolding Pipeline

Once the Story Bible has been synthesized, you can proceed to the second step of pre-generation by clicking **"Plot & Outline"** on the project card. Clicking **"Generate Plot & Chapter Outlines"** triggers a two-phase structuring pipeline:

#### Phase 1 — Master Plot Arc Synthesis
Using OpenAI, NovelForge crafts a cohesive overarching plot using traditional structural beats:
- **Opening Hook**: Establishing starting status quo and protagonist state.
- **Inciting Incident**: The catalyst that launches the plot engine.
- **Main Conflict**: The core struggle that drives tension throughout.
- **Turning Points**: 3–5 structural pivot milestones.
- **Midpoint**: The shift from reaction to action.
- **Major Reversal**: The antagonist wins a key victory.
- **Lowest Point**: The "all is lost" defeat preceding the climax.
- **Climax**: The final confrontation that resolves the main conflict.
- **Resolution**: Winding down and locking in the new status quo.

#### Phase 2 — Chapter-by-Chapter Outlines (Blueprints)
Using the generated plot arc and your world context, the model creates exactly $N$ (configured chapter count) detailed blueprints:
- **Title & Order**: A custom thematic title for each chapter.
- **POV & Location**: Selects setting and point-of-view from your Story Bible.
- **Narrative Purpose**: Explains the core purpose of this chapter.
- **Scene Action Beats**: An array of specific scene goals and beats.
- **Conflict**: The local tension/forces of opposition inside this chapter.
- **Character Development**: Relational/emotional progress.
- **Information Revealed**: Clues or lore exposition presented to readers.
- **Closing Hook**: Page-turning endings.
- **Continuity Facts Needed**: Specific logical requirements that must be checked prior to writing (e.g. "Jack must still have the dagger").

---

### Programmatic Pacing & Word Count Distribution

Rather than allocating an equal target word count to all chapters, NovelForge distributes the target word count programmatically to match professional story pacing density:
- **Hook & Resolution (baseline * 0.80 - 0.85)**: Fast-paced openings and resolutions are written with fewer words to keep the scene punchy.
- **Complications & Rising Action (baseline * 1.0 - 1.10)**: Expands descriptions, subplots, and character dynamics.
- **Midpoint & Climax (baseline * 1.15 - 1.25)**: Major action sequences, viewpoints, and high-intensity structural turning points are allocated significantly higher word counts to provide space for epic, high-stakes scene staging.

---

## Novel Generation (Commit 5)

### Architecture: Browser-Independent Background Worker

Once all scaffolding is complete (Story Bible → Plot → Chapter Outlines), clicking **"Write Novel"** on a project card issues a `POST /api/projects/:id/generate-novel` request. The server immediately returns **HTTP 202 Accepted** and enqueues a job in Redis via **BullMQ**. The chapter writing logic runs entirely inside a persistent Node.js worker process — **completely decoupled from the browser connection**.

> [!IMPORTANT]
> Closing the browser, navigating away, or losing network does **not** cancel the generation job. The Node.js worker continues writing until all chapters are complete. On restart, BullMQ recovers pending jobs from Redis automatically.

---

### Worker Execution Loop (Per Chapter)

The worker processes each chapter strictly sequentially — not in parallel — to guarantee that later chapters can reference the outcomes of earlier ones:

#### Step 1 — Context Assembly
The worker builds a focused context payload before sending anything to OpenAI:
- **Chapter outline blueprint**: title, purpose, scene beats, POV, conflict, closing hook.
- **Filtered Story Bible**: only the characters and locations mentioned in the chapter outline are hydrated — preventing unnecessary context window usage.
- **Previous chapter summary**: the `synopsis` and the last ~800 characters of the previously generated prose, bridging narrative flow between chapters.
- **Continuity Ledger facts**: all currently `active` facts extracted from prior chapters — ensuring the model never contradicts established plot events.

#### Step 2 — Prose Generation
OpenAI is called with a structured two-message prompt (system + user) at `temperature: 0.7`. The model returns raw prose of approximately `targetWordCount` words for that chapter. A 3-minute timeout guards against API stalls.

#### Step 3 — Immediate MongoDB Save
The generated prose is saved to the chapter document **immediately** after generation, before the next chapter begins. This prevents data loss — if the server crashes mid-run, all chapters up to that point are preserved.

#### Step 4 — Continuity Extraction
A second, zero-temperature OpenAI call reads the last ~1500 characters of the freshly generated prose and extracts any new permanent narrative facts (deaths, injuries, item transfers, reveals) as structured JSON. These are appended to the `ContinuityLedger.entries` array with `status: 'active'`, making them automatically available in Step 1 of the next chapter.

#### Step 5 — Socket.io Progress Broadcast
`job.updateProgress(percent)` is called at the start of each chapter, triggering a BullMQ `QueueEvents` progress event that the Express server rebroadcasts to all connected Socket.io clients with `io.emit('job-progress', { jobId, progress })`. The frontend **GenerationPanel** listens in real-time.

---

### Frontend: GenerationPanel

Accessible via **"Write Novel"** on each project card. The slide-over panel provides:
- **Architecture explainer widget** documenting the BullMQ background design.
- **Start/Continue Generation button** (`id="btn-write-novel-{id}"`) — locked if no plot structure exists.
- **Live job progress bar** with animated gradient updated on each `job-progress` Socket.io event.
- **Chapter completion grid** — a visual matrix of coloured squares (grey = pending, violet-pulse = generating, emerald = done).
- **Worker log viewer** — scrollable timestamped log of events including queuing confirmation, progress updates, and final completion.
- **Job status badge** — Queued → Generating → Completed/Failed states.

Jobs pushed to the queue also appear in the **Generation Queue** widget in the right sidebar of the dashboard.

---

## Continuity System

### Continuity Ledger & Auto Chapter Review Pass
To prevent the novel from drifting off-course or hallucinating details, NovelForge employs a dedicated Continuity System running immediately after a chapter draft is generated.

1. **Auto Chapter Review Pass**: 
   The generated draft is sent to a rigorous "Critic Agent." This agent is provided with the current Story Bible, the active Continuity Ledger, and the generated prose. It strictly checks for:
   - Contradictions with established world rules.
   - POV (head-hopping) and timeline errors.
   - Character inconsistencies (e.g., behaving contrary to their profile).
   - Repetitive prose or weak transitions.
   If issues are identified, the Critic seamlessly revises the problematic sections and returns a corrected chapter draft.

2. **Continuity Ledger Update**: 
   After the chapter is reviewed and finalized, a "Continuity Observer" extracts new permanent narrative facts. It looks specifically for changes in:
   - Character locations
   - Emotional states
   - Injuries
   - Secrets revealed
   - Promises made
   - Active subplots
   - Timeline progression
   These newly extracted facts are added to the Continuity Ledger, ensuring that all future chapters generated will inherit this updated state and remain perfectly consistent.

---

## Live Dashboard

While the worker generates your novel in the background, you can monitor its progress in real-time through the **Socket.io Project Dashboard** (accessible via the generation panel).

- **Generation Stage Indicator**: See exactly what the worker is doing (e.g., Drafting, Reviewing, Updating Ledger).
- **Progress Bar**: Shows the number of chapters completed versus the total chapter count.
- **Live Word Count**: Automatically updates as chapters are successfully generated.
- **Estimated API Cost**: Calculates an estimate of the generation cost based on token usage and the current model's price per token (e.g., GPT-4o-mini).
- **Pause / Resume / Stop Controls**: Have complete control over the worker queue directly from the dashboard.
- **Error Display & Retry**: If a generation step fails (due to API timeouts or parsing errors), the dashboard provides detailed error logs and a one-click Retry button.

---

## Exporting Your Novel

Once all chapters have been successfully generated and reviewed, you can download your completed manuscript directly from the project dashboard.

- **DOCX Export**: The primary export format. NovelForge generates a fully formatted `.docx` file complete with:
  - A Title Page
  - A Copyright placeholder
  - Chapter headings with automatic page breaks
  - Clean paragraph formatting ready for publishing or manual editing.
- **TXT Export**: If you prefer raw text, a plain text version can also be downloaded.

---

## Editing Chapters

You don't have to rely entirely on the AI; NovelForge provides a built-in **Manuscript Editor**.
Click **"Open Editor"** on any project to access it.

- **Chapter Navigation**: A sidebar lets you read all chapters in sequence.
- **Rich Text Editing**: Manually edit the prose in a clean, distraction-free text area.
- **Version History**: The moment you save a manual edit, NovelForge preserves the *original AI-generated version*. You can toggle between your edited version and the original version using the "View Original" button.

---

## Chapter Regeneration

If a chapter goes completely off the rails, you can regenerate it *without restarting the whole novel*.

In the Manuscript Editor, select the problematic chapter and click **"Regenerate Chapter"**.

**How this maintains consistency**:
- The worker is queued for *only* that specific chapter.
- It is provided with the **exact same Story Bible** and the **Continuity Ledger state** as it existed just prior to this chapter. 
- Because it relies on the immutable Continuity Ledger from previous chapters rather than generating the whole book from scratch, the new chapter slots perfectly into the surrounding narrative without breaking the established world state or timeline.
