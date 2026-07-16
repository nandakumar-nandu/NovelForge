import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectMongoDB, connectRedis, getDbStatus } from './config/db';
import { ProjectModel } from './models/Project';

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
