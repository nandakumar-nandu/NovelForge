import { Worker } from 'bullmq';
import OpenAI from 'openai';
import { ProjectModel } from '../models/Project';
import { User } from '../models/User';
import { reviewChapter, getLastReviewTokenCount } from '../services/reviewService';
import { updateLedger, getLastLedgerTokenCount } from '../services/continuityService';

const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

// ─── ARCHITECTURE DECISION COMMENT ──────────────────────────────────────────
// BullMQ runs in a persistent Node.js worker process completely decoupled from
// the Express HTTP request/response lifecycle. When the user clicks "Generate",
// the REST endpoint validates the input, queues a job in Redis, and immediately
// returns a 202 status code. The browser can close, the user can log out, or the
// network can disconnect, but the Node.js worker continues executing sequentially
// because its state and jobs are managed persistently inside Redis.
// ─────────────────────────────────────────────────────────────────────────────

// ─── GENERATION PIPELINE OVERVIEW ───────────────────────────────────────────
// For each chapter, the worker runs four sequential steps:
//   Step 1 — Context Building    : assemble outline + bible + previous chapter + ledger
//   Step 2 — Prose Generation    : call OpenAI, produce draft chapter
//   Step 2b — Quality Review     : (if enableReviewPass=true) critic pass corrects errors
//   Step 3 — Immediate Save      : persist finalised prose to MongoDB before next chapter
//   Step 4 — Continuity Ledger   : extract new facts via continuityService and update ledger
// ─────────────────────────────────────────────────────────────────────────────

// Use a plain object connection config to avoid ioredis version mismatches
// between the top-level ioredis package and BullMQ's bundled ioredis.
const connection = { host: 'localhost', port: 6379 };

// Cost per 1M tokens (rough blended gpt-4o-mini rate used for spend tracking)
const COST_PER_M_TOKENS = 10.00;

export const novelWorker = new Worker(
  'novel-generation',
  async (job) => {
    const { projectId, chapterId, enableReviewPass = true } = job.data;
    console.log(
      `[NovelWorker] Starting generation for project: ${projectId}` +
      (chapterId ? ` (Regenerating chapter: ${chapterId})` : '') +
      ` | Review pass: ${enableReviewPass ? 'ON' : 'OFF'}`
    );

    // Fetch project from MongoDB
    const project = await ProjectModel.findOne({ id: projectId });
    if (!project) throw new Error(`Project ${projectId} not found`);

    // Fetch user and validate their API key and spend limit
    const user: any = await User.findById(project.userId);
    if (!user) throw new Error('User not found');
    if (!user.openaiKey) {
      throw new Error('OpenAI API key missing. Please add it in Account Settings.');
    }
    if (user.currentSpend >= user.maxSpendLimit) {
      project.status = 'planning';
      await project.save();
      throw new Error(
        `Maximum spend limit ($${user.maxSpendLimit.toFixed(2)}) reached. Generation paused.`
      );
    }

    // Initialise OpenAI client with the user's own API key.
    // We create one client per job (not per chapter) to share the HTTP agent.
    const client = new OpenAI({ apiKey: user.openaiKey, timeout: 180_000 });

    project.status = 'writing';
    await project.save();

    const totalChapters = project.chapters.length;

    for (let i = 0; i < totalChapters; i++) {
      const chapter = project.chapters[i];

      // ── REGENERATION MODE ──────────────────────────────────────────────────
      // If chapterId is provided, skip all chapters except the targeted one.
      // Regeneration maintains consistency because we still pass the same Story
      // Bible and the Continuity Ledger up to this chapter's original point,
      // so the new prose slots seamlessly into the surrounding narrative.
      if (chapterId && chapter.id !== chapterId) continue;

      // Skip chapters already completed in a full-novel run
      if (!chapterId && chapter.status === 'completed') {
        console.log(`[NovelWorker] Chapter ${chapter.number} already done — skipping.`);
        continue;
      }

      // Update BullMQ progress (triggers Socket.io broadcast to the dashboard)
      const progressPercent = Math.round((i / totalChapters) * 100);
      await job.updateProgress(progressPercent);
      console.log(
        `[NovelWorker] Project ${projectId}: Chapter ${chapter.number}/${totalChapters} (${progressPercent}%)`
      );

      chapter.status = 'generating';
      await project.save();

      // ── STEP 1: CONTEXT BUILDING ─────────────────────────────────────────
      // We inject only the assets relevant to THIS chapter (not the entire bible)
      // to avoid filling the context window with irrelevant world-building details.
      // The model performs better with focused, chapter-specific context than with
      // a 10,000-token bible dump that dilutes the specific instructions.
      // ─────────────────────────────────────────────────────────────────────

      // Filter characters and locations referenced in this chapter's outline
      const chapterOutlineText = `${chapter.outline.title} ${chapter.outline.synopsis} ${chapter.outline.keyEvents?.join(' ')}`;
      const charactersInScope = (project.storyBible?.characters || []).filter((c: any) =>
        chapterOutlineText.toLowerCase().includes(c.name.toLowerCase())
      );
      const locationsInScope = (project.storyBible?.locations || []).filter((l: any) =>
        chapterOutlineText.toLowerCase().includes(l.name.toLowerCase())
      );

      // Previous chapter context bridges the prose from the last chapter into this one
      let previousChapterSummary = 'No previous chapter. This is the opening of the novel.';
      if (i > 0) {
        const prevCh = project.chapters[i - 1];
        previousChapterSummary =
          `SUMMARY OF PREVIOUS CHAPTER (${prevCh.title}):\n` +
          `${prevCh.outline.synopsis}\n` +
          `ACTUAL PROSE ENDING BEATS:\n` +
          `${prevCh.content ? prevCh.content.slice(-800) : 'N/A'}`;
      }

      // Only active ledger facts are injected — resolved or superseded facts
      // are excluded to keep the context tight and avoid contradicting updates
      const activeFacts = (project.continuityLedger?.entries || [])
        .filter((entry: any) => entry.status === 'active')
        .map((entry: any) => `- Ch ${entry.chapterNumber}: ${entry.factDetails}`)
        .join('\n');

      const systemPrompt =
        `You are an elite novelist specialising in ${project.genre} fiction.\n` +
        `Write the actual prose for the current chapter.\n` +
        `Match the Tone: ${project.tone}. Style: ${project.stylePreferences || 'standard third-person limited'}.\n` +
        `Write immersive, dramatic prose with natural dialogue and rich sensory detail.\n` +
        `Do NOT write summaries, chapter notes, or markdown headers. Start directly with story text.`;

      const userPrompt = `
NOVEL PROFILE:
- Title: "${project.title}"
- Genre: ${project.genre}
- Tone: ${project.tone}
- Style: ${project.stylePreferences || 'Not specified'}

---

STORY BIBLE — WORLD RULES:
${project.storyBible?.worldRules || 'N/A'}
${project.storyBible?.magicTechRules ? `\nMagic/Tech Rules:\n${project.storyBible.magicTechRules}` : ''}

HYDRATED SETTINGS FOR THIS CHAPTER:
${locationsInScope.map((l: any) => `- ${l.name}: ${l.description}. Atmosphere: ${l.loreContext || ''}`).join('\n') || 'N/A'}

HYDRATED CHARACTER SHEETS FOR THIS CHAPTER:
${charactersInScope.map((c: any) =>
  `- Name: ${c.name} | Role: ${c.role} | Personality: ${c.description} | Voice: ${c.personality} | Arc: ${c.arcOverview}`
).join('\n') || 'N/A'}

---

NARRATIVE CONTINUITY:
${previousChapterSummary}

ACTIVE CONTINUITY LEDGER (facts that must not be contradicted):
${activeFacts || 'No active facts logged yet.'}

---

CHAPTER OUTLINE BLUEPRINT:
- Chapter Number: ${chapter.number}
- Title: "${chapter.title}"
- Target Word Count: ${chapter.outline.targetWordCount || 3000} words
- POV Character: ${chapter.outline.povCharacter || 'Protagonist'}
- Setting/Location: ${chapter.outline.location || 'Default setting'}
- Purpose: ${chapter.outline.purpose || chapter.outline.synopsis}
- Scene Beats to write:
${(chapter.outline.keyEvents || []).map((beat: string, idx: number) => `  ${idx + 1}. ${beat}`).join('\n')}
- Conflict/Tension: ${chapter.outline.conflict || 'Standard tension'}
- Closing Hook: ${chapter.outline.closingHook || 'Narrative transition'}

Write the full, complete chapter prose now. Adhere to the target word count of ${chapter.outline.targetWordCount || 3000} words.
Begin directly with the story text:`;

      // ── STEP 2: PROSE GENERATION ──────────────────────────────────────────
      // Temperature 0.7: creative enough for varied prose, constrained enough
      // to respect outline structure and character specifications.
      // ─────────────────────────────────────────────────────────────────────
      console.log(`[NovelWorker] Generating prose for Chapter ${chapter.number}...`);
      const genResponse = await client.chat.completions.create({
        model: MODEL,
        temperature: 0.7,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      });

      let prose = genResponse.choices[0]?.message?.content;
      if (!prose) throw new Error(`OpenAI returned empty prose for Chapter ${chapter.number}`);

      // Track generation cost
      const genTokens = genResponse.usage?.total_tokens || 0;
      const genCost = (genTokens / 1_000_000) * COST_PER_M_TOKENS;
      user.currentSpend += genCost;
      await user.save();

      // Check spend limit after generation
      if (user.currentSpend >= user.maxSpendLimit) {
        throw new Error(
          `Spend limit ($${user.maxSpendLimit.toFixed(2)}) reached during generation. Pausing after Chapter ${chapter.number}.`
        );
      }

      // ── STEP 2b: QUALITY REVIEW PASS (optional) ───────────────────────────
      // The review pass runs the generated prose through a critic agent that
      // checks for the six most common failure modes in AI-generated long-form
      // fiction: contradictions, POV errors, timeline errors, character
      // inconsistencies, repetitive prose, and weak transitions.
      //
      // It is gated behind enableReviewPass because it adds one additional
      // OpenAI call per chapter. For a 20-chapter novel, this is 20 extra calls.
      // Users with tight budgets or who are iterating quickly can turn it off.
      // ─────────────────────────────────────────────────────────────────────
      if (enableReviewPass) {
        console.log(`[NovelWorker] Running quality review pass for Chapter ${chapter.number}...`);
        try {
          prose = await reviewChapter(
            { ...chapter, content: prose },
            project.storyBible,
            project.continuityLedger,
            user.openaiKey
          );

          const reviewTokens = getLastReviewTokenCount();
          const reviewCost = (reviewTokens / 1_000_000) * COST_PER_M_TOKENS;
          user.currentSpend += reviewCost;
          await user.save();
          console.log(
            `[NovelWorker] Review complete for Chapter ${chapter.number} ` +
            `(${reviewTokens} tokens, $${reviewCost.toFixed(4)})`
          );
        } catch (reviewErr: any) {
          // Review errors are non-fatal — we save the unreviewed prose rather
          // than failing the entire chapter and losing the generation.
          console.error(`[NovelWorker] Review pass failed for Chapter ${chapter.number}: ${reviewErr.message}. Using unreviewed prose.`);
        }
      }

      // ── STEP 3: IMMEDIATE PERSISTENCE ───────────────────────────────────
      // We save to MongoDB immediately after the chapter is finalised (post-review).
      // This prevents data loss if a subsequent chapter's generation fails or
      // the server crashes — previous chapters are already safely persisted.
      // ─────────────────────────────────────────────────────────────────────
      chapter.content = prose;
      // Preserve the original AI-generated content for the version history toggle
      if (!chapter.originalContent) {
        chapter.originalContent = prose;
      } else if (chapterId) {
        // On regeneration, the new output becomes the new "original"
        chapter.originalContent = prose;
      }
      chapter.wordCount = prose.split(/\s+/).filter(Boolean).length;
      chapter.status = 'completed';
      chapter.outline.status = 'approved';
      chapter.updatedAt = new Date().toISOString();
      await project.save();

      console.log(
        `[NovelWorker] Chapter ${chapter.number} written and saved ` +
        `(${chapter.wordCount} words${enableReviewPass ? ', reviewed' : ''}).`
      );

      // ── STEP 4: CONTINUITY LEDGER UPDATE ─────────────────────────────────
      // After a chapter is finalised, we analyse the prose for new permanent
      // narrative facts. These facts are appended to the ledger so the next
      // chapter's context automatically knows what state the world is in.
      //
      // We use the continuityService rather than inline code to:
      //   - Keep the worker focused on orchestration, not extraction logic
      //   - Allow the extraction prompt to be improved without touching the worker
      //   - Make the service independently testable
      // ─────────────────────────────────────────────────────────────────────
      try {
        console.log(`[NovelWorker] Updating continuity ledger for Chapter ${chapter.number}...`);
        const updatedLedger = await updateLedger(
          chapter,
          project.continuityLedger,
          user.openaiKey,
          chapterId // clears old facts for this chapter when regenerating
        );
        project.continuityLedger = updatedLedger;

        const ledgerTokens = getLastLedgerTokenCount();
        const ledgerCost = (ledgerTokens / 1_000_000) * COST_PER_M_TOKENS;
        user.currentSpend += ledgerCost;
        await user.save();
        await project.save();

        const newFactCount = updatedLedger.entries.filter(
          (e: any) => e.chapterNumber === chapter.number
        ).length;
        console.log(`[NovelWorker] Ledger updated: added ${newFactCount} new facts.`);
      } catch (ledgerErr: any) {
        // Ledger errors are non-fatal — missing facts degrade quality slightly
        // but do not block the generation of subsequent chapters.
        console.error(`[NovelWorker] Ledger update failed for Chapter ${chapter.number}: ${ledgerErr.message}`);
      }
    } // end chapter loop

    // Mark project as completed
    project.status = 'completed';
    project.updatedAt = new Date().toISOString();
    await project.save();

    const totalSpend = user.currentSpend.toFixed(4);
    console.log(
      `[NovelWorker] All chapters complete for project: ${projectId}. ` +
      `Total session spend: ~$${totalSpend}`
    );
    return { success: true, projectId };
  },
  {
    connection,
    concurrency: 1, // One novel job at a time to prevent server overload and Redis contention
    limiter: { max: 10, duration: 10000 },
  }
);

novelWorker.on('completed', (job) => {
  console.log(`[NovelWorker] Job ${job.id} completed successfully`);
});

novelWorker.on('failed', (job, err) => {
  console.error(`[NovelWorker] Job ${job?.id} failed:`, err.message);
});

console.log('[NovelWorker] BullMQ Worker registered and listening for "novel-generation" jobs');
