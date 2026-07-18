import OpenAI from 'openai';

const getClient = () =>
  new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    timeout: 120_000,
  });

const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

/**
 * Updates the continuity ledger by extracting new facts from a recently written chapter.
 * @param chapter The recently completed chapter containing generated prose.
 * @param currentLedger The current ContinuityLedger object.
 * @returns The updated ContinuityLedger object with new entries.
 */
export async function updateLedger(chapter: any, currentLedger: any): Promise<any> {
  const openai = getClient();
  
  // Comment on the ledger update prompt:
  // We explicitly ask the model to extract facts about:
  // 1. Character locations
  // 2. Emotional states
  // 3. Injuries
  // 4. Secrets revealed
  // 5. Promises made
  // 6. Active subplots
  // 7. Timeline progression
  // This is critical to track because it prevents the next chapters from 
  // contradicting established events (e.g., characters appearing in two places, 
  // forgetting injuries, or repeating character arcs).
  const systemPrompt = `You are a Continuity Observer for a novel.
Your job is to read the latest chapter prose and the current continuity ledger, then extract any NEW permanent narrative facts that were established in this chapter.

Extract updates regarding:
- Character locations
- Emotional states
- Injuries
- Secrets revealed
- Promises made
- Active subplots
- Timeline progression

Return the response as a JSON object containing an array of new entries.
Format:
{
  "newEntries": [
    { "factDetails": "string" }
  ]
}
`;

  const userPrompt = `
Current Ledger Entries:
${JSON.stringify(currentLedger.entries, null, 2)}

Chapter Prose (Last 2000 characters):
${chapter.content.slice(-2000)}
  `;

  const response = await openai.chat.completions.create({
    model: MODEL,
    temperature: 0.0,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ]
  });

  const parsed = JSON.parse(response.choices[0].message.content || '{"newEntries":[]}');
  
  const updatedLedger = { ...currentLedger, entries: [...(currentLedger.entries || [])] };
  
  const now = new Date().toISOString();
  for (const entry of parsed.newEntries) {
    updatedLedger.entries.push({
      id: Math.random().toString(36).substring(7),
      chapterNumber: chapter.number,
      factDetails: entry.factDetails,
      status: 'active',
      createdAt: now
    });
  }

  return updatedLedger;
}
