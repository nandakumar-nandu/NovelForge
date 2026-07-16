import mongoose, { Schema, Document } from 'mongoose';
import { Project as IProject } from 'shared';

const CharacterBibleSchema = new Schema({
  id: { type: String, required: true },
  name: { type: String, required: true },
  role: { type: String, enum: ['protagonist', 'antagonist', 'supporting', 'other'], required: true },
  description: { type: String, required: true },
  appearance: { type: String },
  backstory: { type: String },
  personality: { type: String },
  keyRelationships: { type: String },
  arcOverview: { type: String },
  continuityNotes: { type: String }
});

const LocationBibleSchema = new Schema({
  id: { type: String, required: true },
  name: { type: String, required: true },
  description: { type: String, required: true },
  loreContext: { type: String }
});

const LoreBibleSchema = new Schema({
  id: { type: String, required: true },
  title: { type: String, required: true },
  content: { type: String, required: true }
});

const StoryBibleSchema = new Schema({
  characters: [CharacterBibleSchema],
  locations: [LocationBibleSchema],
  lore: [LoreBibleSchema],
  styleGuide: { type: String }
});

const ChapterOutlineSchema = new Schema({
  chapterNumber: { type: Number, required: true },
  title: { type: String, required: true },
  synopsis: { type: String, required: true },
  povCharacter: { type: String },
  keyEvents: [{ type: String }],
  bibleAssetsToHydrate: {
    characters: [{ type: String }],
    locations: [{ type: String }],
    lore: [{ type: String }]
  },
  status: { type: String, enum: ['pending', 'drafted', 'approved'], default: 'pending' }
});

const ChapterSchema = new Schema({
  id: { type: String, required: true },
  projectId: { type: String, required: true },
  number: { type: Number, required: true },
  title: { type: String, required: true },
  outline: { type: ChapterOutlineSchema, required: true },
  content: { type: String, default: '' },
  status: { type: String, enum: ['draft', 'outlining', 'generating', 'completed', 'failed'], default: 'draft' },
  wordCount: { type: Number, default: 0 },
  createdAt: { type: String, default: () => new Date().toISOString() },
  updatedAt: { type: String, default: () => new Date().toISOString() }
});

const ContinuityEntrySchema = new Schema({
  id: { type: String, required: true },
  chapterNumber: { type: Number, required: true },
  factDetails: { type: String, required: true },
  status: { type: String, enum: ['active', 'resolved', 'retracted'], default: 'active' },
  createdAt: { type: String, default: () => new Date().toISOString() }
});

const ContinuityLedgerSchema = new Schema({
  entries: [ContinuityEntrySchema]
});

const GenerationJobSchema = new Schema({
  id: { type: String, required: true },
  chapterId: { type: String, required: true },
  status: { type: String, enum: ['waiting', 'active', 'completed', 'failed'], default: 'waiting' },
  progress: { type: Number, default: 0 },
  error: { type: String },
  result: { type: String },
  createdAt: { type: String, default: () => new Date().toISOString() },
  updatedAt: { type: String, default: () => new Date().toISOString() }
});

const ProjectSchema = new Schema<IProject & Document>({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  genre: { type: String, required: true },
  targetAudience: { type: String, required: true },
  tone: { type: String, required: true },
  summary: { type: String, required: true },
  targetWordCount: { type: Number, required: true },
  chapterCount: { type: Number, required: true },
  stylePreferences: { type: String },
  storyBible: { type: StoryBibleSchema, default: () => ({ characters: [], locations: [], lore: [], styleGuide: '' }) },
  chapters: [ChapterSchema],
  continuityLedger: { type: ContinuityLedgerSchema, default: () => ({ entries: [] }) },
  jobs: [GenerationJobSchema],
  status: { type: String, enum: ['planning', 'writing', 'editing', 'completed'], default: 'planning' },
  createdAt: { type: String, default: () => new Date().toISOString() },
  updatedAt: { type: String, default: () => new Date().toISOString() }
}, {
  timestamps: false
});

export const ProjectModel = mongoose.models.Project || mongoose.model<IProject & Document>('Project', ProjectSchema);
