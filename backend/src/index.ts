import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectMongoDB, connectRedis, getDbStatus } from './config/db';
import { ProjectModel } from './models/Project';
import {
  generateStoryBible,
  generateCharacterBible,
  extractCharacterNames,
} from './services/bibleService';


dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Basic GET /health endpoint
app.get('/health', (req, res) => {
  const dbStatus = getDbStatus();
  
  // We consider it healthy if we can serve API requests, but degraded if MongoDB or Redis is down.
  const isDegraded = !dbStatus.mongodb.connected || !dbStatus.redis.connected;
  
  res.status(isDegraded ? 200 : 200).json({
    status: isDegraded ? 'DEGRADED' : 'OK',
    timestamp: new Date().toISOString(),
    services: {
      backend: 'OK',
      ...dbStatus
    }
  });
});

// Projects API Endpoint - List projects
app.get('/projects', async (req, res) => {
  try {
    const projects = await ProjectModel.find().sort({ createdAt: -1 });
    res.json(projects);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Projects API Endpoint - Create project
app.post('/projects', async (req, res) => {
  try {
    const { title, genre, targetAudience, tone, summary, targetWordCount, chapterCount, stylePreferences } = req.body;
    
    if (!title || !genre || !summary || !targetWordCount || !chapterCount) {
      return res.status(400).json({ error: 'Missing required project creation parameters' });
    }

    const projectId = `proj-${Date.now()}`;
    const chapters = [];
    
    // Auto-generate empty chapter slots based on count
    for (let i = 1; i <= chapterCount; i++) {
      chapters.push({
        id: `ch-${Date.now()}-${i}`,
        projectId,
        number: i,
        title: `Chapter ${i}: Scene Draft`,
        outline: {
          chapterNumber: i,
          title: `Chapter ${i}: Scene Draft`,
          synopsis: `AI blueprint draft for Chapter ${i}. Edit to add specific narrative arcs.`,
          povCharacter: 'Protagonist',
          keyEvents: [`Scene 1: Introduction of chapter goals.`],
          bibleAssetsToHydrate: { characters: [], locations: [], lore: [] },
          status: 'pending' as const
        },
        content: '',
        status: 'draft' as const,
        wordCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }

    const projectData = {
      id: projectId,
      title,
      genre,
      targetAudience: targetAudience || 'General Audience',
      tone: tone || 'Neutral',
      summary,
      targetWordCount,
      chapterCount,
      stylePreferences: stylePreferences || '',
      storyBible: { characters: [], locations: [], lore: [], styleGuide: stylePreferences || '' },
      chapters,
      continuityLedger: { entries: [] },
      jobs: [],
      status: 'planning' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const newProject = new ProjectModel(projectData);
    await newProject.save();
    
    res.status(201).json(newProject);
  } catch (error: any) {
    console.error('Error creating project:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /projects/:id/generate-bible
// Orchestrates the full two-phase Bible generation pipeline:
//   Phase 1 — Extract the structured world document (Story Bible)
//   Phase 2 — Extract individual character profiles (Character Bible)
// Both phases call OpenAI and results are persisted to MongoDB.
app.post('/projects/:id/generate-bible', async (req, res) => {
  try {
    const project = await ProjectModel.findOne({ id: req.params.id });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    if (!process.env.OPENAI_API_KEY) {
      return res.status(400).json({ error: 'OPENAI_API_KEY is not set in environment variables' });
    }

    console.log(`[Bible] Starting Story Bible generation for project: ${project.title}`);

    // Phase 1: Generate the world/lore Story Bible
    const storyBibleData = await generateStoryBible({
      title: project.title,
      genre: project.genre,
      tone: project.tone,
      summary: project.summary,
      targetAudience: project.targetAudience,
      stylePreferences: project.stylePreferences,
    });

    console.log(`[Bible] Story Bible generated. Extracting character names...`);

    // Phase 2a: Extract character names from the outline
    const characterNames = await extractCharacterNames(project.summary);
    console.log(`[Bible] Found ${characterNames.length} characters: ${characterNames.join(', ')}`);

    // Phase 2b: Generate a Character Bible entry for each named character
    const characterProfiles = await generateCharacterBible(
      {
        title: project.title,
        genre: project.genre,
        tone: project.tone,
        summary: project.summary,
      },
      storyBibleData,
      characterNames
    );

    // Build lore entries from terminology
    const loreEntries = Object.entries(storyBibleData.terminology || {}).map(
      ([term, definition], i) => ({
        id: `lore-${Date.now()}-${i}`,
        title: term,
        content: definition as string,
      })
    );

    // Build location entries
    const locationEntries = (storyBibleData.locations || []).map((loc, i) => ({
      id: `loc-${Date.now()}-${i}`,
      name: loc.name,
      description: `${loc.description}\n\nAtmosphere: ${loc.atmosphere}`,
      loreContext: '',
    }));

    // Build character entries from Character Bible profiles
    const characterEntries = characterProfiles.map((char, i) => ({
      id: `char-${Date.now()}-${i}`,
      name: char.name,
      role: 'supporting' as const, // default; user can edit in the UI
      description: char.personality,
      appearance: char.physicalDescription,
      backstory: char.backstory,
      personality: char.voicePatterns,
      keyRelationships: JSON.stringify(char.relationships),
      arcOverview: char.characterArc,
      continuityNotes: `Goals: ${char.goals.join(', ')}. Fears: ${char.fears.join(', ')}.`,
    }));

    // Persist the generated Bible back to MongoDB
    project.storyBible = {
      characters: characterEntries,
      locations: locationEntries,
      lore: loreEntries,
      styleGuide: `${storyBibleData.worldRules}\n\n---\n\n${storyBibleData.magicTechRules}\n\n---\n\nNaming: ${storyBibleData.namingConventions}`,
    };
    project.updatedAt = new Date().toISOString();

    // Also store the raw generated data as extended metadata on the document
    (project as any).generatedBible = {
      storyBible: storyBibleData,
      characters: characterProfiles,
      generatedAt: new Date().toISOString(),
    };

    await project.save();

    console.log(`[Bible] Bible saved to MongoDB for project: ${project.title}`);
    res.json({
      success: true,
      message: `Story Bible and ${characterProfiles.length} Character Bible entries generated`,
      project,
    });
  } catch (error: any) {
    console.error('[Bible] Generation error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// PATCH /projects/:id/bible
// Allows the user to save manual edits to the Story Bible from the frontend editor.
app.patch('/projects/:id/bible', async (req, res) => {
  try {
    const project = await ProjectModel.findOne({ id: req.params.id });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const { storyBible } = req.body;
    if (!storyBible) return res.status(400).json({ error: 'storyBible field is required' });

    project.storyBible = storyBible;
    project.updatedAt = new Date().toISOString();
    await project.save();

    res.json({ success: true, project });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

async function startServer() {
  console.log('Connecting to databases in background...');
  connectMongoDB().catch((err) => {
    console.error('MongoDB async connection failed:', err);
  });
  connectRedis();

  app.listen(PORT, () => {
    console.log(`[NovelForge Server] Listening on port ${PORT}`);
    console.log(`Health check available at http://localhost:${PORT}/health`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
});
export default app;
