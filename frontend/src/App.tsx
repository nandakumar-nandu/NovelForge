import React, { useState, useEffect, useCallback } from 'react';
import {
  BookOpen, Plus, LayoutDashboard, Sparkles, Settings, Globe,
  FileText, Cpu, Database, Zap, Search, Layers, TrendingUp,
  BookMarked, CheckCircle, Loader2, X, User, Compass,
  ChevronRight, ChevronLeft, PenLine, Target, BookText,
  RefreshCw, AlertCircle, Calendar, Hash
} from 'lucide-react';
import BibleEditor from './components/BibleEditor';
import PlotOutlinePanel from './components/PlotOutlinePanel';
import GenerationPanel from './components/GenerationPanel';
import ChapterEditor from './components/ChapterEditor';
import AuthScreen from './components/AuthScreen';
import { io } from 'socket.io-client';

// ─── Types ────────────────────────────────────────────────────────────────────

interface StoryBibleData {
  characters: Array<{
    id: string; name: string; role: string; description: string;
    appearance: string; backstory: string; personality: string;
    keyRelationships: string; arcOverview: string; continuityNotes: string;
  }>;
  locations: Array<{ id: string; name: string; description: string; loreContext: string }>;
  lore: Array<{ id: string; title: string; content: string }>;
  styleGuide: string;
}

interface ProjectCard {
  id: string;
  title: string;
  genre: string;
  targetAudience: string;
  tone: string;
  summary: string;
  targetWordCount: number;
  chapterCount: number;
  stylePreferences?: string;
  chapters: { wordCount: number; status: string }[];
  status: 'planning' | 'writing' | 'editing' | 'completed';
  storyBible: StoryBibleData;
  createdAt: string;
  updatedAt: string;
}


// ─── Step Indicator Component ──────────────────────────────────────────────────

interface StepIndicatorProps {
  currentStep: number;
  steps: { label: string; icon: React.ReactNode }[];
}

function StepIndicator({ currentStep, steps }: StepIndicatorProps) {
  return (
    <div className="flex items-center w-full mb-6">
      {steps.map((step, idx) => {
        const isCompleted = idx < currentStep;
        const isActive = idx === currentStep;
        return (
          <React.Fragment key={idx}>
            <div className="flex flex-col items-center">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-300 border-2 ${
                  isCompleted
                    ? 'bg-violet-600 border-violet-600 text-white'
                    : isActive
                    ? 'bg-violet-950 border-violet-500 text-violet-400'
                    : 'bg-slate-900 border-slate-700 text-slate-600'
                }`}
              >
                {isCompleted ? (
                  <CheckCircle className="w-4 h-4" />
                ) : (
                  <span className="text-xs font-bold">{idx + 1}</span>
                )}
              </div>
              <span
                className={`text-[10px] mt-1.5 font-semibold tracking-wide whitespace-nowrap transition-colors ${
                  isActive ? 'text-violet-400' : isCompleted ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                {step.label}
              </span>
            </div>
            {idx < steps.length - 1 && (
              <div
                className={`flex-1 h-px mx-2 mb-5 transition-all duration-500 ${
                  isCompleted ? 'bg-violet-600' : 'bg-slate-800'
                }`}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// ─── Status Badge Component ────────────────────────────────────────────────────

function StatusBadge({ status }: { status: ProjectCard['status'] }) {
  const map = {
    planning: 'bg-slate-800 border-slate-700 text-slate-400',
    writing: 'bg-violet-950/60 border-violet-800/40 text-violet-400 animate-pulse',
    editing: 'bg-amber-950/40 border-amber-800/30 text-amber-400',
    completed: 'bg-emerald-950/40 border-emerald-800/30 text-emerald-400',
  };
  return (
    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wide ${map[status]}`}>
      {status}
    </span>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────

const WIZARD_STEPS = [
  { label: 'Concept', icon: <PenLine className="w-4 h-4" /> },
  { label: 'Outline', icon: <BookText className="w-4 h-4" /> },
  { label: 'Structure', icon: <Target className="w-4 h-4" /> },
];

const GENRES = [
  'Sci-Fi / Cyberpunk', 'High Fantasy', 'Dark Fantasy', 'Mystery / Gothic',
  'Thriller / Noir', 'Historical Fiction', 'Romance / Drama', 'Horror',
  'Literary Fiction', 'Adventure / Epic',
];

const TONES = ['Dark & Gritty', 'Hopeful', 'Melancholic', 'Humorous / Satirical', 'Suspenseful', 'Romantic', 'Philosophical', 'Action-Packed'];

const AUDIENCES = ['Young Adult (YA)', 'New Adult (NA)', 'Adult', 'Middle Grade'];

const STYLES = [
  'Third-person limited', 'Third-person omniscient', 'First-person',
  'Multiple POVs', 'Epistolary', 'Stream of consciousness',
];

export default function App() {

  const [token, setToken] = useState<string | null>(localStorage.getItem('token') || null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [openaiKey, setOpenaiKey] = useState('');
  const [maxSpendLimit, setMaxSpendLimit] = useState(10);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const handleLogin = (newToken: string) => {
    localStorage.setItem('token', newToken);
    setToken(newToken);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken(null);
  };

  const openSettings = async () => {
    try {
      const res = await fetchAPI('/api/user/settings');
      if (res.ok) {
        const data = await res.json();
        setOpenaiKey(data.openaiKey || '');
        setMaxSpendLimit(data.maxSpendLimit || 10);
      }
    } catch {}
    setIsSettingsOpen(true);
  };

  const saveSettings = async () => {
    setIsSavingSettings(true);
    try {
      await fetchAPI('/api/user/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ openaiKey, maxSpendLimit })
      });
      setIsSettingsOpen(false);
    } finally {
      setIsSavingSettings(false);
    }
  };

  const fetchAPI = async (url: string, options: any = {}) => {
    const savedToken = localStorage.getItem('token') || token;
    const headers = {
      ...options.headers,
      ...(savedToken ? { Authorization: `Bearer ${savedToken}` } : {})
    };
    const apiBase = (import.meta as any).env?.VITE_API_URL || 'https://novelforge-api.kpebble.com';
    const fullUrl = url.startsWith('http') ? url : `${apiBase}${url}`;
    const res = await fetch(fullUrl, { ...options, headers });
    if (res.status === 401 || res.status === 403) {
      console.warn('[Auth] Session expired or invalid token. Redirecting to login.');
      localStorage.removeItem('token');
      setToken(null);
    }
    return res;
  };

  const handleExport = async (projectId: string, title: string, format: 'docx' | 'txt' = 'docx') => {
    try {
      const savedToken = localStorage.getItem('token') || token;
      const res = await fetch(`/api/projects/${projectId}/export?format=${format}`, {
        headers: savedToken ? { Authorization: `Bearer ${savedToken}` } : {}
      });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${title.replace(/\s+/g, '_')}.${format === 'docx' ? 'docx' : 'txt'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(`Export error: ${err.message}`);
    }
  };

  // ── State ────────────────────────────────────────────────────────────────────
  const [projects, setProjects] = useState<ProjectCard[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [projectsError, setProjectsError] = useState<string | null>(null);

  // Bible editor — tracks which project's Bible is open in the slide-over
  const [bibleProject, setBibleProject] = useState<ProjectCard | null>(null);
  // Outline panel — tracks which project's plot is open in the slide-over
  const [outlineProject, setOutlineProject] = useState<any | null>(null);
  // Generation panel — tracks which project's novel generation panel is open
  const [generationProject, setGenerationProject] = useState<any | null>(null);
  // Editor panel — tracks which project's manuscript editor is open
  const [editorProject, setEditorProject] = useState<any | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state — Step 1
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('Sci-Fi / Cyberpunk');
  const [targetAudience, setTargetAudience] = useState('Adult');
  const [tone, setTone] = useState('Dark & Gritty');

  // Form state — Step 2
  const [summary, setSummary] = useState('');

  // Form state — Step 3
  const [targetWordCount, setTargetWordCount] = useState(80000);
  const [chapterCount, setChapterCount] = useState(20);
  const [stylePreferences, setStylePreferences] = useState('Third-person limited');

  // Health state
  const [healthStatus, setHealthStatus] = useState<{
    backend: 'connected' | 'disconnected' | 'checking';
    mongodb: boolean;
    redis: boolean;
  }>({ backend: 'checking', mongodb: false, redis: false });

  // Live BullMQ job state driven by Socket.io
  const [jobs, setJobs] = useState<Array<{
    id: string; project: string; chapter: string; progress: number; status: string;
  }>>([]);

  // ── Data Fetching ─────────────────────────────────────────────────────────────
  const fetchProjects = useCallback(async () => {
    setIsLoadingProjects(true);
    setProjectsError(null);
    try {
      const res = await fetchAPI('/api/projects');
      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      const data = await res.json();
      setProjects(data);
    } catch (err: any) {
      setProjectsError(err.message || 'Failed to load projects');
    } finally {
      setIsLoadingProjects(false);
    }
  }, []);

  useEffect(() => { fetchProjects(); }, [fetchProjects]);

  // Health polling
  useEffect(() => {
    const checkHealth = async () => {
      try {
        const res = await fetchAPI('/api/health');
        if (res.ok) {
          const data = await res.json();
          setHealthStatus({
            backend: 'connected',
            mongodb: data.services?.mongodb?.connected ?? false,
            redis: data.services?.redis?.connected ?? false,
          });
        } else {
          setHealthStatus({ backend: 'disconnected', mongodb: false, redis: false });
        }
      } catch {
        setHealthStatus({ backend: 'disconnected', mongodb: false, redis: false });
      }
    };
    checkHealth();
    const interval = setInterval(checkHealth, 8000);
    return () => clearInterval(interval);
  }, []);

  // ── Socket.io: live job progress from BullMQ ──────────────────────────────────
  useEffect(() => {
    const apiBase = (import.meta as any).env?.VITE_API_URL || 'https://novelforge-api.kpebble.com';
    const socket = io(apiBase, { transports: ['websocket'], auth: { token } });

    socket.on('job-progress', ({ jobId, progress }: { jobId: string; progress: number }) => {
      const proj = projects.find(p => p.id === jobId);
      setJobs(prev => {
        const existing = prev.find(j => j.id === jobId);
        if (existing) return prev.map(j => j.id === jobId ? { ...j, progress, status: 'generating' } : j);
        return [...prev, { id: jobId, project: proj?.title || jobId, chapter: `Writing chapters…`, progress, status: 'generating' }];
      });
    });

    socket.on('job-completed', ({ jobId }: { jobId: string }) => {
      setJobs(prev => prev.map(j => j.id === jobId ? { ...j, progress: 100, status: 'completed' } : j));
      // Refresh projects list so completed chapters appear
      fetchProjects();
    });

    socket.on('job-failed', ({ jobId, error: _error }: { jobId: string; error: string }) => {
      setJobs(prev => prev.map(j => j.id === jobId ? { ...j, status: 'failed' } : j));
    });

    return () => { socket.disconnect(); };
  }, [projects, fetchProjects]);

  // ── Wizard helpers ────────────────────────────────────────────────────────────
  const openWizard = () => { setWizardStep(0); setIsModalOpen(true); };
  const closeWizard = () => {
    setIsModalOpen(false);
    setTitle(''); setGenre('Sci-Fi / Cyberpunk'); setTargetAudience('Adult'); setTone('Dark & Gritty');
    setSummary('');
    setTargetWordCount(80000); setChapterCount(20); setStylePreferences('Third-person limited');
  };

  const canAdvanceStep1 = title.trim().length > 0;
  const canAdvanceStep2 = summary.trim().length > 30;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetchAPI('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, genre, targetAudience, tone, summary, targetWordCount, chapterCount, stylePreferences }),
      });
      if (!res.ok) throw new Error('Failed to create project');
      closeWizard();
      await fetchProjects();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Derived stats ─────────────────────────────────────────────────────────────
  const totalWords = projects.reduce((acc, p) => acc + p.chapters.reduce((s, c) => s + c.wordCount, 0), 0);
  const totalChaptersDone = projects.reduce((acc, p) => acc + p.chapters.filter(c => c.status === 'completed').length, 0);
  const avgCompletion = projects.length
    ? Math.round((projects.reduce((acc, p) => {
        const done = p.chapters.reduce((s, c) => s + c.wordCount, 0);
        return acc + done / p.targetWordCount;
      }, 0) / projects.length) * 100)
    : 0;

  const formatDate = (iso: string) => {
    try { return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }
    catch { return iso; }
  };

  // ── Render ────────────────────────────────────────────────────────────────────
  if (!token) return <AuthScreen onLogin={handleLogin} />;

  return (
    <div className="flex min-h-screen bg-[#070709] text-slate-100 font-sans">
        {/* Settings Modal */}
        {isSettingsOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
            <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl w-full max-w-md shadow-2xl">
              <h2 className="text-xl font-bold mb-4 flex items-center"><Settings className="w-5 h-5 mr-2 text-violet-400" /> Account Settings</h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">OpenAI API Key</label>
                  <input
                    type="password"
                    value={openaiKey}
                    onChange={e => setOpenaiKey(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-violet-500"
                    placeholder="sk-..."
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Required for generating novel content. Stored securely.</p>
                </div>
                
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Max Spend Limit (USD)</label>
                  <input
                    type="number"
                    value={maxSpendLimit}
                    onChange={e => setMaxSpendLimit(parseFloat(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-violet-500"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Worker will pause generation if cost exceeds this limit.</p>
                </div>
              </div>

              <div className="flex justify-end space-x-3 mt-6">
                <button onClick={() => setIsSettingsOpen(false)} className="px-4 py-2 text-sm text-slate-400 hover:text-white">Cancel</button>
                <button
                  onClick={saveSettings}
                  disabled={isSavingSettings}
                  className="px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold rounded-lg disabled:opacity-50"
                >
                  {isSavingSettings ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </div>
          </div>
        )}

      {/* BACKGROUND GLOW ORBS */}
      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-purple-900/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-violet-900/10 rounded-full blur-[150px] pointer-events-none" />

      {/* ── SIDEBAR ── */}
      <aside className="w-64 border-r border-slate-800/80 bg-[#0c0c0e]/85 backdrop-blur-md flex flex-col justify-between shrink-0 relative z-10">
        <div>
          {/* Logo */}
          <div className="p-6 border-b border-slate-800/60 flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center shadow-lg shadow-violet-900/30">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-extrabold text-lg bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400 leading-none">NovelForge</h1>
              <span className="text-[10px] text-purple-400 font-semibold tracking-widest uppercase">AI Writer Engine</span>
            </div>
          </div>

          {/* Nav */}
          <nav className="p-4 space-y-1.5">
            <span className="px-3 text-[10px] font-bold text-slate-500 tracking-wider uppercase block mb-2">Workspace</span>
            <button
              id="nav-dashboard"
              onClick={() => {
                setBibleProject(null);
                setOutlineProject(null);
                setGenerationProject(null);
                setEditorProject(null);
              }}
              className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg bg-violet-950/40 text-violet-300 font-medium transition border border-violet-800/30 text-left"
            >
              <LayoutDashboard className="w-4 h-4" /><span className="text-sm">Dashboard</span>
            </button>

            <button
              id="nav-story-bible"
              onClick={() => {
                if (projects.length > 0) setBibleProject(projects[0]);
                else openWizard();
              }}
              className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/30 transition text-left"
            >
              <BookMarked className="w-4 h-4" /><span className="text-sm">Story Bible</span>
            </button>

            <button
              id="nav-chapter-gen"
              onClick={() => {
                if (projects.length > 0) setGenerationProject(projects[0]);
                else openWizard();
              }}
              className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/30 transition text-left"
            >
              <Layers className="w-4 h-4" /><span className="text-sm">Chapter Generator</span>
            </button>

            <button
              id="nav-agents"
              onClick={() => {
                if (projects.length > 0) setOutlineProject(projects[0]);
                else openWizard();
              }}
              className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/30 transition text-left"
            >
              <Cpu className="w-4 h-4" /><span className="text-sm">Plot & Outlines</span>
            </button>

            <span className="px-3 text-[10px] font-bold text-slate-500 tracking-wider uppercase block mt-6 mb-2">Output</span>

            <button
              id="nav-export"
              onClick={() => {
                if (projects.length > 0) handleExport(projects[0].id, projects[0].title, 'docx');
                else alert('Create a manuscript first before exporting.');
              }}
              className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/30 transition text-left"
            >
              <FileText className="w-4 h-4" /><span className="text-sm">Document Export (.docx)</span>
            </button>

            <button
              id="nav-config"
              onClick={openSettings}
              className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/30 transition text-left"
            >
              <Settings className="w-4 h-4" /><span className="text-sm">Configuration</span>
            </button>
          </nav>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800/60 bg-[#09090b]/80 space-y-4">
          <div className="p-3 bg-slate-950/60 border border-slate-800/60 rounded-xl space-y-2">
            <h4 className="text-[10px] font-bold text-slate-400 tracking-wider uppercase flex items-center space-x-1">
              <Globe className="w-3 h-3 text-purple-400" /><span>Service Health</span>
            </h4>
            <div className="space-y-1.5 text-xs text-slate-300">
              {/* API Gateway */}
              <div className="flex justify-between items-center">
                <span className="text-slate-500">API Gateway:</span>
                <span className="flex items-center space-x-1">
                  {healthStatus.backend === 'connected' ? (
                    <><span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" /><span className="text-emerald-400 font-semibold text-[11px]">Online</span></>
                  ) : healthStatus.backend === 'checking' ? (
                    <><Loader2 className="w-3 h-3 text-violet-400 animate-spin" /><span className="text-violet-400 text-[11px]">Checking</span></>
                  ) : (
                    <><span className="w-1.5 h-1.5 bg-rose-500 rounded-full" /><span className="text-rose-400 font-semibold text-[11px]">Offline</span></>
                  )}
                </span>
              </div>
              {/* MongoDB */}
              <div className="flex justify-between items-center">
                <span className="text-slate-500 flex items-center space-x-1"><Database className="w-2.5 h-2.5" /><span>MongoDB:</span></span>
                <span className="text-[11px] font-medium">
                  {healthStatus.mongodb ? <span className="text-emerald-400">Connected</span> : <span className="text-slate-500">Unreachable</span>}
                </span>
              </div>
              {/* Redis */}
              <div className="flex justify-between items-center">
                <span className="text-slate-500 flex items-center space-x-1"><Zap className="w-2.5 h-2.5" /><span>Redis:</span></span>
                <span className="text-[11px] font-medium">
                  {healthStatus.redis ? <span className="text-emerald-400">Ready</span> : <span className="text-slate-500">Unreachable</span>}
                </span>
              </div>
            </div>
          </div>
                    <div className="flex items-center justify-between p-1">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center">
                <User className="w-4 h-4 text-slate-400" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-300 leading-none">Novelist</p>
                <span className="text-[10px] text-slate-500">Free Tier Account</span>
              </div>
            </div>
            <div className="flex space-x-1">
              <button onClick={openSettings} title="Settings" className="p-1.5 hover:bg-slate-800 rounded text-slate-400 hover:text-white transition">
                <Settings className="w-4 h-4" />
              </button>
              <button onClick={handleLogout} title="Logout" className="p-1.5 hover:bg-rose-900/30 rounded text-rose-500 hover:text-rose-400 transition">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* ── MAIN ── */}
      <main className="flex-1 overflow-y-auto relative z-10 flex flex-col">
        {/* Header */}
        <header className="h-16 border-b border-slate-800/60 px-8 flex items-center justify-between bg-[#070709]/40 backdrop-blur-md">
          <div className="relative max-w-md w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text" id="global-search"
              placeholder="Search manuscripts, characters, style guides..."
              className="w-full bg-slate-900/60 border border-slate-800/80 rounded-xl pl-10 pr-4 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-violet-600 transition"
            />
          </div>
          <div className="flex items-center space-x-3">
            <div className="px-3 py-1 bg-violet-950/30 border border-violet-900/50 rounded-full flex items-center space-x-1.5">
              <Sparkles className="w-3.5 h-3.5 text-violet-400" />
              <span className="text-[11px] font-semibold text-violet-300">OpenAI API Connected</span>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="p-8 max-w-7xl w-full mx-auto space-y-8 flex-1">

          {/* Welcome Banner */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl glass-premium relative overflow-hidden">
            <div className="space-y-1 relative z-10">
              <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-100 to-slate-400">
                Welcome back, Writer
              </h2>
              <p className="text-sm text-slate-400 max-w-xl">
                NovelForge transforms your outlines and worldbuilding assets into polished, contextually continuous prose using multi-agent AI pipelines.
              </p>
            </div>
            <button
              id="btn-new-project"
              onClick={openWizard}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-semibold text-sm hover:from-violet-500 hover:to-fuchsia-500 shadow-md shadow-violet-950/50 active:translate-y-px transition flex items-center space-x-2 self-start md:self-center"
            >
              <Plus className="w-4 h-4" /><span>New Project</span>
            </button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { icon: <BookOpen className="w-5 h-5" />, color: 'violet', label: 'Active Manuscripts', value: projects.length },
              { icon: <FileText className="w-5 h-5" />, color: 'fuchsia', label: 'Total Word Count', value: totalWords.toLocaleString() },
              { icon: <Layers className="w-5 h-5" />, color: 'blue', label: 'Chapters Generated', value: totalChaptersDone },
              { icon: <TrendingUp className="w-5 h-5" />, color: 'amber', label: 'Avg. Completion', value: `${avgCompletion}%` },
            ].map((stat, i) => (
              <div key={i} className="p-4 bg-slate-900/40 border border-slate-800/80 rounded-xl flex items-center space-x-4">
                <div className={`w-10 h-10 rounded-lg bg-${stat.color}-600/10 border border-${stat.color}-500/20 flex items-center justify-center text-${stat.color}-400 shrink-0`}>
                  {stat.icon}
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">{stat.label}</span>
                  <span className="text-lg font-bold font-mono text-slate-200">{stat.value}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Main Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

            {/* ── PROJECT LIST ── */}
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-200">Your Manuscripts</h3>
                <button
                  id="btn-refresh-projects"
                  onClick={fetchProjects}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-800/40 transition"
                  title="Refresh projects"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              {/* Loading State */}
              {isLoadingProjects && (
                <div className="flex items-center justify-center py-16 space-x-3 text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin text-violet-500" />
                  <span className="text-sm">Loading manuscripts from database…</span>
                </div>
              )}

              {/* Error State */}
              {!isLoadingProjects && projectsError && (
                <div className="flex items-center space-x-3 p-4 bg-rose-950/20 border border-rose-800/30 rounded-xl text-rose-400 text-sm">
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  <div>
                    <p className="font-semibold">Failed to load projects</p>
                    <p className="text-xs text-rose-500 mt-0.5">{projectsError} — Is the backend running?</p>
                  </div>
                </div>
              )}

              {/* Empty State */}
              {!isLoadingProjects && !projectsError && projects.length === 0 && (
                <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
                  <div className="w-16 h-16 rounded-2xl bg-violet-950/30 border border-violet-800/20 flex items-center justify-center">
                    <BookOpen className="w-7 h-7 text-violet-500" />
                  </div>
                  <div>
                    <p className="text-slate-300 font-semibold">No manuscripts yet</p>
                    <p className="text-slate-500 text-sm mt-1">Click <strong className="text-violet-400">New Project</strong> to forge your first novel.</p>
                  </div>
                </div>
              )}

              {/* Project Cards */}
              {!isLoadingProjects && !projectsError && projects.map((project) => {
                const writtenWords = project.chapters.reduce((s, c) => s + c.wordCount, 0);
                const percentage = Math.min(Math.round((writtenWords / project.targetWordCount) * 100), 100);
                const completedChapters = project.chapters.filter(c => c.status === 'completed').length;

                return (
                  <div
                    key={project.id}
                    id={`project-card-${project.id}`}
                    className="p-6 bg-slate-900/40 border border-slate-800/60 hover:border-slate-700 hover:bg-slate-900/60 rounded-2xl space-y-4 transition group"
                  >
                    {/* Header row */}
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-bold text-slate-100 group-hover:text-violet-400 transition text-base truncate">
                            {project.title}
                          </h4>
                          <span className="px-2 py-0.5 rounded-full bg-slate-800/80 border border-slate-700/60 text-[10px] font-medium text-slate-400 shrink-0">
                            {project.genre}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 line-clamp-2 pr-2">{project.summary}</p>
                      </div>
                      <StatusBadge status={project.status} />
                    </div>

                    {/* Meta tags row */}
                    <div className="flex flex-wrap gap-2 text-[10px]">
                      <span className="px-2 py-0.5 bg-slate-800/60 border border-slate-700/40 rounded-md text-slate-500">
                        🎯 {project.targetAudience}
                      </span>
                      <span className="px-2 py-0.5 bg-slate-800/60 border border-slate-700/40 rounded-md text-slate-500">
                        🎭 {project.tone}
                      </span>
                      {project.stylePreferences && (
                        <span className="px-2 py-0.5 bg-slate-800/60 border border-slate-700/40 rounded-md text-slate-500">
                          ✍️ {project.stylePreferences}
                        </span>
                      )}
                    </div>

                    {/* Progress bar */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-slate-500">Progress ({percentage}%)</span>
                        <span className="text-slate-400 font-mono">
                          {writtenWords.toLocaleString()} / {project.targetWordCount.toLocaleString()} words
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-950 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-violet-600 to-fuchsia-600 rounded-full transition-all duration-700"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>

                    {/* Footer */}
                    <div className="flex items-center justify-between text-xs text-slate-500 border-t border-slate-800/60 pt-3">
                      <div className="flex items-center space-x-4">
                        <span className="flex items-center space-x-1">
                          <Hash className="w-3 h-3" />
                          <span>Chapters: <strong className="text-slate-400">{completedChapters}/{project.chapters.length}</strong></span>
                        </span>
                        <span className="flex items-center space-x-1">
                          <Calendar className="w-3 h-3" />
                          <span>{formatDate(project.createdAt)}</span>
                        </span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <button
                          id={`btn-view-bible-${project.id}`}
                          onClick={() => setBibleProject(project)}
                          className="text-xs text-fuchsia-400 hover:text-fuchsia-300 font-semibold transition flex items-center space-x-1"
                        >
                          <BookMarked className="w-3 h-3" /><span>Story Bible</span>
                        </button>
                        <span className="text-slate-700">·</span>
                        <button
                          id={`btn-view-outline-${project.id}`}
                          onClick={() => setOutlineProject(project)}
                          className="text-xs text-violet-400 hover:text-violet-300 font-semibold transition flex items-center space-x-1"
                        >
                          <BookOpen className="w-3 h-3" /><span>Plot &amp; Outline</span>
                        </button>
                        <span className="text-slate-700">·</span>
                        <button
                          id={`btn-open-editor-${project.id}`}
                          onClick={() => setEditorProject(project)}
                          className="text-xs text-sky-400 hover:text-sky-300 font-semibold transition flex items-center space-x-1"
                        >
                          <FileText className="w-3 h-3" /><span>Open Editor</span>
                        </button>
                        <span className="text-slate-700">·</span>
                        <button
                          id={`btn-write-novel-card-${project.id}`}
                          onClick={() => setGenerationProject(project)}
                          className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold transition flex items-center space-x-1"
                        >
                          <Sparkles className="w-3 h-3" /><span>Write Novel</span>
                        </button>
                        <span className="text-slate-700">·</span>
                        <button
                          id={`btn-export-card-${project.id}`}
                          onClick={() => handleExport(project.id, project.title, 'docx')}
                          className="text-xs text-amber-400 hover:text-amber-300 font-semibold transition flex items-center space-x-1"
                          title="Export novel to DOCX"
                        >
                          <FileText className="w-3 h-3" /><span>Export</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ── RIGHT WIDGETS ── */}
            <div className="space-y-6">
              {/* Queue Widget */}
              <div className="p-5 bg-slate-900/40 border border-slate-800/60 rounded-2xl space-y-4">
                <div className="flex justify-between items-center border-b border-slate-800/60 pb-3">
                  <h3 className="font-bold text-slate-200 text-sm flex items-center space-x-2">
                    <Zap className="w-4 h-4 text-violet-400" /><span>Generation Queue</span>
                  </h3>
                  <span className="px-1.5 py-0.5 rounded bg-violet-950 text-violet-400 font-mono text-[10px] font-bold">BullMQ</span>
                </div>
                <div className="space-y-3">
                  {jobs.map(job => (
                    <div key={job.id} className="p-3 bg-slate-950/60 border border-slate-800/60 rounded-xl space-y-2 text-xs">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="font-mono text-[10px] text-slate-600 block">{job.id}</span>
                          <span className="font-semibold text-slate-300 block mt-0.5">{job.chapter}</span>
                          <span className="text-[10px] text-slate-500">{job.project}</span>
                        </div>
                        {job.status === 'completed' ? (
                          <span className="text-emerald-400 font-bold text-[10px] flex items-center space-x-0.5">
                            <CheckCircle className="w-3 h-3" /><span>Done</span>
                          </span>
                        ) : job.status === 'generating' ? (
                          <span className="text-violet-400 font-bold text-[10px] flex items-center space-x-1">
                            <Loader2 className="w-3 h-3 animate-spin" /><span>Writing</span>
                          </span>
                        ) : (
                          <span className="text-slate-500 font-bold text-[10px]">Queued</span>
                        )}
                      </div>
                      {job.status !== 'queued' && (
                        <div className="space-y-1">
                          <div className="h-1 bg-slate-900 rounded-full overflow-hidden">
                            <div className="h-full bg-violet-600 transition-all duration-300" style={{ width: `${job.progress}%` }} />
                          </div>
                          <div className="text-right text-[10px] font-mono text-slate-600">{job.progress}%</div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Pipeline Steps Widget */}
              <div className="p-5 bg-slate-900/40 border border-slate-800/60 rounded-2xl space-y-4">
                <h3 className="font-bold text-slate-200 text-sm flex items-center space-x-2">
                  <Compass className="w-4 h-4 text-fuchsia-400" /><span>Generation Pipeline</span>
                </h3>
                <ol className="space-y-3 relative border-l border-slate-800 pl-4 ml-2">
                  {[
                    ['Concept Outline', 'Provide the central premise, logline, and genre guidelines.'],
                    ['Story Bible Synthesis', 'AI agents extract character sheets, lore bits, and locations.'],
                    ['Structured Outlining', 'Break plot into detailed scene-by-scene chapter plans.'],
                    ['Queue-Based Drafting', 'BullMQ writes chapters, consulting Story Bible for continuity.'],
                  ].map(([title, desc], i) => (
                    <li key={i} className="relative">
                      <div className={`absolute -left-[21px] top-0.5 w-2.5 h-2.5 rounded-full border border-slate-900 ${i === 3 ? 'bg-fuchsia-600 animate-pulse' : 'bg-violet-600'}`} />
                      <span className="text-xs font-bold text-slate-300 block">{i + 1}. {title}</span>
                      <p className="text-[11px] text-slate-500">{desc}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* ── 3-STEP WIZARD MODAL ── */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-[#0d0d10] border border-slate-800 rounded-2xl shadow-2xl relative overflow-hidden">
            {/* Glow */}
            <div className="absolute top-0 right-0 w-40 h-40 bg-violet-600/8 rounded-full blur-3xl pointer-events-none" />

            {/* Modal Header */}
            <div className="flex justify-between items-center p-6 border-b border-slate-800/80">
              <h3 className="text-lg font-bold text-slate-100 flex items-center space-x-2">
                <BookOpen className="w-5 h-5 text-violet-400" />
                <span>Forge New Manuscript</span>
              </h3>
              <button id="btn-close-wizard" onClick={closeWizard} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {/* Step Indicator */}
              <StepIndicator currentStep={wizardStep} steps={WIZARD_STEPS} />

              {/* ── STEP 1: Concept ── */}
              {wizardStep === 0 && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-400">Novel Title *</label>
                    <input
                      id="input-title"
                      type="text"
                      value={title}
                      onChange={e => setTitle(e.target.value)}
                      placeholder="e.g. The Iron Crown"
                      required
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-violet-600 transition"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-400">Genre</label>
                      <select id="select-genre" value={genre} onChange={e => setGenre(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-violet-600 transition">
                        {GENRES.map(g => <option key={g}>{g}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-400">Target Audience</label>
                      <select id="select-audience" value={targetAudience} onChange={e => setTargetAudience(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-violet-600 transition">
                        {AUDIENCES.map(a => <option key={a}>{a}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-400">Prose Tone</label>
                    <div className="flex flex-wrap gap-2">
                      {TONES.map(t => (
                        <button key={t} type="button" onClick={() => setTone(t)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition ${tone === t ? 'bg-violet-600 border-violet-500 text-white' : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-600 hover:text-slate-300'}`}>
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ── STEP 2: Outline ── */}
              {wizardStep === 1 && (
                <div className="space-y-4">
                  <div className="p-3 bg-violet-950/20 border border-violet-800/30 rounded-xl text-xs text-violet-300 leading-relaxed">
                    <strong>Tip:</strong> Paste 1–3 pages of your story outline or premise below. NovelForge will use this to synthesise your Story Bible and chapter blueprints.
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-400">
                      Story Outline / Premise *
                      <span className="ml-2 font-normal text-slate-600">({summary.length} chars)</span>
                    </label>
                    <textarea
                      id="input-summary"
                      value={summary}
                      onChange={e => setSummary(e.target.value)}
                      rows={10}
                      placeholder="Paste your concept outline, synopsis, or story premise here. The more detail you provide, the richer the Story Bible will be..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-200 focus:outline-none focus:border-violet-600 transition resize-none leading-relaxed"
                    />
                  </div>
                  {!canAdvanceStep2 && summary.length > 0 && (
                    <p className="text-[11px] text-amber-500">Please provide at least a brief outline (30+ characters) to proceed.</p>
                  )}
                </div>
              )}

              {/* ── STEP 3: Structure ── */}
              {wizardStep === 2 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-400">Target Word Count</label>
                      <input id="input-wordcount" type="number" value={targetWordCount} onChange={e => setTargetWordCount(Number(e.target.value))}
                        min="10000" max="500000" step="5000"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-violet-600 transition" />
                      <p className="text-[10px] text-slate-600">Typical novel: 70,000 – 100,000</p>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-400">Chapter Count</label>
                      <input id="input-chapters" type="number" value={chapterCount} onChange={e => setChapterCount(Number(e.target.value))}
                        min="5" max="100" step="1"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-violet-600 transition" />
                      <p className="text-[10px] text-slate-600">~{Math.round(targetWordCount / chapterCount).toLocaleString()} words/chapter</p>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-400">Writing Style / POV</label>
                    <div className="flex flex-wrap gap-2">
                      {STYLES.map(s => (
                        <button key={s} type="button" onClick={() => setStylePreferences(s)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition ${stylePreferences === s ? 'bg-violet-600 border-violet-500 text-white' : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-600 hover:text-slate-300'}`}>
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Summary Preview */}
                  <div className="p-4 bg-slate-950/80 border border-slate-800/60 rounded-xl space-y-2 text-xs">
                    <h4 className="font-bold text-slate-400 uppercase tracking-wider text-[10px]">Manuscript Configuration Preview</h4>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-slate-400">
                      <span className="text-slate-600">Title:</span><span className="text-slate-200 font-medium truncate">{title}</span>
                      <span className="text-slate-600">Genre:</span><span>{genre}</span>
                      <span className="text-slate-600">Audience:</span><span>{targetAudience}</span>
                      <span className="text-slate-600">Tone:</span><span>{tone}</span>
                      <span className="text-slate-600">Word Target:</span><span>{targetWordCount.toLocaleString()}</span>
                      <span className="text-slate-600">Chapters:</span><span>{chapterCount}</span>
                      <span className="text-slate-600">Style:</span><span>{stylePreferences}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Modal Footer Navigation */}
              <div className="flex justify-between items-center pt-2 border-t border-slate-800/60">
                <button type="button" onClick={() => wizardStep > 0 ? setWizardStep(w => w - 1) : closeWizard()}
                  id="btn-wizard-back"
                  className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 text-sm hover:text-slate-200 transition font-medium flex items-center space-x-1">
                  <ChevronLeft className="w-4 h-4" />
                  <span>{wizardStep === 0 ? 'Cancel' : 'Back'}</span>
                </button>

                {wizardStep < 2 ? (
                  <button type="button"
                    id="btn-wizard-next"
                    disabled={wizardStep === 0 ? !canAdvanceStep1 : !canAdvanceStep2}
                    onClick={() => setWizardStep(w => w + 1)}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-semibold text-sm hover:from-violet-500 hover:to-fuchsia-500 transition shadow-md disabled:opacity-40 disabled:cursor-not-allowed flex items-center space-x-1">
                    <span>Next</span><ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button type="submit"
                    id="btn-wizard-submit"
                    disabled={isSubmitting}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-semibold text-sm hover:from-violet-500 hover:to-fuchsia-500 transition shadow-md disabled:opacity-50 flex items-center space-x-2">
                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    <span>{isSubmitting ? 'Forging…' : 'Forge Manuscript'}</span>
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── BIBLE EDITOR SLIDE-OVER ── */}
      {bibleProject && (
        <BibleEditor
          project={bibleProject}
          onClose={() => setBibleProject(null)}
          onSaved={(updated) => {
            // Update the project in the local list so the card reflects latest data
            setProjects(prev => prev.map(p => p.id === updated.id ? { ...p, ...updated } : p));
            setBibleProject(prev => prev ? { ...prev, ...updated } : null);
          }}
        />
      )}

      {/* ── PLOT & OUTLINE SLIDE-OVER ── */}
      {outlineProject && (
        <PlotOutlinePanel
          project={outlineProject}
          onClose={() => setOutlineProject(null)}
          onSaved={(updated: any) => {
            setProjects((prev: any[]) => prev.map(p => p.id === updated.id ? { ...p, ...updated } : p));
            setOutlineProject((prev: any) => prev ? { ...prev, ...updated } : null);
          }}
        />
      )}

      {/* ── GENERATION PANEL SLIDE-OVER ── */}
      {generationProject && (
        <GenerationPanel
          project={generationProject}
          onClose={() => setGenerationProject(null)}
          onJobStarted={(projectId) => {
            setProjects(prev => prev.map(p => p.id === projectId ? { ...p, status: 'writing' } : p));
          }}
        />
      )}

      {/* ── MANUSCRIPT EDITOR SLIDE-OVER ── */}
      {editorProject && (
        <ChapterEditor
          project={editorProject}
          onClose={() => setEditorProject(null)}
          onSaved={(updated: any) => {
            setProjects(prev => prev.map(p => p.id === updated.id ? { ...p, ...updated } : p));
            setEditorProject((prev: any) => prev ? { ...prev, ...updated } : null);
          }}
        />
      )}
    </div>
  );
}
