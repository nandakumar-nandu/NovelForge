import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  Plus, 
  LayoutDashboard, 
  Sparkles, 
  Settings, 
  Globe, 
  FileText, 
  Cpu, 
  Database, 
  Zap, 
  Search, 
  Layers, 
  TrendingUp, 
  BookMarked,
  CheckCircle,
  Loader2,
  X,
  User,
  Compass
} from 'lucide-react';

interface Project {
  id: string;
  title: string;
  genre: string;
  targetWordCount: number;
  wordCount: number;
  summary: string;
  chaptersCount: number;
  completedChapters: number;
  status: 'planning' | 'writing' | 'editing' | 'completed';
  updatedAt: string;
}

export default function App() {
  const [projects, setProjects] = useState<Project[]>([
    {
      id: '1',
      title: 'The Quantum Paradox',
      genre: 'Sci-Fi / Cyberpunk',
      targetWordCount: 80000,
      wordCount: 36200,
      summary: 'A disillusioned temporal investigator discovers an anomaly in the city\'s central artificial intelligence core, pointing to a future that has already been erased.',
      chaptersCount: 18,
      completedChapters: 8,
      status: 'writing',
      updatedAt: '10 mins ago'
    },
    {
      id: '2',
      title: 'Whispers of the Ancestors',
      genre: 'High Fantasy',
      targetWordCount: 110000,
      wordCount: 13500,
      summary: 'When the ancient world-tree begins to bleed obsidian sap, an outcast apprentice must cross the forbidden rift to wake the sleeping stones.',
      chaptersCount: 24,
      completedChapters: 3,
      status: 'planning',
      updatedAt: '2 hours ago'
    },
    {
      id: '3',
      title: 'Shadows over Blackwood',
      genre: 'Mystery / Gothic',
      targetWordCount: 75000,
      wordCount: 75000,
      summary: 'A cold-case detective is drawn to a secluded coastal estate where the inhabitants speak of a guest who arrived forty years ago and never left.',
      chaptersCount: 15,
      completedChapters: 15,
      status: 'completed',
      updatedAt: '1 day ago'
    }
  ]);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newGenre, setNewGenre] = useState('Sci-Fi');
  const [newTargetWords, setNewTargetWords] = useState(80000);
  const [newSummary, setNewSummary] = useState('');

  // Backend / Service Health States
  const [healthStatus, setHealthStatus] = useState<{
    backend: 'connected' | 'disconnected' | 'checking';
    mongodb: boolean;
    redis: boolean;
  }>({
    backend: 'checking',
    mongodb: false,
    redis: false
  });

  // Simulated queue / generation jobs
  const [jobs, setJobs] = useState([
    { id: 'job-109', project: 'The Quantum Paradox', chapter: 'Chapter 9: The Grid Collapse', progress: 42, status: 'generating' },
    { id: 'job-110', project: 'Whispers of the Ancestors', chapter: 'Chapter 4: Bleeding Bark', progress: 0, status: 'queued' }
  ]);

  // Check health on load
  useEffect(() => {
    const checkHealth = async () => {
      try {
        const res = await fetch('/api/health');
        if (res.ok) {
          const data = await res.json();
          setHealthStatus({
            backend: 'connected',
            mongodb: data.services?.mongodb?.connected ?? false,
            redis: data.services?.redis?.connected ?? false
          });
        } else {
          setHealthStatus({ backend: 'disconnected', mongodb: false, redis: false });
        }
      } catch (err) {
        setHealthStatus({ backend: 'disconnected', mongodb: false, redis: false });
      }
    };
    
    checkHealth();
    const interval = setInterval(checkHealth, 8000);
    return () => clearInterval(interval);
  }, []);

  // Job progress simulator
  useEffect(() => {
    const interval = setInterval(() => {
      setJobs(prevJobs => 
        prevJobs.map(job => {
          if (job.status === 'generating') {
            const nextProgress = job.progress + Math.floor(Math.random() * 8) + 1;
            if (nextProgress >= 100) {
              return { ...job, progress: 100, status: 'completed' as const };
            }
            return { ...job, progress: nextProgress };
          }
          if (job.status === 'queued' && Math.random() > 0.7) {
            return { ...job, status: 'generating' as const, progress: 5 };
          }
          return job;
        })
      );
    }, 2500);

    return () => clearInterval(interval);
  }, []);

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const newProject: Project = {
      id: String(projects.length + 1),
      title: newTitle,
      genre: newGenre,
      targetWordCount: Number(newTargetWords),
      wordCount: 0,
      summary: newSummary || 'No summary provided.',
      chaptersCount: 0,
      completedChapters: 0,
      status: 'planning',
      updatedAt: 'Just now'
    };

    setProjects([newProject, ...projects]);
    setIsModalOpen(false);
    
    // Clear Form
    setNewTitle('');
    setNewGenre('Sci-Fi');
    setNewTargetWords(80000);
    setNewSummary('');
  };

  return (
    <div className="flex min-h-screen bg-[#070709] text-slate-100 font-sans">
      {/* GLOWING ORBS IN BACKGROUND */}
      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-purple-900/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-violet-900/10 rounded-full blur-[150px] pointer-events-none" />

      {/* LEFT SIDEBAR */}
      <aside className="w-64 border-r border-slate-800/80 bg-[#0c0c0e]/85 backdrop-blur-md flex flex-col justify-between shrink-0 relative z-10">
        <div>
          {/* LOGO AREA */}
          <div className="p-6 border-b border-slate-800/60 flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center shadow-lg shadow-violet-900/30">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-extrabold text-lg bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400 leading-none">NovelForge</h1>
              <span className="text-[10px] text-purple-400 font-semibold tracking-widest uppercase">AI Writer Engine</span>
            </div>
          </div>

          {/* NAVIGATION */}
          <nav className="p-4 space-y-1.5">
            <span className="px-3 text-[10px] font-bold text-slate-500 tracking-wider uppercase block mb-2">Workspace</span>
            
            <a href="#" className="flex items-center space-x-3 px-3 py-2.5 rounded-lg bg-violet-950/40 text-violet-300 font-medium transition border border-violet-800/30">
              <LayoutDashboard className="w-4 h-4" />
              <span className="text-sm">Dashboard</span>
            </a>

            <a href="#" className="flex items-center space-x-3 px-3 py-2.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/30 transition">
              <BookMarked className="w-4 h-4" />
              <span className="text-sm">Story Bible</span>
            </a>

            <a href="#" className="flex items-center space-x-3 px-3 py-2.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/30 transition">
              <Layers className="w-4 h-4" />
              <span className="text-sm">Chapter Generator</span>
            </a>

            <a href="#" className="flex items-center space-x-3 px-3 py-2.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/30 transition">
              <Cpu className="w-4 h-4" />
              <span className="text-sm">Agent Workflows</span>
            </a>

            <span className="px-3 text-[10px] font-bold text-slate-500 tracking-wider uppercase block mt-6 mb-2">Output</span>

            <a href="#" className="flex items-center space-x-3 px-3 py-2.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/30 transition">
              <FileText className="w-4 h-4" />
              <span className="text-sm">Document Export</span>
            </a>

            <a href="#" className="flex items-center space-x-3 px-3 py-2.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/30 transition">
              <Settings className="w-4 h-4" />
              <span className="text-sm">Configuration</span>
            </a>
          </nav>
        </div>

        {/* CONNECTION STATUS & USER FOOTER */}
        <div className="p-4 border-t border-slate-800/60 bg-[#09090b]/80 space-y-4">
          {/* Status Widget */}
          <div className="p-3 bg-slate-950/60 border border-slate-800/60 rounded-xl space-y-2">
            <h4 className="text-[10px] font-bold text-slate-400 tracking-wider uppercase flex items-center space-x-1">
              <Globe className="w-3 h-3 text-purple-400" />
              <span>Service Health Status</span>
            </h4>
            
            <div className="space-y-1.5 text-xs text-slate-300">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">API Gateway:</span>
                <span className="flex items-center space-x-1">
                  {healthStatus.backend === 'connected' ? (
                    <>
                      <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                      <span className="text-emerald-400 font-semibold text-[11px]">Online</span>
                    </>
                  ) : healthStatus.backend === 'checking' ? (
                    <>
                      <Loader2 className="w-3 h-3 text-violet-400 animate-spin" />
                      <span className="text-violet-400 text-[11px]">Checking</span>
                    </>
                  ) : (
                    <>
                      <span className="w-1.5 h-1.5 bg-rose-500 rounded-full" />
                      <span className="text-rose-400 font-semibold text-[11px]">Offline</span>
                    </>
                  )}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-500 flex items-center space-x-1">
                  <Database className="w-2.5 h-2.5" />
                  <span>MongoDB:</span>
                </span>
                <span className="text-[11px] font-medium">
                  {healthStatus.mongodb ? (
                    <span className="text-emerald-400">Connected</span>
                  ) : (
                    <span className="text-slate-500">Unreachable</span>
                  )}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-500 flex items-center space-x-1">
                  <Zap className="w-2.5 h-2.5" />
                  <span>Redis Queue:</span>
                </span>
                <span className="text-[11px] font-medium">
                  {healthStatus.redis ? (
                    <span className="text-emerald-400">Ready</span>
                  ) : (
                    <span className="text-slate-500">Unreachable</span>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* User profile placeholder */}
          <div className="flex items-center space-x-3 p-1">
            <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center">
              <User className="w-4 h-4 text-slate-400" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-300 leading-none">Novelist</p>
              <span className="text-[10px] text-slate-500">Free Tier Account</span>
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTAINER */}
      <main className="flex-1 overflow-y-auto relative z-10 flex flex-col">
        {/* HEADER BAR */}
        <header className="h-16 border-b border-slate-800/60 px-8 flex items-center justify-between bg-[#070709]/40 backdrop-blur-md">
          <div className="flex items-center space-x-4 max-w-md w-full">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input 
                type="text" 
                placeholder="Search manuscripts, characters, style guides..." 
                className="w-full bg-slate-900/60 border border-slate-800/80 rounded-xl pl-10 pr-4 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-violet-600 transition"
              />
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <div className="px-3 py-1 bg-violet-950/30 border border-violet-850 rounded-full flex items-center space-x-1.5">
              <Sparkles className="w-3.5 h-3.5 text-violet-400" />
              <span className="text-[11px] font-semibold text-violet-300">OpenAI API Connected</span>
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}
        <div className="p-8 max-w-7xl w-full mx-auto space-y-8 flex-1">
          {/* WELCOME BANNER / STATS OVERVIEW */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl glass-premium relative overflow-hidden">
            <div className="space-y-1 relative z-10">
              <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-100 to-slate-400">Welcome back, Writer</h2>
              <p className="text-sm text-slate-400 max-w-xl">NovelForge leverages fine-tuned agent workflows to transform your detailed outlines and worldbuilding assets into polished, contextually continuous prose.</p>
            </div>
            <button 
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-semibold text-sm hover:from-violet-500 hover:to-fuchsia-500 shadow-md shadow-violet-950/50 hover:shadow-violet-800/20 active:translate-y-px transition flex items-center space-x-2 relative z-10 self-start md:self-center"
            >
              <Plus className="w-4 h-4" />
              <span>New Project</span>
            </button>
          </div>

          {/* STATS TILES */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 bg-slate-900/40 border border-slate-800/80 rounded-xl flex items-center space-x-4">
              <div className="w-10 h-10 rounded-lg bg-violet-600/10 border border-violet-500/20 flex items-center justify-center text-violet-400 shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Active Manuscripts</span>
                <span className="text-lg font-bold font-mono text-slate-200">{projects.length}</span>
              </div>
            </div>

            <div className="p-4 bg-slate-900/40 border border-slate-800/80 rounded-xl flex items-center space-x-4">
              <div className="w-10 h-10 rounded-lg bg-fuchsia-600/10 border border-fuchsia-500/20 flex items-center justify-center text-fuchsia-400 shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Total Word Count</span>
                <span className="text-lg font-bold font-mono text-slate-200">
                  {projects.reduce((acc, curr) => acc + curr.wordCount, 0).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="p-4 bg-slate-900/40 border border-slate-800/80 rounded-xl flex items-center space-x-4">
              <div className="w-10 h-10 rounded-lg bg-blue-600/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Chapters Generated</span>
                <span className="text-lg font-bold font-mono text-slate-200">
                  {projects.reduce((acc, curr) => acc + curr.completedChapters, 0)}
                </span>
              </div>
            </div>

            <div className="p-4 bg-slate-900/40 border border-slate-800/80 rounded-xl flex items-center space-x-4">
              <div className="w-10 h-10 rounded-lg bg-amber-600/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Average Completion</span>
                <span className="text-lg font-bold font-mono text-slate-200">
                  {Math.round(
                    (projects.reduce((acc, curr) => acc + (curr.wordCount / curr.targetWordCount), 0) / projects.length) * 100
                  )}%
                </span>
              </div>
            </div>
          </div>

          {/* MAIN GRID */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* MANUSCRIPT PROJECTS */}
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-200">Your Manuscripts</h3>
                <span className="text-xs text-slate-500">{projects.length} total</span>
              </div>

              <div className="space-y-4">
                {projects.map((project) => {
                  const percentage = Math.min(Math.round((project.wordCount / project.targetWordCount) * 100), 100);
                  
                  return (
                    <div key={project.id} className="p-6 bg-slate-900/40 border border-slate-850 hover:border-slate-800 hover:bg-slate-900/60 rounded-2xl space-y-4 transition group">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <div className="flex items-center space-x-2.5">
                            <h4 className="font-bold text-slate-100 group-hover:text-violet-400 transition text-base">{project.title}</h4>
                            <span className="px-2 py-0.5 rounded-full bg-slate-800/80 border border-slate-700/60 text-[10px] font-medium text-slate-400">{project.genre}</span>
                          </div>
                          <p className="text-xs text-slate-400 line-clamp-2 pr-6">{project.summary}</p>
                        </div>
                        
                        <div>
                          {project.status === 'completed' ? (
                            <span className="px-2 py-1 rounded-md bg-emerald-950/40 border border-emerald-800/30 text-[10px] text-emerald-400 font-semibold uppercase">Completed</span>
                          ) : project.status === 'writing' ? (
                            <span className="px-2 py-1 rounded-md bg-violet-950/40 border border-violet-800/30 text-[10px] text-violet-400 font-semibold uppercase animate-pulse">Writing</span>
                          ) : (
                            <span className="px-2 py-1 rounded-md bg-slate-850 border border-slate-700/60 text-[10px] text-slate-400 font-semibold uppercase">Planning</span>
                          )}
                        </div>
                      </div>

                      {/* Progress bar */}
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-slate-500 font-medium">Progress ({percentage}%)</span>
                          <span className="text-slate-400 font-mono">
                            {project.wordCount.toLocaleString()} / {project.targetWordCount.toLocaleString()} words
                          </span>
                        </div>
                        <div className="h-1.5 bg-slate-950 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-gradient-to-r from-violet-600 to-fuchsia-600 rounded-full transition-all duration-500" 
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>

                      {/* Info footer */}
                      <div className="flex items-center justify-between text-xs border-t border-slate-850 pt-3 text-slate-500">
                        <div className="flex space-x-4">
                          <span>Chapters: <strong className="text-slate-400">{project.completedChapters}/{project.chaptersCount}</strong></span>
                          <span>Updated: <strong className="text-slate-400">{project.updatedAt}</strong></span>
                        </div>
                        
                        <a href="#" className="text-xs text-violet-400 hover:text-violet-300 font-semibold transition flex items-center space-x-1">
                          <span>Enter Editor</span>
                          <span>&rarr;</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* SIDEBAR WIDGETS */}
            <div className="space-y-6">
              {/* QUEUED BACKEND JOBS */}
              <div className="p-5 bg-slate-900/40 border border-slate-850 rounded-2xl space-y-4">
                <div className="flex justify-between items-center border-b border-slate-850 pb-3">
                  <h3 className="font-bold text-slate-200 text-sm flex items-center space-x-2">
                    <Zap className="w-4 h-4 text-violet-400" />
                    <span>Active Generation Queue</span>
                  </h3>
                  <span className="px-1.5 py-0.5 rounded bg-violet-950 text-violet-400 font-mono text-[10px] font-bold">BullMQ</span>
                </div>

                <div className="space-y-3">
                  {jobs.map((job) => (
                    <div key={job.id} className="p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl space-y-2 text-xs">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="font-mono text-[10px] text-slate-500 block leading-none">{job.id}</span>
                          <span className="font-semibold text-slate-300 block mt-1">{job.chapter}</span>
                          <span className="text-[10px] text-slate-500 block">{job.project}</span>
                        </div>
                        <div>
                          {job.status === 'completed' ? (
                            <span className="text-emerald-400 font-bold text-[10px] flex items-center space-x-0.5">
                              <CheckCircle className="w-3 h-3" />
                              <span>Done</span>
                            </span>
                          ) : job.status === 'generating' ? (
                            <span className="text-violet-400 font-bold text-[10px] flex items-center space-x-1">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              <span>Generating</span>
                            </span>
                          ) : (
                            <span className="text-slate-500 font-bold text-[10px]">Queued</span>
                          )}
                        </div>
                      </div>

                      {job.status !== 'queued' && (
                        <div className="space-y-1">
                          <div className="h-1 bg-slate-900 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-violet-600 transition-all duration-300"
                              style={{ width: `${job.progress}%` }}
                            />
                          </div>
                          <div className="text-right text-[10px] font-mono text-slate-500">{job.progress}%</div>
                        </div>
                      )}
                    </div>
                  ))}
                  
                  {jobs.length === 0 && (
                    <p className="text-xs text-slate-500 text-center py-4">No active writing jobs in queue.</p>
                  )}
                </div>
              </div>

              {/* HOW IT WORKS / PIPELINE STEPS */}
              <div className="p-5 bg-slate-900/40 border border-slate-850 rounded-2xl space-y-4">
                <h3 className="font-bold text-slate-200 text-sm flex items-center space-x-2">
                  <Compass className="w-4 h-4 text-fuchsia-400" />
                  <span>NovelForge Generation Pipeline</span>
                </h3>
                
                <ol className="space-y-3 relative border-l border-slate-800 pl-4 ml-2">
                  <li className="relative">
                    <div className="absolute -left-[21px] top-0.5 w-2.5 h-2.5 rounded-full bg-violet-600 border border-slate-900" />
                    <span className="text-xs font-bold text-slate-300 block">1. Concept Outline</span>
                    <p className="text-[11px] text-slate-500">Provide the central premise, logline, and genre guidelines.</p>
                  </li>
                  <li className="relative">
                    <div className="absolute -left-[21px] top-0.5 w-2.5 h-2.5 rounded-full bg-violet-600 border border-slate-900" />
                    <span className="text-xs font-bold text-slate-300 block">2. Story Bible Synthesis</span>
                    <p className="text-[11px] text-slate-500">AI agents extract character sheets, lore bits, and locations.</p>
                  </li>
                  <li className="relative">
                    <div className="absolute -left-[21px] top-0.5 w-2.5 h-2.5 rounded-full bg-violet-600 border border-slate-900" />
                    <span className="text-xs font-bold text-slate-300 block">3. Structured Outlining</span>
                    <p className="text-[11px] text-slate-500">Break down the plot into detailed scene-by-scene chapter plans.</p>
                  </li>
                  <li className="relative">
                    <div className="absolute -left-[21px] top-0.5 w-2.5 h-2.5 rounded-full bg-fuchsia-600 border border-slate-900 animate-pulse" />
                    <span className="text-xs font-bold text-slate-200 block">4. Queue-Based Chapter Drafting</span>
                    <p className="text-[11px] text-slate-400">BullMQ writes chapters, consulting the Story Bible for continuity.</p>
                  </li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* NEW PROJECT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#0e0e11] border border-slate-800 rounded-2xl shadow-2xl p-6 relative overflow-hidden space-y-4">
            {/* Modal Glow */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-violet-600/10 rounded-full blur-3xl pointer-events-none" />

            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-lg font-bold text-slate-100 flex items-center space-x-2">
                <BookOpen className="w-5 h-5 text-violet-400" />
                <span>Forge New Manuscript</span>
              </h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-800/80 text-slate-400 hover:text-slate-200 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400">Project Title</label>
                <input 
                  type="text" 
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. The Iron Crown" 
                  required
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-sm text-slate-200 focus:outline-none focus:border-violet-600 transition"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-400">Genre</label>
                  <select 
                    value={newGenre}
                    onChange={(e) => setNewGenre(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-violet-600 transition"
                  >
                    <option value="Sci-Fi / Cyberpunk">Sci-Fi / Cyberpunk</option>
                    <option value="High Fantasy">High Fantasy</option>
                    <option value="Mystery / Gothic">Mystery / Gothic</option>
                    <option value="Thriller / Noir">Thriller / Noir</option>
                    <option value="Romance / Drama">Romance / Drama</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-400">Target Word Count</label>
                  <input 
                    type="number" 
                    value={newTargetWords}
                    onChange={(e) => setNewTargetWords(Number(e.target.value))}
                    min="5000"
                    max="500000"
                    step="5000"
                    required
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-sm text-slate-200 focus:outline-none focus:border-violet-600 transition"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400">Summary / Premise</label>
                <textarea 
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  rows={4}
                  placeholder="Outline the core concept or logline..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-sm text-slate-200 focus:outline-none focus:border-violet-600 transition resize-none"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-800">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 text-sm hover:text-slate-200 transition font-medium"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-semibold text-sm hover:from-violet-500 hover:to-fuchsia-500 transition shadow-md shadow-violet-950/40"
                >
                  Forge Manuscript
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
