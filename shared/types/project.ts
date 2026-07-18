/**
 * Represents a single character profile stored in the Story Bible.
 * Essential for keeping character traits, roles, and descriptions consistent.
 */
export interface CharacterBible {
  /** Unique ID for referencing this character in outlines and scene generations. */
  id: string;
  /** Name of the character. */
  name: string;
  /** Role in the narrative. protagonist, antagonist, supporting, etc. */
  role: 'protagonist' | 'antagonist' | 'supporting' | 'other';
  /** Short summary of who they are and their significance to the plot. */
  description: string;
  /** Physical description (e.g. hair, height, scars) used by the LLM during drafting to avoid eyes changing color. */
  appearance?: string;
  /** Historical background context so the model understands character motives and prior experiences. */
  backstory?: string;
  /** Personality traits, speech patterns, and quirks to maintain a distinct voice during dialogue generation. */
  personality?: string;
  /** Description of key relations (e.g. "Brother of Alice") to keep social dynamics consistent. */
  keyRelationships?: string;
  /** Outline of the character's development arc across the novel. */
  arcOverview?: string;
  /** Dynamic continuity logs updated by the system after chapters are written (e.g., "lost their right arm in Chapter 5"). */
  continuityNotes?: string;
  
  // New fields from Commit 3
  age?: string;
  strengths?: string[];
  flaws?: string[];
  fears?: string[];
  goals?: string[];
  motivations?: string;
  secrets?: string;
}

/**
 * Represents a location sheet stored in the Story Bible.
 * Ensures descriptions of environments, distances, and atmosphere remain consistent.
 */
export interface LocationBible {
  /** Unique ID for referencing the location in chapter scene listings. */
  id: string;
  /** Name of the setting or location (e.g., "Neo-Tokyo Central Spire"). */
  name: string;
  /** Description of the location's sensory details, architectural style, and atmosphere. */
  description: string;
  /** Historical, political, or geographical context of this setting. */
  loreContext?: string;
}

/**
 * Represents a lore, item, or magic-system entry in the Story Bible.
 * Holds worldbuilding facts that the LLM must respect.
 */
export interface LoreBible {
  /** Unique identifier for referencing this piece of lore. */
  id: string;
  /** Title or subject of the lore (e.g., "The Treaty of Obsidian", "Quantum FTL Mechanics"). */
  title: string;
  /** Detailed content, rules, history, or limits of this element. */
  content: string;
}

/**
 * The Story Bible is the central repository of truth for a project.
 * Loaded dynamically to hydrate prompts with context before generating a chapter.
 */
export interface StoryBible {
  /** Character bios, physical traits, and status trackers. */
  characters: CharacterBible[];
  /** Geographical settings and environments. */
  locations: LocationBible[];
  /** Worldbuilding rules, historical timelines, and magic/tech systems. */
  lore: LoreBible[];
  /** Style directions, vocabulary guidelines, or structural mandates. */
  styleGuide?: string;

  // New fields from Commit 3
  worldRules?: string;
  history?: string;
  timeline?: string;
  magicTechRules?: string;
  namingConventions?: string;
  factions?: Array<{ name: string; description: string; goals: string; members: string }>;
  terminology?: Record<string, string>;
}

/**
 * Schema blueprint representing a chapter before it is written.
 * Guides the LLM on what content must be covered in the draft.
 */
export interface ChapterOutline {
  /** Corresponding chapter number in the sequence. */
  chapterNumber: number;
  /** Working title of the chapter. */
  title: string;
  /** Narrative synopsis describing the main events, beats, and goals of this chapter. */
  synopsis: string;
  /** Point of view character whose perspective dictates the narration style. */
  povCharacter?: string;
  /** Key narrative milestones or bulleted events that must happen in this chapter. */
  keyEvents: string[];
  /** References to Story Bible asset IDs that should be injected into the LLM's prompt for this chapter. */
  bibleAssetsToHydrate: {
    /** Character IDs to inject. */
    characters: string[];
    /** Location IDs to inject. */
    locations: string[];
    /** Lore IDs to inject. */
    lore: string[];
  };
  /** Status tracking the planning stage of this chapter outline. */
  status: 'pending' | 'drafted' | 'approved';

  // New detailed fields from Commit 4
  location?: string;
  purpose?: string;
  conflict?: string;
  characterDevelopment?: string;
  informationRevealed?: string;
  closingHook?: string;
  targetWordCount?: number;
  continuityFactsNeeded?: string[];
}

/**
 * Represents a chapter within the manuscript.
 * Captures both the outline blueprint and the generated prose.
 */
export interface Chapter {
  /** Unique ID of this chapter. */
  id: string;
  /** Reference to the parent project ID. */
  projectId: string;
  /** Numerical order of this chapter in the manuscript. */
  number: number;
  /** Title of the chapter. */
  title: string;
  /** The narrative outline guiding this chapter's generation. */
  outline: ChapterOutline;
  /** The actual written prose/content of the chapter. Empty until generated. */
  content: string;
  /** Current state of the chapter draft in the pipeline. */
  status: 'draft' | 'outlining' | 'generating' | 'completed' | 'failed';
  /** Number of words currently written in this chapter. */
  wordCount: number;
  /** Timestamp when the chapter was created. */
  createdAt: string;
  /** Timestamp of the last revision or update. */
  updatedAt: string;
}

/**
 * A chronological entry in the Continuity Ledger.
 * Captures facts established during the writing of a chapter.
 */
export interface ContinuityEntry {
  /** Unique ID of the entry. */
  id: string;
  /** Chapter number where this fact was established. */
  chapterNumber: number;
  /** Description of the fact (e.g. "Jack lost his wedding ring", "The key card was stolen"). */
  factDetails: string;
  /** Indicates if this fact is currently active or has been resolved/retracted. */
  status: 'active' | 'resolved' | 'retracted';
  /** Timestamp of the record. */
  createdAt: string;
}

/**
 * The Continuity Ledger acts as a history log tracking changes to the story's timeline.
 * Written to by the continuity observer agent after each chapter draft is generated.
 */
export interface ContinuityLedger {
  /** List of registered facts that models must maintain consistency with. */
  entries: ContinuityEntry[];
}

/**
 * Represents a BullMQ job that handles the generation of a chapter asynchronously.
 */
export interface GenerationJob {
  /** The unique ID of the BullMQ job. */
  id: string;
  /** The ID of the chapter being written. */
  chapterId: string;
  /** Current task state in the queue. */
  status: 'waiting' | 'active' | 'completed' | 'failed';
  /** Completion percentage (0 to 100). */
  progress: number;
  /** Error message details if the generation failed. */
  error?: string;
  /** Result output preview, if completed. */
  result?: string;
  /** Timestamp when the job was added to the queue. */
  createdAt: string;
  /** Timestamp of the last progress update. */
  updatedAt: string;
}

export interface PlotStructure {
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

/**
 * Top-level manuscript container representing a novel project in NovelForge.
 */
export interface Project {
  /** Unique database ID of the project. */
  id: string;
  /** ID of the user who owns this project. */
  userId: string;
  /** Title of the novel. */
  title: string;
  /** Main genre of the book. */
  genre: string;
  /** Intended demographic (e.g., Young Adult, Adult, Middle Grade). */
  targetAudience: string;
  /** Overall mood or tone of the prose (e.g., Dark, Humorous, Melancholic, Epistolary). */
  tone: string;
  /** Global outline or premise of the book (typically 1-3 pages pasted by the user). */
  summary: string;
  /** Target word count constraint for the entire book. */
  targetWordCount: number;
  /** Target number of chapters. */
  chapterCount: number;
  /** Specific stylistic guidelines (e.g., "third person limited", "flowery description"). */
  stylePreferences?: string;
  /** The Story Bible tracking worldbuilding assets. */
  storyBible: StoryBible;
  /** The plot structure outlines. */
  plot?: PlotStructure;
  /** List of chapters comprising the manuscript. */
  chapters: Chapter[];
  /** Chronological history of established facts. */
  continuityLedger: ContinuityLedger;
  /** Jobs dispatched for this project's chapters. */
  jobs: GenerationJob[];
  /** Current state of the project. */
  status: 'planning' | 'writing' | 'editing' | 'completed';
  /** Creation timestamp. */
  createdAt: string;
  /** Last modification timestamp. */
  updatedAt: string;
}
