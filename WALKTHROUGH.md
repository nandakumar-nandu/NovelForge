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
