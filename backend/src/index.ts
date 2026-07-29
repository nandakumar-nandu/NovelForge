import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectMongoDB, connectRedis, getDbStatus, getRedisOptions } from './config/db';
import jwt from 'jsonwebtoken';
import { User } from './models/User';
import { authenticateToken, AuthRequest } from './middleware/auth';
import { ProjectModel } from './models/Project';
import {
  generateStoryBible,
  generateCharacterBible,
  extractCharacterNames,
} from './services/bibleService';
import {
  generatePlotStructure,
  generateChapterOutlines,
} from './services/plotService';
import { createServer } from 'http';
import { Server, Socket } from 'socket.io';
import { QueueEvents } from 'bullmq';
import { novelQueue } from './queues/novelQueue';
import './workers/novelWorker'; // starts worker process

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PATCH'],
  }
});

// Broadcast BullMQ progress to Socket.io clients
// Use a plain object connection config to avoid ioredis version mismatches.
const queueEvents = new QueueEvents('novel-generation', {
  connection: getRedisOptions()
});

queueEvents.on('progress', ({ jobId, data }) => {
  console.log(`[QueueEvents] Job ${jobId} progress: ${data}%`);
  io.emit('job-progress', { jobId, progress: data });
});

queueEvents.on('completed', ({ jobId }) => {
  console.log(`[QueueEvents] Job ${jobId} completed successfully`);
  io.emit('job-completed', { jobId });
});

queueEvents.on('failed', ({ jobId, failedReason }) => {
  console.error(`[QueueEvents] Job ${jobId} failed: ${failedReason}`);
  io.emit('job-failed', { jobId, error: failedReason });
});

// docx npm library API usage:
// We use Document, Packer, Paragraph, TextRun, HeadingLevel to construct the docx file.
// The Document holds sections, which hold children (paragraphs).
import { Document, Packer, Paragraph, TextRun, HeadingLevel, PageBreak } from 'docx';

io.on('connection', (socket: Socket) => {
  console.log(`[Socket.io] Client connected: ${socket.id}`);
  
  // Socket event: pause-job
  // Triggered when user clicks 'Pause' in the real-time dashboard.
  socket.on('pause-job', async ({ jobId }: { jobId: string }) => {
    console.log(`[Socket.io] Pausing job: ${jobId}`);
    try {
      await novelQueue.pause();
      io.emit('job-paused', { jobId });
    } catch (err) {
      console.error(err);
    }
  });

  // Socket event: resume-job
  // Triggered when user clicks 'Resume' in the real-time dashboard.
  socket.on('resume-job', async ({ jobId }: { jobId: string }) => {
    console.log(`[Socket.io] Resuming job: ${jobId}`);
    try {
      await novelQueue.resume();
      io.emit('job-resumed', { jobId });
    } catch (err) {
      console.error(err);
    }
  });

  // Socket event: stop-job
  // Triggered when user clicks 'Stop' in the dashboard to halt generation.
  socket.on('stop-job', async ({ jobId }: { jobId: string }) => {
    console.log(`[Socket.io] Stopping job: ${jobId}`);
    try {
      // In BullMQ, to stop we can remove the active jobs or just pause. 
      // For simplicity, we just emit stopped so frontend can cancel it.
      const job = await novelQueue.getJob(jobId);
      if (job) await job.remove();
      io.emit('job-stopped', { jobId });
    } catch (err) {
      console.error(err);
    }
  });

  socket.on('disconnect', () => {
    console.log(`[Socket.io] Client disconnected: ${socket.id}`);
  });
});

app.use(cors());
app.use(express.json());

// Normalize /api prefix so all endpoints match whether requested with or without /api
app.use((req, _res, next) => {
  if (req.url.startsWith('/api/')) {
    req.url = req.url.replace(/^\/api/, '');
  }
  next();
});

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


const handleRegister = async (req: express.Request, res: express.Response) => {
  try {
    const { email, password } = req.body;
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ error: 'Email in use' });

    // Safely drop legacy MongoDB Atlas index if it exists
    User.collection.dropIndex('username_1').catch(() => {});

    const user = new User({ email, password });
    await user.save();
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET || 'supersecret');
    res.json({ token, user: { email: user.email, maxSpendLimit: user.maxSpendLimit } });
  } catch (error: any) { 
    if (error.code === 11000 && error.message.includes('username')) {
      try {
        await User.collection.dropIndex('username_1');
        const user = new User({ email: req.body.email, password: req.body.password });
        await user.save();
        const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET || 'supersecret');
        return res.json({ token, user: { email: user.email, maxSpendLimit: user.maxSpendLimit } });
      } catch (e: any) {
        return res.status(500).json({ error: e.message });
      }
    }
    res.status(500).json({ error: error.message }); 
  }
};

const handleLogin = async (req: express.Request, res: express.Response) => {
  try {
    const { email, password } = req.body;
    const user: any = await User.findOne({ email });
    if (!user) return res.status(400).json({ error: 'Invalid credentials' });
    const isMatch = await user.comparePassword(password);
    if (!isMatch) return res.status(400).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET || 'supersecret');
    res.json({ token, user: { email: user.email, openaiKey: user.openaiKey, maxSpendLimit: user.maxSpendLimit, currentSpend: user.currentSpend } });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
};

app.post('/auth/register', handleRegister);
app.post('/api/auth/register', handleRegister);

app.post('/auth/login', handleLogin);
app.post('/api/auth/login', handleLogin);

app.get('/user/settings', authenticateToken, async (req: AuthRequest, res: express.Response) => {
  try {
    const user = await User.findById((req as any).userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ email: user.email, openaiKey: user.openaiKey, maxSpendLimit: user.maxSpendLimit, currentSpend: user.currentSpend });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

app.patch('/user/settings', authenticateToken, async (req: AuthRequest, res: express.Response) => {
  try {
    const user = await User.findById((req as any).userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (req.body.openaiKey !== undefined) user.openaiKey = req.body.openaiKey;
    if (req.body.maxSpendLimit !== undefined) user.maxSpendLimit = req.body.maxSpendLimit;
    await user.save();
    res.json({ success: true, user: { email: user.email, openaiKey: user.openaiKey, maxSpendLimit: user.maxSpendLimit, currentSpend: user.currentSpend } });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

// Projects API Endpoint - List projects
app.get('/projects', authenticateToken, async (req: AuthRequest, res: express.Response) => {
  try {
    const projects = await ProjectModel.find({ userId: (req as any).userId }).sort({ createdAt: -1 });
    res.json(projects);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Projects API Endpoint - Create project
app.post('/projects', authenticateToken, async (req: AuthRequest, res: express.Response) => {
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
      userId: (req as any).userId,
      title,
      genre,
      targetAudience: targetAudience || 'General Audience',
      tone: tone || 'Neutral',
      summary,
      targetWordCount,
      chapterCount,
      stylePreferences: stylePreferences || '',
      storyBible: {
        characters: [],
        locations: [],
        lore: [],
        styleGuide: stylePreferences || '',
        worldRules: '',
        history: '',
        timeline: '',
        magicTechRules: '',
        namingConventions: '',
        factions: [],
        terminology: {},
      },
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
    const project = await ProjectModel.findOne({ id: req.params.id, userId: (req as any).userId });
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
      age: char.age,
      strengths: char.strengths,
      flaws: char.flaws,
      fears: char.fears,
      goals: char.goals,
      motivations: char.motivations,
      secrets: char.secrets,
    }));

    // Persist the generated Bible back to MongoDB
    project.storyBible = {
      characters: characterEntries,
      locations: locationEntries,
      lore: loreEntries,
      styleGuide: `${storyBibleData.worldRules}\n\n---\n\n${storyBibleData.magicTechRules}\n\n---\n\nNaming: ${storyBibleData.namingConventions}`,
      worldRules: storyBibleData.worldRules,
      history: storyBibleData.history,
      timeline: storyBibleData.timeline,
      magicTechRules: storyBibleData.magicTechRules,
      namingConventions: storyBibleData.namingConventions,
      factions: storyBibleData.factions,
      terminology: storyBibleData.terminology,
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

// POST /projects/:id/generate-plot
// Orchestrates plot generation and detailed chapter outline blueprints.
app.post('/projects/:id/generate-plot', async (req, res) => {
  try {
    const project = await ProjectModel.findOne({ id: req.params.id, userId: (req as any).userId });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    if (!process.env.OPENAI_API_KEY) {
      return res.status(400).json({ error: 'OPENAI_API_KEY is not set in environment variables' });
    }

    console.log(`[Plot] Starting plot generation for project: ${project.title}`);

    // Phase 1: Generate the high-level Plot Structure
    const plotStructure = await generatePlotStructure(
      {
        title: project.title,
        genre: project.genre,
        tone: project.tone,
        summary: project.summary,
        stylePreferences: project.stylePreferences,
      },
      project.storyBible,
      project.storyBible.characters
    );

    console.log(`[Plot] Plot structure generated. Generating detailed chapter outlines...`);

    // Phase 2: Generate detailed chapter outlines
    const chapterOutlines = await generateChapterOutlines(
      {
        title: project.title,
        genre: project.genre,
        tone: project.tone,
        summary: project.summary,
        targetWordCount: project.targetWordCount,
        chapterCount: project.chapterCount,
        stylePreferences: project.stylePreferences,
        storyBible: project.storyBible,
      },
      plotStructure
    );

    console.log(`[Plot] Chapter outlines generated. Mapping to MongoDB...`);

    // Map the returned chapter outlines to existing chapter slots in the project
    const updatedChapters = project.chapters.map((ch: any, idx: number) => {
      // Find matching outline or fallback to index matching
      const outline = chapterOutlines.find(o => o.number === ch.number) || chapterOutlines[idx];
      if (!outline) return ch;

      return {
        ...ch.toObject(),
        title: outline.title || ch.title,
        outline: {
          chapterNumber: ch.number,
          title: outline.title || ch.title,
          synopsis: outline.purpose || ch.outline.synopsis,
          povCharacter: outline.POV || ch.outline.povCharacter,
          keyEvents: outline.events || ch.outline.keyEvents,
          bibleAssetsToHydrate: ch.outline.bibleAssetsToHydrate || { characters: [], locations: [], lore: [] },
          status: 'pending' as const,
          location: outline.location,
          purpose: outline.purpose,
          conflict: outline.conflict,
          characterDevelopment: outline.characterDevelopment,
          informationRevealed: outline.informationRevealed,
          closingHook: outline.closingHook,
          targetWordCount: outline.targetWordCount,
          continuityFactsNeeded: outline.continuityFactsNeeded,
        },
        status: 'outlining' as const, // shift to outlining status
        updatedAt: new Date().toISOString(),
      };
    });

    project.plot = plotStructure;
    project.chapters = updatedChapters as any;
    project.updatedAt = new Date().toISOString();

    await project.save();

    console.log(`[Plot] Plot and chapter outlines successfully saved for project: ${project.title}`);
    res.json({
      success: true,
      message: 'Plot structure and detailed chapter outlines generated successfully',
      project,
    });
  } catch (error: any) {
    console.error('[Plot] Generation error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// PATCH /projects/:id/bible
// Allows the user to save manual edits to the Story Bible from the frontend editor.
app.patch('/projects/:id/bible', authenticateToken, async (req: AuthRequest, res: express.Response) => {
  try {
    const project = await ProjectModel.findOne({ id: req.params.id, userId: (req as any).userId });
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

// POST /projects/:id/generate-novel
// Enqueues the background job for chapter-by-chapter generation.
// Accepts optional `enableReviewPass` (boolean, default true) in the request body.
// When true, each chapter goes through a critic/revision pass before being saved.
app.post('/projects/:id/generate-novel', authenticateToken, async (req: AuthRequest, res: express.Response) => {
  try {
    const project = await ProjectModel.findOne({ id: req.params.id, userId: (req as any).userId });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    if (!project.plot) {
      return res.status(400).json({ error: 'Generate a plot structure first before writing the novel' });
    }

    // enableReviewPass defaults to true if not provided — the safer default
    const enableReviewPass = req.body.enableReviewPass !== false;

    console.log(
      `[Queue] Adding novel job to queue for project: ${project.title} ` +
      `| Review pass: ${enableReviewPass ? 'ON' : 'OFF'}`
    );

    // Queue the novel writing background job.
    // We pass enableReviewPass into job.data so the worker can honour the user's choice.
    const job = await novelQueue.add(
      `novel-job-${project.id}`,
      { projectId: project.id, enableReviewPass },
      { jobId: project.id } // jobId = project.id prevents duplicate jobs for the same project
    );

    project.status = 'writing';
    project.updatedAt = new Date().toISOString();
    await project.save();

    res.status(202).json({
      success: true,
      message: `Novel generation job queued (review pass: ${enableReviewPass ? 'on' : 'off'})`,
      jobId: job.id,
      enableReviewPass,
      project,
    });
  } catch (error: any) {
    console.error('[Queue] Error queuing job:', error.message);
    res.status(500).json({ error: error.message });
  }
});


// PATCH /projects/:id/chapters/:chapterId
// Update a chapter's content manually via the frontend editor
app.patch('/projects/:id/chapters/:chapterId', authenticateToken, async (req: AuthRequest, res: express.Response) => {
  try {
    const project = await ProjectModel.findOne({ id: req.params.id, userId: (req as any).userId });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const chapter = project.chapters.find((c: any) => c.id === req.params.chapterId);
    if (!chapter) return res.status(404).json({ error: 'Chapter not found' });

    const { content } = req.body;
    if (typeof content !== 'string') return res.status(400).json({ error: 'content is required' });

    // Store original content if this is the first edit
    if (!chapter.originalContent) {
      chapter.originalContent = chapter.content;
    }

    chapter.content = content;
    chapter.wordCount = content.split(/\s+/).filter(Boolean).length;
    project.updatedAt = new Date().toISOString();

    await project.save();
    res.json({ success: true, project });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /projects/:id/chapters/:chapterId/regenerate
// Enqueues the background job for regenerating ONE specific chapter
app.post('/projects/:id/chapters/:chapterId/regenerate', authenticateToken, async (req: AuthRequest, res: express.Response) => {
  try {
    const project = await ProjectModel.findOne({ id: req.params.id, userId: (req as any).userId });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const chapter = project.chapters.find((c: any) => c.id === req.params.chapterId);
    if (!chapter) return res.status(404).json({ error: 'Chapter not found' });

    console.log(`[Queue] Adding novel job to regenerate chapter ${chapter.number} for project: ${project.title}`);

    chapter.status = 'generating';
    project.status = 'writing';
    await project.save();

    // Queue the novel writing background job passing chapterId
    const job = await novelQueue.add(
      `novel-job-${project.id}-${chapter.id}`,
      { projectId: project.id, chapterId: chapter.id },
      { jobId: `regen-${project.id}-${chapter.id}` } 
    );

    res.status(202).json({
      success: true,
      message: 'Chapter regeneration job successfully queued',
      jobId: job.id,
      project,
    });
  } catch (error: any) {
    console.error('[Queue] Error queuing job:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// GET /projects/:id/export?format=docx|txt
// Exports the compiled novel into a single document file.
app.get('/projects/:id/export', authenticateToken, async (req: AuthRequest, res: express.Response) => {
  try {
    const project = await ProjectModel.findOne({ id: req.params.id, userId: (req as any).userId });
    if (!project) return res.status(404).json({ error: 'Project not found' });
    
    const format = req.query.format || 'txt';
    
    if (format === 'docx') {
      // Create title page, copyright placeholder, table of contents, and chapters.
      const children: any[] = [];
      
      // Title Page
      children.push(new Paragraph({ text: project.title, heading: HeadingLevel.TITLE, pageBreakBefore: false }));
      children.push(new Paragraph({ text: `Genre: ${project.genre}` }));
      children.push(new Paragraph({ text: `\n\n© ${new Date().getFullYear()} NovelForge\nAll rights reserved.\n`, pageBreakBefore: false }));
      
      // We could add a TOC here if needed, but keeping it simple for docx:
      // Docx handles TOC natively, but we'll just add chapter headings with page breaks.
      
      for (const chapter of project.chapters) {
        if (!chapter.content) continue;
        
        children.push(new Paragraph({
          text: chapter.title,
          heading: HeadingLevel.HEADING_1,
          pageBreakBefore: true,
        }));
        
        // Clean paragraph formatting: split by double newline
        const paragraphs = chapter.content.split(/\n\s*\n/);
        for (const p of paragraphs) {
          if (p.trim()) {
            children.push(new Paragraph({
              children: [new TextRun(p.trim())],
            }));
          }
        }
      }
      
      const doc = new Document({
        sections: [{
          properties: {},
          children: children,
        }]
      });
      
      const b64string = await Packer.toBase64String(doc);
      const buffer = Buffer.from(b64string, 'base64');
      
      res.setHeader('Content-Disposition', `attachment; filename="${project.title.replace(/\s+/g, '_')}.docx"`);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      return res.send(buffer);
    }
    
    // Default to plain text
    let textContent = `${project.title}\n\n`;
    for (const chapter of project.chapters) {
      if (!chapter.content) continue;
      textContent += `\n\n--- ${chapter.title} ---\n\n`;
      textContent += chapter.content;
    }
    
    res.setHeader('Content-Disposition', `attachment; filename="${project.title.replace(/\s+/g, '_')}.txt"`);
    res.setHeader('Content-Type', 'text/plain');
    res.send(textContent);
  } catch (error: any) {
    console.error('[Export] Error exporting novel:', error.message);
    res.status(500).json({ error: error.message });
  }
});

async function startServer() {
  console.log('🔄 Connecting to MongoDB and Redis...');
  connectMongoDB().catch((err) => {
    console.error('❌ MongoDB async connection failed:', err.message || err);
  });
  connectRedis();

  httpServer.on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`❌ [Server] Port ${PORT} is already in use by a previous Node process.`);
      console.error(`👉 Close your previous terminal window or run 'npx kill-port ${PORT}' to free port ${PORT}.`);
      process.exit(1);
    } else {
      console.error('❌ Server socket error:', err);
    }
  });

  httpServer.listen(PORT, () => {
    console.log(`🚀 [Server] NovelForge API active on http://localhost:${PORT}`);
    console.log(`🩺 [Health] Check status at http://localhost:${PORT}/health`);
  });
}

startServer().catch((error) => {
  console.error('❌ Server startup failed:', error);
});
export default app;
