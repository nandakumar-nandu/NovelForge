import OpenAI from 'openai';

const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

/**
 * Updates the continuity ledger by extracting new permanent narrative facts
 * from a recently written (and reviewed) chapter.
 *
 * Called after every chapter is finalised and saved. The extracted facts are
 * appended to the ledger and injected into the next chapter's generation prompt,
 * preventing continuity drift across the novel.
 *
 * @param chapter        The completed chapter with final prose in `.content`
 * @param currentLedger  The project's current ContinuityLedger object
 * @param apiKey         The user's OpenAI API key
 * @param chapterId      Optional: if regenerating a specific chapter, pass its id
 *                       so old facts recorded for that chapter are cleared first
 * @returns              The updated ContinuityLedger with new entries appended
 */
export async function updateLedger(
  chapter: any,
  currentLedger: any,
  apiKey: string,
  chapterId?: string
): Promise<any> {
  const openai = new OpenAI({ apiKey, timeout: 120_000 });

  // ── LEDGER UPDATE PROMPT STRATEGY ─────────────────────────────────────────
  // We specifically ask for SEVEN categories of fact. Each category maps to a
  // real failure mode observed in LLM-generated long-form fiction:
  //
  //  1. Character locations  → prevents teleportation errors (character appears
  //     in two places in the next chapter without travelling)
  //  2. Emotional states     → prevents emotional whiplash (grief → joy with no cause)
  //  3. Injuries             → prevents selective amnesia (wound disappears)
  //  4. Secrets revealed     → prevents characters acting as if they don't know
  //     something they now know
  //  5. Promises made        → plot thread tracker; prevents unresolved chekhov guns
  //  6. Active subplots      → keeps secondary narrative threads alive
  //  7. Timeline progression → anchors the story clock so next chapter starts
  //     at the correct narrative moment
  //
  // We use temperature: 0 because fact extraction must be deterministic —
  // creative variation here would produce hallucinated ledger entries.
  // ──────────────────────────────────────────────────────────────────────────
  const systemPrompt = `You are a Continuity Observer for a novel writing pipeline.
Read the chapter prose below and extract ONLY new permanent narrative facts established in this chapter.

Extract facts in these seven categories:
1. Character locations (where each named character is at chapter end)
2. Emotional states (significant shifts in mood, grief, resolve, etc.)
3. Injuries (new wounds, ailments, or recoveries)
4. Secrets revealed (information that was hidden and is now known by one or more characters)
5. Promises made (commitments, vows, or agreements between characters)
6. Active subplots (new threads introduced that will need resolution)
7. Timeline progression (time elapsed, date/season markers, story clock anchor)

Rules:
- Only record facts that are NEW to this chapter — do not repeat what is already in the ledger.
- Ignore minor descriptive details (weather, clothing) unless they drive future plot.
- Each fact should be a single clear sentence a future chapter prompt can act on.
- If there are no new facts in a category, omit it.

Return a JSON object:
{ "newEntries": [ { "factDetails": "string" } ] }`;

  const userPrompt = `EXISTING LEDGER ENTRIES (do not repeat these):
${JSON.stringify((currentLedger.entries || []).map((e: any) => e.factDetails), null, 2)}

CHAPTER ${chapter.number} PROSE (last 2500 characters for efficiency):
${chapter.content.slice(-2500)}`;

  const response = await openai.chat.completions.create({
    model: MODEL,
    temperature: 0,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  });

  const raw = response.choices[0]?.message?.content || '{"newEntries":[]}';
  const parsed = JSON.parse(raw);
  const tokenCount = response.usage?.total_tokens || 0;

  // Clone the ledger so we don't mutate the original reference
  const updatedLedger = {
    ...currentLedger,
    entries: [...(currentLedger.entries || [])],
  };

  // If we are regenerating a specific chapter, clear any facts that were
  // previously recorded for it — they may no longer be true in the new version.
  if (chapterId) {
    updatedLedger.entries = updatedLedger.entries.filter(
      (e: any) => e.chapterNumber !== chapter.number
    );
  }

  const now = new Date().toISOString();
  if (Array.isArray(parsed.newEntries)) {
    for (const entry of parsed.newEntries) {
      if (entry.factDetails?.trim()) {
        updatedLedger.entries.push({
          id: `fact-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
          chapterNumber: chapter.number,
          factDetails: entry.factDetails.trim(),
          status: 'active',
          createdAt: now,
        });
      }
    }
  }

  // Attach token usage for spend tracking by the caller
  (updateLedger as any)._lastTokenCount = tokenCount;

  return updatedLedger;
}

// Helper: retrieve the token count from the last updateLedger call
export function getLastLedgerTokenCount(): number {
  return (updateLedger as any)._lastTokenCount || 0;
}
