import { Worker } from 'bullmq';
import OpenAI from 'openai';
import { ProjectModel } from '../models/Project';
import { User } from '../models/User';

const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';



// ─── ARCHITECTURE DECISION COMMENT ──────────────────────────────────────────
// BullMQ runs in a persistent Node.js worker process completely decoupled from
// the Express HTTP request/response lifecycle. When the user clicks "Generate",
// the REST endpoint validates the input, queues a job in Redis, and immediately
// returns a 202 status code. The browser can close, the user can log out, or the
// network can disconnect, but the Node.js worker continues executing sequentially
// because its state and jobs are managed persistently inside Redis.
// ─────────────────────────────────────────────────────────────────────────────

// Use a plain object connection config to avoid ioredis version mismatches
// between the top-level ioredis package and BullMQ's bundled ioredis.
const connection = { host: 'localhost', port: 6379 };

export const novelWorker = new Worker(
  'novel-generation',
  async (job) => {
    const { projectId, chapterId } = job.data;
    console.log(`[NovelWorker] Starting manuscript generation for project: ${projectId}${chapterId ? ` (Chapter Regeneration: ${chapterId})` : ''}`);

    

    // Fetch the project from MongoDB
    
    const project = await ProjectModel.findOne({ id: projectId });
    if (!project) throw new Error(`Project ${projectId} not found`);

    // Fetch user and check spend limits
    const user: any = await User.findById(project.userId);
    if (!user) throw new Error('User not found');
    if (!user.openaiKey) throw new Error('OpenAI API key missing. Please set it in Settings.');
    if (user.currentSpend >= user.maxSpendLimit) {
       project.status = 'planning'; // or some paused state
       await project.save();
       throw new Error('Maximum spend limit reached. Generation paused.');
    }

    const client = new OpenAI({
      apiKey: user.openaiKey,
      timeout: 180_000,
    });


    // Mark project as writing
    project.status = 'writing';
    await project.save();

    const totalChapters = project.chapters.length;

    for (let i = 0; i < totalChapters; i++) {
      const chapter = project.chapters[i];

      // If chapterId is provided, we are in "Regenerate This Chapter" mode.
      // We skip all other chapters.
      // Regeneration maintains consistency because we still pass the same Story Bible
      // and the existing Continuity Ledger up to this point, ensuring it slots perfectly
      // into the surrounding narrative without breaking the world state.
      if (chapterId && chapter.id !== chapterId) {
        continue;
      }

      // Update progress. This invokes BullMQ's progress system which emits
      // a Redis Pub/Sub event, eventually picked up by our Server QueueEvents
      // to broadcast real-time state to the client via Socket.io.
      const progressPercent = Math.round((i / totalChapters) * 100);
      await job.updateProgress(progressPercent);
      console.log(`[NovelWorker] Project ${projectId}: Processing Chapter ${chapter.number}/${totalChapters} (${progressPercent}%)`);

      if (!chapterId && chapter.status === 'completed') {
        console.log(`[NovelWorker] Chapter ${chapter.number} is already completed. Skipping.`);
        continue;
      }

      chapter.status = 'generating';
      await project.save();

      // ── STEP 1: CONTEXT BUILDING ────────────────────────────────────────────
      // To prevent "continuity drift" (the LLM forgetting character details,
      // changing settings, or contradicting prior events), we assemble a
      // highly specific context blueprint. We inject ONLY relevant assets
      // (outline, world lore, character traits, previous summary, active logs)
      // so we don't overflow the model's context window while maximizing consistency.
      // ────────────────────────────────────────────────────────────────────────

      // Filter characters and locations mentioned in this chapter to hydrate context
      const chapterOutlineText = `${chapter.outline.title} ${chapter.outline.synopsis} ${chapter.outline.keyEvents.join(' ')}`;
      const charactersInScope = (project.storyBible?.characters || []).filter((c: any) =>
        chapterOutlineText.toLowerCase().includes(c.name.toLowerCase())
      );
      const locationsInScope = (project.storyBible?.locations || []).filter((l: any) =>
        chapterOutlineText.toLowerCase().includes(l.name.toLowerCase())
      );

      // Previous chapter context to bridge narrative flow
      let previousChapterSummary = 'No previous chapter. This is the opening of the novel.';
      if (i > 0) {
        const prevCh = project.chapters[i - 1];
        previousChapterSummary = `SUMMARY OF PREVIOUS CHAPTER (${prevCh.title}):
${prevCh.outline.synopsis}
ACTUAL PROSE ENDING BEATS:
${prevCh.content ? prevCh.content.slice(-800) : 'N/A'}`;
      }

      // Active facts from the continuity ledger
      const activeFacts = (project.continuityLedger?.entries || [])
        .filter((entry: any) => entry.status === 'active')
        .map((entry: any) => `- Ch ${entry.chapterNumber}: ${entry.factDetails}`)
        .join('\n');

      const systemPrompt = `You are an elite novelist specializing in ${project.genre} fiction.
Your role is to write the actual prose for the current chapter.
Your prose must match the Tone (${project.tone}) and Style Preferences (${project.stylePreferences || 'standard third-person limited'}) of this project.
Write immersive, detailed, and dramatically structured prose with natural dialogue and rich sensory details.
Do NOT write summaries, explanations, or metadata. Respond ONLY with the raw chapter prose.`;

      const userPrompt = `
NOVEL PROFILE:
- Title: "${project.title}"
- Genre: ${project.genre}
- Tone: ${project.tone}
- Style: ${project.stylePreferences || 'Not specified'}

---

STORY BIBLE WORLD RULES:
${project.storyBible?.worldRules || 'N/A'}
${project.storyBible?.magicTechRules ? `Magic/Tech Rules:\n${project.storyBible.magicTechRules}` : ''}

HYDRATED SETTINGS:
${locationsInScope.map((l: any) => `- ${l.name}: ${l.description}. Atmosphere: ${l.loreContext || ''}`).join('\n')}

HYDRATED CHARACTER SHEETS:
${charactersInScope.map((c: any) => `- Name: ${c.name} | Role: ${c.role} | Personality: ${c.description} | Voice: ${c.personality} | Backstory: ${c.backstory}`).join('\n')}

---

NARRATIVE PIPELINE CONTINUITY:
${previousChapterSummary}

ACTIVE CONTINUITY LEDGER (Immutable facts that must not be contradicted):
${activeFacts || 'No active facts logged yet.'}

---

CHAPTER OUTLINE BLUEPRINT:
- Chapter Number: ${chapter.number}
- Title: "${chapter.title}"
- Target Word Count: ${chapter.outline.targetWordCount || 3000} words
- POV Character: ${chapter.outline.povCharacter || 'Protagonist'}
- Setting/Location: ${chapter.outline.location || 'Default setting'}
- Purpose: ${chapter.outline.purpose || chapter.outline.synopsis}
- Specific Scene Beats / Events to write:
${(chapter.outline.keyEvents || []).map((beat: string, idx: number) => `  ${idx + 1}. ${beat}`).join('\n')}
- Conflict/Tension: ${chapter.outline.conflict || 'Standard tension'}
- Closing Hook: ${chapter.outline.closingHook || 'Narrative transition'}

Write the full, complete chapter prose now. Adhere to the target word count (${chapter.outline.targetWordCount || 3000} words) and spacing rules.
Do not write introduction, epilogue notes, or markdown headers. Start directly with the story text:
`;

      console.log(`[NovelWorker] Sending prompt to OpenAI for Chapter ${chapter.number}...`);

      // ── STEP 2: PROSE GENERATION ────────────────────────────────────────────
      // Generate prose via OpenAI with moderate temperature to encourage stylistic
      // flair while respecting strict outline constraints.
      // ────────────────────────────────────────────────────────────────────────
      const response = await client.chat.completions.create({
        model: MODEL,
        temperature: 0.7,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      });

      
      const prose = response.choices[0]?.message?.content;
      const tokens = response.usage?.total_tokens || 0;
      const cost = (tokens / 1000000) * 10.00; // rough average cost $10/1M tokens
      user.currentSpend += cost;
      await user.save();

      if (user.currentSpend >= user.maxSpendLimit) {
         throw new Error('Maximum spend limit reached during generation. Pausing.');
      }

      if (!prose) throw new Error(`OpenAI failed to return prose for Chapter ${chapter.number}`);

      // ── STEP 3: IMMEDIATE PERSISTENCE ───────────────────────────────────────
      // We save the generated chapter prose to MongoDB immediately. This prevents
      // data loss if subsequent chapters fail or the server crashes.
      // ────────────────────────────────────────────────────────────────────────
      chapter.content = prose;
      if (!chapter.originalContent) {
        chapter.originalContent = prose;
      } else if (chapterId) {
        // If regenerating, overwrite originalContent with the new generation
        chapter.originalContent = prose;
      }
      chapter.wordCount = prose.split(/\s+/).filter(Boolean).length;
      chapter.status = 'completed';
      chapter.outline.status = 'approved';
      chapter.updatedAt = new Date().toISOString();

      await project.save();
      console.log(`[NovelWorker] Chapter ${chapter.number} written successfully (${chapter.wordCount} words) and saved.`);

      // ── STEP 4: CONTINUITY OBSERVATION & LEDGER UPDATES ────────────────────
      // After a chapter is written, we analyze the prose for new permanent narrative
      // facts (e.g. death of a character, location shifts, item acquisitions).
      // We extract these and write them to the ledger so the next chapter's prompt
      // context is automatically aware of them.
      // ────────────────────────────────────────────────────────────────────────
      try {
        console.log(`[NovelWorker] Observing continuity changes for Chapter ${chapter.number}...`);
        const observationResponse = await client.chat.completions.create({
          model: MODEL,
          response_format: { type: 'json_object' },
          temperature: 0, // strict factual extraction
          messages: [
            {
              role: 'system',
              content: 'Extract new narrative facts established in the chapter prose. Return JSON with key "facts" containing an array of strings. Capture only permanent changes: deaths, injuries, item transfers, or secret reveals. If none, return empty array.',
            },
            {
              role: 'user',
              content: `Chapter Outline Purpose: ${chapter.outline.purpose}\nChapter Prose Extract:\n${prose.slice(-1500)}`, // check last 1500 chars for conclusion outcomes
            },
          ],
        });

        
        const obsRaw = observationResponse.choices[0]?.message?.content || '{"facts":[]}';
        const obsTokens = observationResponse.usage?.total_tokens || 0;
        const obsCost = (obsTokens / 1000000) * 10.00;
        user.currentSpend += obsCost;
        await user.save();

        const obsParsed = JSON.parse(obsRaw);
        if (Array.isArray(obsParsed.facts)) {
          // If regenerating, clear out any previous facts recorded for this chapter
          if (chapterId) {
            project.continuityLedger.entries = project.continuityLedger.entries.filter(
              (entry: any) => entry.chapterNumber !== chapter.number
            );
          }
          
          obsParsed.facts.forEach((fact: string) => {
            project.continuityLedger.entries.push({
              id: `fact-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              chapterNumber: chapter.number,
              factDetails: fact,
              status: 'active',
              createdAt: new Date().toISOString(),
            });
          });
          await project.save();
          console.log(`[NovelWorker] Added ${obsParsed.facts.length} new facts to continuity ledger.`);
        }
      } catch (err: any) {
        console.error(`[NovelWorker] Continuity extraction failed:`, err.message);
      }
    }

    // Mark project as completed
    project.status = 'completed';
    project.updatedAt = new Date().toISOString();
    await project.save();

    console.log(`[NovelWorker] Completed generation of all chapters for project: ${projectId}`);
    return { success: true, projectId };
  },
  {
    connection,
    concurrency: 1, // run one novel generation job at a time to prevent server overload
    limiter: {
      max: 10,
      duration: 10000,
    },
  }
);

novelWorker.on('completed', (job) => {
  console.log(`[NovelWorker] Job ${job.id} completed successfully`);
});

novelWorker.on('failed', (job, err) => {
  console.error(`[NovelWorker] Job ${job?.id} failed:`, err.message);
});

console.log('[NovelWorker] BullMQ Worker registered and listening for "novel-generation" jobs');
