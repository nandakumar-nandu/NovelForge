import OpenAI from 'openai';

const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

/**
 * Automatically reviews a chapter for contradictions, POV errors,
 * timeline errors, character inconsistencies, repetition, and weak transitions.
 * If issues are found, revises and returns a corrected version.
 *
 * @param chapter   The chapter object (must have .content, .number, .title)
 * @param storyBible The project's Story Bible for world-rule reference
 * @param ledger    The current ContinuityLedger for factual cross-check
 * @param apiKey    The user's OpenAI API key (must match the key used for generation)
 * @returns         The final revised chapter prose (or original if no issues found)
 */
export async function reviewChapter(
  chapter: any,
  storyBible: any,
  ledger: any,
  apiKey: string
): Promise<string> {
  // Each call uses the user's own API key — same as the generation call.
  // This is critical: using a server-side key here while generation uses the user's
  // key would cause billing inconsistencies and could fail if no server key is set.
  const openai = new OpenAI({ apiKey, timeout: 180_000 });

  // ── CRITIC PROMPT ENGINEERING ────────────────────────────────────────────────
  // The critic agent is given the FULL Story Bible and ContinuityLedger as
  // reference material. We instruct it to check exactly six failure modes
  // (see below) rather than giving a vague "improve this" instruction.
  // Specificity causes the model to perform targeted checks rather than
  // hallucinating improvements that introduce NEW inconsistencies.
  //
  // We ask it to return the prose directly (no meta-commentary) so the
  // output can be saved as-is to MongoDB without further parsing.
  // ──────────────────────────────────────────────────────────────────────────────
  const systemPrompt = `You are an Expert Novel Editor and Continuity Critic.
Your task is to review a generated chapter draft against the Story Bible and Continuity Ledger.

Check ONLY for the following six issues — do not invent other problems:
1. Contradictions: Does any event, fact, or character state conflict with the Story Bible rules or Ledger entries?
2. POV errors: Is there head-hopping (switching perspective within a scene without a section break)?
3. Timeline errors: Do events occur in an order that contradicts established story chronology?
4. Character inconsistencies: Does any character act in a way that violates their defined personality, role, or arc?
5. Repetitive prose: Are sentences or descriptive phrases repeated verbatim or near-verbatim within the chapter?
6. Weak transitions: Do scenes cut abruptly with no narrative bridge?

If you find ANY of the above issues, rewrite the problematic sections seamlessly into the surrounding prose.
If you find NO issues, return the original prose unchanged.

IMPORTANT: Return ONLY the final chapter prose. No bullet points, no commentary, no "I found X issues" preface.
Start the response directly with the story text.`;

  // We pass the Story Bible as a condensed reference (not full JSON dump) to
  // avoid overflow on long bibles. Characters and world rules are most relevant.
  const storyBibleRef = JSON.stringify({
    worldRules: storyBible?.worldRules || '',
    magicTechRules: storyBible?.magicTechRules || '',
    characters: (storyBible?.characters || []).map((c: any) => ({
      name: c.name,
      role: c.role,
      personality: c.description,
      arc: c.arcOverview,
    })),
  });

  const ledgerRef = (ledger?.entries || [])
    .filter((e: any) => e.status === 'active')
    .map((e: any) => `Ch ${e.chapterNumber}: ${e.factDetails}`)
    .join('\n');

  const userPrompt = `STORY BIBLE REFERENCE:
${storyBibleRef}

ACTIVE CONTINUITY LEDGER FACTS:
${ledgerRef || 'No facts logged yet.'}

CHAPTER BEING REVIEWED — Chapter ${chapter.number}: "${chapter.title}"
${chapter.content}`;

  const response = await openai.chat.completions.create({
    model: MODEL,
    temperature: 0.3, // Low temp: we want precise corrections, not creative rewrites
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  });

  const revisedProse = response.choices[0]?.message?.content;
  if (!revisedProse) return chapter.content; // Fallback: keep original if response empty

  // Return the token count so the caller can track spend
  const tokenCost = response.usage?.total_tokens || 0;
  (reviewChapter as any)._lastTokenCount = tokenCost;

  return revisedProse.trim();
}

// Helper: retrieve the token count from the last reviewChapter call
// (used by the worker to accumulate spend correctly)
export function getLastReviewTokenCount(): number {
  return (reviewChapter as any)._lastTokenCount || 0;
}
