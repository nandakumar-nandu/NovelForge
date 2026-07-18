import OpenAI from 'openai';

const getClient = () =>
  new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    timeout: 180_000,
  });

const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

/**
 * Automatically reviews a chapter for contradictions, POV errors, 
 * timeline errors, character inconsistencies, repetition, and weak transitions.
 * If issues are found, revises and returns a corrected version.
 * @param chapter The chapter to review
 * @param storyBible The story bible containing characters and world lore
 * @param ledger The current continuity ledger
 * @returns The revised chapter prose
 */
export async function reviewChapter(chapter: any, storyBible: any, ledger: any): Promise<string> {
  const openai = getClient();

  // Comment on the critic prompt engineering:
  // The critic agent is instructed to be extremely rigorous.
  // It checks the chapter prose against the established rules in the StoryBible
  // and the chronological facts in the ContinuityLedger.
  // We specifically ask it to look for:
  // - Contradictions: Does this conflict with the ledger or world rules?
  // - POV errors: Is there head-hopping?
  // - Timeline errors: Do events happen out of order?
  // - Character inconsistencies: Do they act out of character based on their profile?
  // - Repetition: Are words or sentence structures overly reused?
  // - Weak transitions: Do scenes jump abruptly?
  // If issues are found, the model revises the prose. We ask it to return the fully revised prose.

  const systemPrompt = `You are an Expert Novel Editor and Critic.
Your task is to review the generated chapter draft against the Story Bible and Continuity Ledger.
Identify any of the following issues:
1. Contradictions with the Story Bible or Ledger
2. POV (Point of View) errors (head-hopping)
3. Timeline errors
4. Character inconsistencies
5. Repetitive prose or phrasing
6. Weak or abrupt scene transitions

If you find issues, rewrite the problematic sections seamlessly into the rest of the chapter.
Return the final, revised chapter prose in your response. Do not include meta-commentary, just the story prose.
`;

  const userPrompt = `
Story Bible Reference:
${JSON.stringify(storyBible, null, 2)}

Continuity Ledger:
${JSON.stringify(ledger.entries, null, 2)}

Draft Chapter Prose:
${chapter.content}
  `;

  const response = await openai.chat.completions.create({
    model: MODEL,
    temperature: 0.4,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ]
  });

  const revisedProse = response.choices[0].message.content || chapter.content;
  return revisedProse.trim();
}
