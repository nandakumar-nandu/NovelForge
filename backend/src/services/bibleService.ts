import OpenAI from 'openai';

// ─── OpenAI client initialisation ─────────────────────────────────────────────
// Instantiated once and reused across calls to share the underlying HTTP agent.
// The API key is read from process.env at call-time so hot-reloads pick up changes.
const getClient = () =>
  new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    timeout: 120_000, // 120-second timeout for long outline processing
  });

// ─── Model selection ──────────────────────────────────────────────────────────
// Default to gpt-4o-mini for cost efficiency; override via OPENAI_MODEL env var.
// gpt-4o-mini is capable enough for structured extraction and runs 10–20× cheaper.
const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

// ─── Output type definitions ───────────────────────────────────────────────────

export interface StoryBibleOutput {
  worldRules: string;
  history: string;
  timeline: string;
  locations: Array<{ name: string; description: string; atmosphere: string }>;
  factions: Array<{ name: string; description: string; goals: string; members: string }>;
  magicTechRules: string;
  terminology: Record<string, string>;
  namingConventions: string;
}

export interface CharacterBibleEntry {
  name: string;
  age: string;
  physicalDescription: string;
  personality: string;
  voicePatterns: string;
  strengths: string[];
  flaws: string[];
  fears: string[];
  goals: string[];
  motivations: string;
  secrets: string;
  relationships: Record<string, string>;
  backstory: string;
  characterArc: string;
}

// ─── generateStoryBible ────────────────────────────────────────────────────────

/**
 * Sends the project's outline to OpenAI and extracts a structured Story Bible JSON.
 *
 * The Story Bible is the single source of truth that gets injected into every
 * chapter-generation prompt. Without it, the LLM invents contradictory world
 * details chapter by chapter. This function fixes that by extracting and
 * locking down the world's rules up front.
 */
export async function generateStoryBible(project: {
  title: string;
  genre: string;
  tone: string;
  summary: string;
  targetAudience: string;
  stylePreferences?: string;
}): Promise<StoryBibleOutput> {
  const client = getClient();

  // ── SYSTEM PROMPT ──────────────────────────────────────────────────────────
  // The system prompt establishes the LLM's expert persona and output contract.
  // We explicitly request JSON here AND in response_format to doubly enforce it —
  // some models ignore response_format if the system prompt doesn't mention JSON.
  const systemPrompt = `You are an expert narrative architect and world-builder specializing in ${project.genre} fiction.
Your task is to analyse a novel outline and extract a comprehensive, internally consistent Story Bible.
You MUST respond with valid JSON only. No markdown, no code fences, no prose before or after — raw JSON object only.
The Story Bible you produce will be injected verbatim into future AI chapter-generation prompts, so accuracy,
specificity, and internal consistency are paramount. Vague entries lead to vague chapters.`;

  // ── USER PROMPT ────────────────────────────────────────────────────────────
  // Each section of the prompt is carefully separated and labelled because:
  //   1. Named sections guide the model to produce correspondingly named JSON keys.
  //   2. Explaining the PURPOSE of each section (in the prompt itself) causes
  //      the model to think at the right level of abstraction — it writes rules
  //      for a system rather than a story summary.
  const userPrompt = `
Analyse the following novel outline and produce a Story Bible JSON with exactly these keys:

NOVEL DETAILS:
- Title: "${project.title}"
- Genre: ${project.genre}
- Target Audience: ${project.targetAudience}
- Tone: ${project.tone}
- Style: ${project.stylePreferences || 'Not specified'}

OUTLINE:
${project.summary}

---

Produce a JSON object with these exact keys:

"worldRules": (string)
  The immutable physical, metaphysical, or societal laws of this world.
  These are the HARD CONSTRAINTS the AI must never violate in any scene.
  Example: "Magic requires physical contact with a rune stone. It cannot be used remotely."
  Be exhaustive — any unspecified rule will be invented inconsistently later.

"history": (string)
  The world's relevant backstory BEFORE the novel begins.
  Include only events that created the current power structures, conflicts, or character motivations.
  The more precise the cause-and-effect chain, the better the AI understands character motivations.

"timeline": (string)
  A chronological list of key events IN the story, from inciting incident to resolution arc.
  Format as a numbered list. Each entry should include: approximate story position (e.g. "Act 1"),
  the event, and which characters are involved. This is the AI's map for maintaining story progression.

"locations": (array of objects with keys: name, description, atmosphere)
  Every significant setting in the novel. For each:
  - name: canonical spelling, always used exactly
  - description: layout, notable features, spatial details
  - atmosphere: sensory qualities (lighting, sounds, smells) to maintain consistent mood
  Without this, the AI will describe the same location differently every chapter.

"factions": (array of objects with keys: name, description, goals, members)
  All groups, organisations, or political bodies relevant to the plot.
  - goals: what the faction WANTS — drives conflict and alliance in scenes
  - members: named characters affiliated with this faction
  Faction data is injected into scenes involving political or group conflict.

"magicTechRules": (string)
  If this is a fantasy or sci-fi novel: the COMPLETE ruleset for magic/technology systems.
  Include: activation requirements, costs/limitations, failure conditions, who has access.
  This is the most frequently violated section by LLMs — be exceptionally precise.
  If not applicable, write "N/A — realistic fiction".

"terminology": (object where keys are terms and values are definitions)
  All world-specific nouns, invented words, titles, currencies, or place-names.
  The AI looks up this glossary to ensure consistent capitalisation and spelling.
  Example: { "Aethermancer": "A practitioner of aether-based magic", "The Conclave": "The ruling council" }

"namingConventions": (string)
  Rules governing how characters, places, and organisations are named in this world.
  Example: "Elven names use soft consonants and end in vowels. Human names are Germanic monosyllabic.
  Faction names are always The + [abstract noun]. Cities are named after their founding family."
  Without this, the AI will invent names that clash with established naming patterns.
`;

  const response = await client.chat.completions.create({
    model: MODEL,
    // response_format json_object enforces that the entire response is valid JSON.
    // This eliminates the need for error-prone regex extraction from prose responses.
    response_format: { type: 'json_object' },
    temperature: 0.3, // Low temperature = high factual consistency, less hallucination
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  });

  const raw = response.choices[0]?.message?.content;
  if (!raw) throw new Error('OpenAI returned an empty response for Story Bible generation');

  try {
    return JSON.parse(raw) as StoryBibleOutput;
  } catch {
    throw new Error(`Story Bible JSON parse failed. Raw response: ${raw.slice(0, 300)}...`);
  }
}

// ─── generateCharacterBible ────────────────────────────────────────────────────

/**
 * For each major character mentioned in the outline, fires a targeted extraction
 * prompt to build a complete 14-field Character Bible entry.
 *
 * Strategy: We pass both the raw outline AND the already-extracted Story Bible
 * as context. This is critical because:
 *   - The outline names the characters but may not specify all their traits.
 *   - The Story Bible has faction membership and world context that defines
 *     character motivations (e.g. a character's "goals" derive from their faction).
 *   - The AI can cross-reference both to produce richer, more consistent profiles.
 *
 * Each character is extracted in a SEPARATE API call to:
 *   - Avoid token-limit collisions with many characters in one prompt.
 *   - Allow parallel extraction (Promise.all).
 *   - Give the model full context-window focus on one character at a time,
 *     which produces noticeably higher-quality individual profiles.
 */
export async function generateCharacterBible(
  project: {
    title: string;
    genre: string;
    tone: string;
    summary: string;
  },
  storyBible: StoryBibleOutput,
  characterNames: string[]
): Promise<CharacterBibleEntry[]> {
  if (!characterNames.length) return [];

  const client = getClient();

  // ── CHARACTER EXTRACTION SYSTEM PROMPT ────────────────────────────────────
  // We tell the model it's a "character psychologist" not just a summariser.
  // This framing causes it to infer motivations and flaws from narrative evidence
  // rather than just restating facts — which produces richer character depth.
  const systemPrompt = `You are an expert character psychologist and narrative consultant for ${project.genre} fiction.
Your role is to analyse a novel outline and extract a deep, psychologically coherent character profile.
You MUST respond with valid JSON only — a single JSON object, no markdown or prose.
The profile you create will be injected directly into future AI writing prompts to maintain
character consistency. Every field must be specific and grounded in the source material.
Infer unstated traits logically from the character's situation, role, and relationships.`;

  // Extract all characters in parallel — each gets its own focused API call
  const extractions = await Promise.all(
    characterNames.map(async (charName) => {
      // ── PER-CHARACTER USER PROMPT ────────────────────────────────────────
      // We structure this in distinct labelled sections because:
      //   1. "physicalDescription" separate from "personality" prevents the model
      //      conflating the two (a common failure mode).
      //   2. "voicePatterns" is explicitly requested because without it, the LLM
      //      writes all characters with the same narrative voice.
      //   3. "secrets" is withheld from reader-facing chapter prompts but stored
      //      here so the AI can reason about a character's hidden motivations
      //      when determining HOW they act (not what they say).
      //   4. "characterArc" must reference story milestones so the chapter planner
      //      can track whether the character is pre-turn or post-turn in any scene.
      const userPrompt = `
Extract a complete character profile for: "${charName}"

NOVEL CONTEXT:
Title: "${project.title}" | Genre: ${project.genre} | Tone: ${project.tone}

STORY BIBLE SUMMARY:
- World rules: ${storyBible.worldRules.slice(0, 500)}
- Factions: ${storyBible.factions.map(f => `${f.name} (${f.goals})`).join('; ')}
- Timeline summary: ${storyBible.timeline.slice(0, 400)}

OUTLINE:
${project.summary}

---

Produce a JSON object for "${charName}" with these EXACT keys:

"name": Canonical spelling used throughout the novel.

"age": Age or age range (e.g. "mid-30s", "ancient, appears 40").

"physicalDescription": Detailed and specific — height, build, hair, eyes, distinguishing marks,
  typical clothing. IMPORTANT: This will be injected into every scene involving this character
  to prevent physical inconsistencies. Be precise enough that an artist could draw them.

"personality": Core personality traits and how they manifest in behaviour under pressure.
  Include how they treat subordinates vs authority figures — this drives realistic dialogue.

"voicePatterns": How this character SPEAKS. Sentence length (short/long), vocabulary level,
  speech quirks, favourite phrases, accent markers, use of humour or sarcasm.
  Example: "Speaks in clipped, declarative sentences. Never uses contractions. Pauses before
  answering to show deliberation. Uses military metaphors when giving instructions."
  This is the single most impactful field for dialogue authenticity.

"strengths": Array of 3–6 specific strengths that are plot-relevant.

"flaws": Array of 3–6 specific flaws that create conflict or failure moments.

"fears": Array of 2–4 deep fears that drive avoidance behaviour or can be exploited by antagonists.

"goals": Array of 2–4 goals ordered from immediate to long-term. Goals should create tension
  with at least one other character's goals when possible.

"motivations": The underlying WHY behind all their goals and actions. This is NOT the goal itself
  but the emotional or ideological engine driving them. 1–2 paragraphs.

"secrets": Information the character conceals from other characters. Include from whom it is
  hidden and what would happen if revealed. IMPORTANT: This field is NOT sent to the LLM during
  public chapter generation — it is used only to infer how the character BEHAVES when secrets are at risk.

"relationships": Object where each key is another character's name and the value describes
  the relationship dynamic, power balance, and unresolved tension.

"backstory": Pre-novel history relevant to current motivations and relationships. Focus on
  formative events that explain present-day behaviour — not a biography of unrelated facts.

"characterArc": The emotional/moral journey across the novel. Structure as:
  "At the start: [state]. The turning point: [event]. By the end: [transformation]."
  Reference specific story milestones from the timeline when possible.
`;

      const response = await client.chat.completions.create({
        model: MODEL,
        response_format: { type: 'json_object' },
        temperature: 0.4, // Slightly higher than world bible — character nuance benefits from mild creativity
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      });

      const raw = response.choices[0]?.message?.content;
      if (!raw) throw new Error(`OpenAI returned empty response for character: ${charName}`);

      try {
        return JSON.parse(raw) as CharacterBibleEntry;
      } catch {
        // If JSON parse fails, return a minimal fallback rather than crashing the whole batch
        console.error(`Character parse failed for ${charName}:`, raw.slice(0, 200));
        return {
          name: charName,
          age: 'Unknown',
          physicalDescription: 'Not extracted',
          personality: raw.slice(0, 500), // Save raw response in personality as fallback
          voicePatterns: '',
          strengths: [],
          flaws: [],
          fears: [],
          goals: [],
          motivations: '',
          secrets: '',
          relationships: {},
          backstory: '',
          characterArc: '',
        } as CharacterBibleEntry;
      }
    })
  );

  return extractions;
}

// ─── extractCharacterNames ────────────────────────────────────────────────────

/**
 * Quick lightweight call to extract character names from the outline.
 * Using a separate small call for this avoids polluting the full Story Bible
 * prompt with name-extraction logic and is much faster/cheaper.
 */
export async function extractCharacterNames(outline: string): Promise<string[]> {
  const client = getClient();

  const response = await client.chat.completions.create({
    model: MODEL,
    response_format: { type: 'json_object' },
    temperature: 0,
    messages: [
      {
        role: 'system',
        content: 'Extract all named characters from the novel outline. Return JSON with key "characters" containing an array of name strings. Include only proper character names, not titles or generic roles.',
      },
      {
        role: 'user',
        content: `Extract character names from this outline:\n\n${outline}`,
      },
    ],
  });

  const raw = response.choices[0]?.message?.content || '{"characters":[]}';
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed.characters) ? parsed.characters : [];
  } catch {
    return [];
  }
}
