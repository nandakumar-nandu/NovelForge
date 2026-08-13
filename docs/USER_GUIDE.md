# NovelForge User Guide

Welcome to the NovelForge User Guide! This document explains how to navigate the interface and use every confirmed feature in the application to write your novel.

## 📌 1. Project Dashboard (Central Hub)

The Project Dashboard is your central command center. It provides an overview of your manuscripts, statistics, and access to all generation tools.

**Main Features:**
- **Service Health Widget**: Located in the left sidebar, this displays live status indicators for the API, Database, and Redis.
- **Stats Row**: Shows Active Manuscripts, Total Word Count, Chapters Generated, and Average Completion %.
- **Project Cards**: Each project card displays the title, genre, summary, word count progress bar, and chapter count.
- **Generation Queue Widget**: Located on the right, this shows live progress bars for any currently generating chapters.

## 🆕 2. Creating a Novel Project

Creating a project in NovelForge is a structured three-step process. Click the **"New Project"** button on the Dashboard to begin.

### Step 1: Concept
- **Novel Title**: Working title for the novel.
- **Genre**: Select from 10 genre options.
- **Target Audience**: Guides vocabulary and themes (e.g., YA vs Adult).
- **Prose Tone**: Select the emotional register (e.g., "Dark & Gritty").

### Step 2: Outline
- **Story Outline / Premise**: Paste 1-3 pages of your raw story outline or synopsis. 
- *Tip*: The richer your outline, the better the AI can extract characters, locations, and lore for your Story Bible.

### Step 3: Structure
- **Target Word Count**: Used to calculate approximate chapter lengths.
- **Chapter Count**: Sets the number of chapters in your novel.
- **Writing Style / POV**: Controls narrative perspective (e.g., First-Person, Third-Person Limited).

After submitting, your project will appear on the Dashboard in the "Planning" state.

## 📖 3. Story Bible Generation

The Story Bible is a structured knowledge document that captures the immutable rules, history, and world-building assets of your novel.

1. Click **"Story Bible"** on your project card.
2. Click **"Generate Bible with AI"**.

**The AI will extract:**
- **World Bible**: Rules, history, timeline, locations, factions, magic/tech rules, terminology, and naming conventions.
- **Character Profiles**: Name, age, appearance, personality, voice patterns, strengths, flaws, fears, goals, relationships, and secrets.

**Editing the Bible:**
- All Bible sections are fully editable.
- Expand a section, make changes in the text boxes, and click **"Save All Changes"**.
- *Secrets* are hidden by default; you can reveal them by clicking the eye icon.

## 🗺️ 4. Plot & Chapter Outlines

Once the Story Bible is ready, you must generate a plot outline before writing.

1. Click **"Plot & Outline"** on your project card.
2. Click **"Generate Plot & Chapter Outlines"**.

**The AI will generate:**
- **Master Plot Arc**: Opening hook, inciting incident, main conflict, turning points, midpoint, major reversal, lowest point, climax, and resolution.
- **Chapter Blueprints**: Detailed scene-by-scene blueprints for each chapter, including POV, location, narrative purpose, conflict, and closing hooks.

## ✍️ 5. Chapter Generation (Live Dashboard)

Once scaffolding is complete, you can begin writing the novel!

1. Click **"Write Novel"** on your project card.
2. The Generation Panel will open, showing a chapter completion grid.
3. Click **"Start Generation"**.

**What happens next?**
- The chapters will be placed in a background queue. You do not need to keep your browser open!
- **Progress Bar**: An animated bar shows real-time progress.
- **Continuity Tracking**: After each chapter, a "Continuity Observer" extracts new facts (e.g., injuries, secrets revealed) and updates the ledger to keep future chapters perfectly consistent.
- **Pause / Resume**: You can pause the generation at any time from the dashboard.

## 📝 6. Editing & Regenerating Chapters

You have full control over the final prose.

1. Click **"Open Editor"** on your project card to access the Manuscript Editor.
2. Use the left sidebar to navigate between generated chapters.
3. Use the rich text area to manually edit the prose.
4. **Version History**: Your original AI-generated text is preserved. You can toggle between your manual edits and the original text.

**Regenerating a Chapter:**
If a chapter goes completely off track, click **"Regenerate Chapter"**. The AI will rewrite the chapter using the exact Story Bible and Continuity Ledger state that existed just prior to this chapter, maintaining perfect narrative flow.

## 📄 7. Exporting Your Novel

Once your manuscript is complete:
1. Open the **Document Export** tool from the left sidebar or the project dashboard.
2. Download your formatted **DOCX** file, which includes a title page and cleanly formatted chapters.

## ⚙️ 8. Account Settings & Spend Limits

Because AI generation incurs API costs, NovelForge helps you manage them.
- Open **Configuration** in the left sidebar.
- Enter your **OpenAI API Key**.
- Set a **Max Spend Limit**. 
- The background worker tracks token usage. If the cost exceeds your limit, generation automatically pauses to protect your budget!
