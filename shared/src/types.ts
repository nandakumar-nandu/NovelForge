export interface Character {
  id: string;
  name: string;
  role: 'protagonist' | 'antagonist' | 'supporting' | 'other';
  description: string;
  appearance?: string;
  backstory?: string;
}

export interface Location {
  id: string;
  name: string;
  description: string;
}

export interface LoreItem {
  id: string;
  title: string;
  content: string;
}

export interface StoryBible {
  characters: Character[];
  locations: Location[];
  lore: LoreItem[];
  styleGuide?: string;
}

export interface Chapter {
  id: string;
  projectId: string;
  number: number;
  title: string;
  outline: string;
  content: string;
  status: 'draft' | 'outlining' | 'generating' | 'completed' | 'failed';
  wordCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  title: string;
  genre: string;
  targetWordCount: number;
  summary?: string;
  storyBible: StoryBible;
  chapters: Chapter[];
  createdAt: string;
  updatedAt: string;
}

export interface JobStatus {
  jobId: string;
  chapterId: string;
  projectId: string;
  status: 'waiting' | 'active' | 'completed' | 'failed';
  progress: number;
  error?: string;
  result?: string;
}
