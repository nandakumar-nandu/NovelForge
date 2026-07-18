import OpenAI from 'openai';

// ─── OpenAI client initialisation ─────────────────────────────────────────────
const getClient = () =>
  new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    timeout: 120_000,
  });

const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

// ─── Output Types ─────────────────────────────────────────────────────────────

export interface PlotStructureOutput {
  openingHook: string;
  incitingIncident: string;
  mainConflict: string;
  turningPoints: string[];
  midpoint: string;
  majorReversal: string;
  lowestPoint: string;
  climax: string;
  resolution: string;
}

export interface ChapterOutlineOutput {
  number: number;
  title: string;
  POV: string;
  location: string;
  purpose: string;
  events: string[];
  conflict: string;
  characterDevelopment: string;
  informationRevealed: string;
  closingHook: string;
  targetWordCount: number;
  continuityFactsNeeded: string[];
}

// ─── generatePlotStructure ───────────────────────────────────────────────────

export async function generatePlotStructure(
  project: { title: string; genre: string; tone: string; summary: string; stylePreferences?: string },
  storyBible: any,
  charBible: any[]
): Promise<PlotStructureOutput> {
  const client = getClient();

  const systemPrompt = `You are a master structural editing consultant and plot architect.
Your job is to take a novel outline, its world-building bible, and cast of characters, and construct a comprehensive, dramatically sound narrative plot structure.
Format your output as raw JSON only. Do not wrap in markdown or prose.`;

  const userPrompt = `
Analyze the following novel details and design a robust plot structure based on classical narrative principles (such as the Hero's Journey / Three-Act Structure).

NOVEL DETAILS:
- Title: "${project.title}"
- Genre: ${project.genre}
- Tone: ${project.tone}
- Style: ${project.stylePreferences || 'Not specified'}
- Outline:
${project.summary}

STORY BIBLE CONTEXT:
- World Rules: ${storyBible?.worldRules || 'N/A'}
- Factions: ${(storyBible?.factions || []).map((f: any) => `${f.name}: ${f.description}`).join('; ')}
- Magic/Tech: ${storyBible?.magicTechRules || 'N/A'}

CHARACTERS:
${charBible.map(c => `- ${c.name} (${c.role}): ${c.description || c.personality}. Backstory: ${c.backstory || 'N/A'}`).join('\n')}

---

Produce a JSON object with these EXACT keys:

"openingHook": (string)
  How the story begins. Establish the status quo, protagonist's starting state, and immediately grip the reader.
"incitingIncident": (string)
  The disruptor event that breaks the status quo and forces the protagonist out of comfort.
"mainConflict": (string)
  The core struggle of the book. What is the central engine of tension?
"turningPoints": (array of strings)
  A list of 3-5 major plot turning points that shift the direction of the narrative (e.g. Act 1 break, Pinch points, Act 2 break).
"midpoint": (string)
  The point of no return. A major revelation or shift that raises the stakes and forces characters from passive defense to active attack.
"majorReversal": (string)
  A sudden reversal of fortune or twist where the antagonist wins a major victory.
"lowestPoint": (string)
  The "All Hope is Lost" moment. Protagonist is defeated, isolated, or ready to quit. Sets up the thematic realization.
"climax": (string)
  The final showdown where the main conflict is confronted and resolved. Maximum dramatic tension.
"resolution": (string)
  The aftermath. Establish the new status quo and show the emotional/social outcome of the climax.
`;

  const response = await client.chat.completions.create({
    model: MODEL,
    response_format: { type: 'json_object' },
    temperature: 0.6, // higher creativity for narrative arcs
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  });

  const raw = response.choices[0]?.message?.content;
  if (!raw) throw new Error('OpenAI returned empty response for plot structure');

  try {
    return JSON.parse(raw) as PlotStructureOutput;
  } catch {
    throw new Error(`Plot structure JSON parse failed. Raw response: ${raw.slice(0, 300)}...`);
  }
}

// ─── generateChapterOutlines ──────────────────────────────────────────────────

/**
 * Word Count Distribution Strategy:
 * 
 * Simply dividing the target word count equally across all chapters creates a flat,
 * structurally monotonous reading experience. To model professional narrative pacing,
 * we distribute word count dynamically based on the chapter's position in the arc:
 * 
 * 1. Intro & Setup (First 15% of chapters): baseline * 0.85
 *    - Pacing is faster, introducing the characters and setup. Lower word count keeps scenes crisp.
 * 2. Rising Action & Midpoint (15% to 55% of chapters): baseline * 1.05
 *    - Complications develop, requiring more dialogue and exposition.
 * 3. Midpoint Climax & Pinch points (around 50% and 75% marks): baseline * 1.15
 *    - Pivotal action scenes and major structural shifts require more word count to establish scale.
 * 4. Lowest Point & Climax (80% to 95% of chapters): baseline * 1.25
 *    - The climax is the most word-intensive sequence, packing multiple viewpoints, heavy descriptions,
 *      and physical/emotional confrontations.
 * 5. Resolution (Last 5% of chapters): baseline * 0.80
 *    - Winding down and epilogue require fewer words, ending on a punchy, satisfying note.
 * 
 * We compute this distribution in the generator and pass it to the model as a strict target constraint.
 */
export async function generateChapterOutlines(
  project: {
    title: string;
    genre: string;
    tone: string;
    summary: string;
    targetWordCount: number;
    chapterCount: number;
    stylePreferences?: string;
    storyBible: any;
  },
  plot: PlotStructureOutput
): Promise<ChapterOutlineOutput[]> {
  const client = getClient();

  // 1. Calculate programmatically distributed word counts per chapter
  const baseline = Math.round(project.targetWordCount / project.chapterCount);
  const chapterCounts: number[] = [];
  let sum = 0;

  for (let i = 1; i <= project.chapterCount; i++) {
    const progressPercent = i / project.chapterCount;
    let multiplier = 1.0;

    if (i === 1) {
      multiplier = 0.85; // Hook / Setup
    } else if (i === project.chapterCount) {
      multiplier = 0.80; // Epilogue / Resolution
    } else if (Math.abs(progressPercent - 0.5) < 0.08) {
      multiplier = 1.15; // Midpoint
    } else if (Math.abs(progressPercent - 0.9) < 0.06) {
      multiplier = 1.25; // Climax
    } else if (progressPercent < 0.2) {
      multiplier = 0.90; // Early Setup
    } else if (progressPercent > 0.8) {
      multiplier = 1.10; // Lead-up to Climax
    }

    const count = Math.round(baseline * multiplier);
    chapterCounts.push(count);
    sum += count;
  }

  // Normalize so the total count perfectly matches targetWordCount
  const scalingFactor = project.targetWordCount / sum;
  let runningSum = 0;
  const targetCounts = chapterCounts.map((c, idx) => {
    if (idx === chapterCounts.length - 1) {
      return project.targetWordCount - runningSum; // absorb rounding error
    }
    const val = Math.round(c * scalingFactor);
    runningSum += val;
    return val;
  });

  const systemPrompt = `You are a master story outlines analyst and chapter blueprint designer.
You take a novel outline, its plot structure, and its story bible, and partition the narrative into detailed, scene-by-scene chapter outlines.
Each chapter outline must be highly detailed so a writer can draft the chapter without inventing details out of context.
Format your output as raw JSON containing a "chapters" key with an array of objects.`;

  const userPrompt = `
Generate a list of exactly ${project.chapterCount} chapter outlines for the novel "${project.title}".

NOVEL CONTEXT:
- Genre: ${project.genre}
- Tone: ${project.tone}
- Style: ${project.stylePreferences || 'Not specified'}
- Summary: ${project.summary}

PLOT ARC DESIGN:
- Opening Hook: ${plot.openingHook}
- Inciting Incident: ${plot.incitingIncident}
- Main Conflict: ${plot.mainConflict}
- Midpoint: ${plot.midpoint}
- Reversal: ${plot.majorReversal}
- Lowest Point: ${plot.lowestPoint}
- Climax: ${plot.climax}
- Resolution: ${plot.resolution}
- Turning Points: ${plot.turningPoints.join('; ')}

STORY BIBLE:
- Locations: ${(project.storyBible?.locations || []).map((l: any) => l.name).join(', ')}
- Characters: ${(project.storyBible?.characters || []).map((c: any) => c.name).join(', ')}

---

Return a JSON object containing:
{
  "chapters": Array of chapter objects
}

Each chapter object must have these EXACT keys:

"number": (integer, 1 to ${project.chapterCount})
"title": (string) A creative title for the chapter.
"POV": (string) Point of View character (should match one of the characters: ${(project.storyBible?.characters || []).map((c: any) => c.name).join(', ') || 'protagonist'}).
"location": (string) The setting for this chapter (should match one of: ${(project.storyBible?.locations || []).map((l: any) => l.name).join(', ') || 'main setting'}).
"purpose": (string) Narrative purpose of the chapter (e.g. why this chapter is essential to progress the plot).
"events": (array of strings) A step-by-step list of specific scene beats and actions that happen in this chapter.
"conflict": (string) The internal or external conflict driving tension in this chapter.
"characterDevelopment": (string) What characters discover or how their relationships evolve in this chapter.
"informationRevealed": (string) Key details or lore clues revealed to the reader in this chapter.
"closingHook": (string) The ending cliffhanger or transition beat that hook the reader to turn the page.
"targetWordCount": (integer) MUST be exactly the values provided in this target list:
  ${targetCounts.map((tc, idx) => `Chapter ${idx + 1}: ${tc}`).join('\n  ')}
"continuityFactsNeeded": (array of strings) What facts from previous chapters are essential to check before writing this chapter (e.g., "Jack must have the key card", "Character must still be injured").
`;

  const response = await client.chat.completions.create({
    model: MODEL,
    response_format: { type: 'json_object' },
    temperature: 0.5,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  });

  const raw = response.choices[0]?.message?.content;
  if (!raw) throw new Error('OpenAI returned empty response for chapter outlines');

  try {
    const parsed = JSON.parse(raw);
    if (!parsed.chapters || !Array.isArray(parsed.chapters)) {
      throw new Error('Invalid chapters array format returned');
    }
    return parsed.chapters as ChapterOutlineOutput[];
  } catch (err: any) {
    throw new Error(`Chapter outlines JSON parse failed: ${err.message}. Raw: ${raw.slice(0, 300)}...`);
  }
}
