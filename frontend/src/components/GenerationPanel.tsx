import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import {
  BookOpen, Sparkles, Loader2, X, CheckCircle, AlertCircle,
  Zap, PenLine, ChevronDown, ChevronRight, BookText,
  Pause, Play, Square, RefreshCw, DollarSign
} from 'lucide-react';

interface JobEntry {
  jobId: string;
  projectId: string;
  projectTitle: string;
  progress: number;
  status: 'queued' | 'generating' | 'completed' | 'failed' | 'paused' | 'stopped';
  error?: string;
}

interface GenerationPanelProps {
  project: {
    id: string;
    title: string;
    status: string;
    chapterCount: number;
    plot?: object;
    chapters: { wordCount: number; status: string }[];
  };
  onClose: () => void;
  onJobStarted: (projectId: string) => void;
}

export default function GenerationPanel({ project, onClose, onJobStarted }: GenerationPanelProps) {
  const [jobEntry, setJobEntry] = useState<JobEntry | null>(null);
  const [isQueuing, setIsQueuing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [isLogOpen, setIsLogOpen] = useState(true);
  const [logs, setLogs] = useState<string[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<ReturnType<typeof io> | null>(null);

  // Quality Review Pass toggle — defaults to ON (safest quality setting)
  // When ON: adds one extra OpenAI call per chapter for critic/revision pass
  const [enableReviewPass, setEnableReviewPass] = useState(true);

  const completedChapters = project.chapters.filter(c => c.status === 'completed').length;
  const totalWords = project.chapters.reduce((sum, c) => sum + (c.wordCount || 0), 0);

  // Connect to Socket.io on mount and listen for BullMQ events
  useEffect(() => {
    socketRef.current = io('/', { transports: ['websocket'] });

    socketRef.current.on('connect', () => {
      addLog('Socket.io connected — waiting for job events…');
    });

    socketRef.current.on('job-progress', ({ jobId, progress }: { jobId: string; progress: number }) => {
      if (jobId !== project.id) return;
      setJobEntry(prev => prev ? { ...prev, progress, status: 'generating' } : null);
      addLog(`Chapter generation progress: ${progress}%`);
    });

    socketRef.current.on('job-completed', ({ jobId }: { jobId: string }) => {
      if (jobId !== project.id) return;
      setJobEntry(prev => prev ? { ...prev, progress: 100, status: 'completed' } : null);
      setFeedback({ type: 'success', msg: 'All chapters generated successfully!' });
      addLog('✅ Novel generation complete — all chapters written.');
    });

    socketRef.current.on('job-failed', ({ jobId, error }: { jobId: string; error: string }) => {
      if (jobId !== project.id) return;
      setJobEntry(prev => prev ? { ...prev, status: 'failed', error } : null);
      setFeedback({ type: 'error', msg: `Generation failed: ${error}` });
      addLog(`❌ Job failed: ${error}`);
    });

    socketRef.current.on('job-paused', ({ jobId }: { jobId: string }) => {
      if (jobId !== project.id) return;
      setJobEntry(prev => prev ? { ...prev, status: 'paused' } : null);
      addLog(`⏸ Job paused.`);
    });

    socketRef.current.on('job-resumed', ({ jobId }: { jobId: string }) => {
      if (jobId !== project.id) return;
      setJobEntry(prev => prev ? { ...prev, status: 'generating' } : null);
      addLog(`▶ Job resumed.`);
    });

    socketRef.current.on('job-stopped', ({ jobId }: { jobId: string }) => {
      if (jobId !== project.id) return;
      setJobEntry(prev => prev ? { ...prev, status: 'stopped' } : null);
      addLog(`⏹ Job stopped.`);
    });

    return () => {
      socketRef.current?.disconnect();
    };
  }, [project.id]);

  // Auto-scroll logs to bottom
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const addLog = (msg: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [...prev, `[${timestamp}] ${msg}`]);
  };

  // ── PRE-FLIGHT COST ESTIMATE ──────────────────────────────────────────────
  // Formula: targetWordCount × 1.5 tokens/word (rough LLM tokenisation rate)
  // Min cost: input-side only ($0.15/1M tokens for gpt-4o-mini)
  // Max cost: output tokens × 2 passes if review is on ($0.60/1M × 2)
  // These are estimates — actual cost depends on model, exact token count, and passes.
  const targetWords = (project as any).targetWordCount || 80000;
  const estimatedTokens = targetWords * 1.5;
  const costMin = (estimatedTokens / 1_000_000) * 0.15;
  const costMax = enableReviewPass
    ? (estimatedTokens / 1_000_000) * 0.60 * 2
    : (estimatedTokens / 1_000_000) * 0.60;

  const handleStartGeneration = async () => {
    setIsQueuing(true);
    setFeedback(null);
    setLogs([]);

    try {
      addLog(`Queuing novel generation job for "${project.title}"…`);
      addLog(`Review pass: ${enableReviewPass ? 'ON' : 'OFF'}`);
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/projects/${project.id}/generate-novel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ enableReviewPass }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Failed to queue generation job');

      setJobEntry({
        jobId: data.jobId || project.id,
        projectId: project.id,
        projectTitle: project.title,
        progress: 0,
        status: 'queued',
      });

      setFeedback({ type: 'success', msg: data.message });
      addLog(`Job queued successfully (ID: ${data.jobId}). Worker is processing…`);
      addLog('Chapters will be written sequentially. You can close this panel — generation continues in the background.');
      onJobStarted(project.id);
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err.message });
      addLog(`❌ Error: ${err.message}`);
    } finally {
      setIsQueuing(false);
    }
  };

  const handleControl = (action: 'pause' | 'resume' | 'stop') => {
    if (!jobEntry || !socketRef.current) return;
    addLog(`Sending ${action} command...`);
    socketRef.current.emit(`${action}-job`, { jobId: jobEntry.jobId });
  };

  const handleRetry = () => {
    addLog(`Retrying failed job...`);
    handleStartGeneration();
  };

  const isAlreadyWriting = project.status === 'writing';
  const hasPlot = !!project.plot;

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm" onClick={onClose} />

      {/* Slide-over Panel */}
      <div className="relative ml-auto w-full max-w-xl h-full bg-[#0a0a0d] border-l border-slate-800 flex flex-col shadow-2xl overflow-hidden">
        {/* Ambient glow */}
        <div className="absolute top-0 right-0 w-56 h-56 bg-fuchsia-700/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 left-0 w-48 h-48 bg-violet-700/5 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80 shrink-0 bg-[#0b0b0f]/80 backdrop-blur-md relative z-10">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-fuchsia-600/15 border border-fuchsia-500/20 flex items-center justify-center">
              <PenLine className="w-4 h-4 text-fuchsia-400" />
            </div>
            <div>
              <h2 className="font-bold text-slate-100 text-sm leading-tight">{project.title}</h2>
              <span className="text-[10px] text-slate-500">Novel Generation — BullMQ Background Worker</span>
            </div>
          </div>
          <button id="btn-close-generation" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-500 hover:text-slate-300 transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 relative z-10">

          {/* Status Cards Row */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 bg-slate-900/50 border border-slate-800/60 rounded-xl text-center">
              <span className="text-slate-500 text-[10px] font-medium uppercase tracking-wider block">Chapters</span>
              <span className="font-bold text-slate-200 text-lg leading-tight">{completedChapters}<span className="text-slate-600 text-sm">/{project.chapterCount}</span></span>
            </div>
            <div className="p-3 bg-slate-900/50 border border-slate-800/60 rounded-xl text-center">
              <span className="text-slate-500 text-[10px] font-medium uppercase tracking-wider block">Words</span>
              <span className="font-bold text-slate-200 text-lg leading-tight">{(totalWords / 1000).toFixed(1)}<span className="text-slate-600 text-sm">k</span></span>
            </div>
            <div className="p-3 bg-slate-900/50 border border-slate-800/60 rounded-xl text-center">
              <span className="text-slate-500 text-[10px] font-medium uppercase tracking-wider block">Est. Cost</span>
              {/* Estimated API cost (token usage × model price). Rough estimate: 1 word ~ 1.3 tokens. GPT-4o-mini is ~$0.15/1M output tokens */}
              <span className="font-bold text-emerald-400 text-lg leading-tight flex items-center justify-center">
                <DollarSign className="w-3.5 h-3.5" />
                {((totalWords * 1.3) / 1000000 * 0.6).toFixed(3)} {/* Using rough blended price $0.6/1M */}
              </span>
            </div>
            <div className="p-3 bg-slate-900/50 border border-slate-800/60 rounded-xl text-center">
              <span className="text-slate-500 text-[10px] font-medium uppercase tracking-wider block">Status</span>
              <span className={`font-bold text-sm leading-tight block mt-0.5 capitalize ${
                project.status === 'completed' ? 'text-emerald-400' :
                project.status === 'writing' ? 'text-violet-400' : 'text-slate-400'
              }`}>{project.status}</span>
            </div>
          </div>

          {/* Architecture Info */}
          <div className="p-4 bg-slate-900/30 border border-slate-800/40 rounded-xl space-y-2">
            <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1.5">
              <Zap className="w-3 h-3 text-violet-400" />
              <span>Background Worker Architecture</span>
            </h4>
            <ul className="text-[11px] text-slate-500 space-y-1.5 leading-relaxed">
              <li className="flex items-start space-x-1.5">
                <span className="text-violet-400 mt-0.5 shrink-0">→</span>
                <span>Generation jobs are queued in <strong className="text-slate-400">Redis (BullMQ)</strong> and processed by a Node.js worker — <em>not</em> tied to your HTTP connection.</span>
              </li>
              <li className="flex items-start space-x-1.5">
                <span className="text-violet-400 mt-0.5 shrink-0">→</span>
                <span>Closing this panel or your browser <strong className="text-slate-400">does not cancel</strong> the job. It continues writing in the background.</span>
              </li>
              <li className="flex items-start space-x-1.5">
                <span className="text-violet-400 mt-0.5 shrink-0">→</span>
                <span>Each chapter is <strong className="text-slate-400">saved to MongoDB immediately</strong> after generation — preventing data loss on failures.</span>
              </li>
              <li className="flex items-start space-x-1.5">
                <span className="text-violet-400 mt-0.5 shrink-0">→</span>
                <span>Live progress is pushed via <strong className="text-slate-400">Socket.io</strong> when the panel is open.</span>
              </li>
            </ul>
          </div>

          {/* Guard: no plot yet */}
          {!hasPlot && (
            <div className="p-4 bg-amber-950/20 border border-amber-800/30 rounded-xl flex items-start space-x-3">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-semibold text-amber-300">Plot structure required</p>
                <p className="text-amber-500/80 mt-0.5">Open "Plot & Outline" and generate the plot structure first before writing the novel.</p>
              </div>
            </div>
          )}

          {/* ── PRE-FLIGHT ESTIMATE + REVIEW TOGGLE ── */}
          {hasPlot && !isAlreadyWriting && (
            <div className="p-4 bg-slate-900/40 border border-slate-800/50 rounded-xl space-y-3">
              {/* Cost estimate */}
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center space-x-1.5">
                  <DollarSign className="w-3 h-3 text-emerald-500" />
                  <span>Pre-flight Cost Estimate</span>
                </span>
                <span className="text-xs font-mono text-emerald-400 font-bold">
                  ~${costMin.toFixed(3)} – ${costMax.toFixed(3)}
                </span>
              </div>
              <p className="text-[10px] text-slate-600 leading-relaxed">
                Based on {targetWords.toLocaleString()} target words × 1.5 tokens/word
                {enableReviewPass ? ' × 2 passes (generation + review)' : ' × 1 pass (generation only)'}.
                Priced at gpt-4o-mini rates. Actual cost may vary.
              </p>

              {/* Quality Review Pass toggle */}
              <label
                htmlFor="toggle-review-pass"
                className="flex items-start space-x-3 cursor-pointer group"
              >
                <div className="relative mt-0.5 shrink-0">
                  <input
                    id="toggle-review-pass"
                    type="checkbox"
                    checked={enableReviewPass}
                    onChange={e => setEnableReviewPass(e.target.checked)}
                    className="sr-only"
                  />
                  <div className={`w-8 h-4 rounded-full transition-colors ${
                    enableReviewPass ? 'bg-violet-600' : 'bg-slate-700'
                  }`} />
                  <div className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform ${
                    enableReviewPass ? 'translate-x-4' : 'translate-x-0'
                  }`} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-300 group-hover:text-slate-100 transition">
                    Quality Review Pass
                    <span className={`ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      enableReviewPass
                        ? 'bg-violet-900/60 text-violet-400'
                        : 'bg-slate-800 text-slate-500'
                    }`}>{enableReviewPass ? 'ON' : 'OFF'}</span>
                  </p>
                  <p className="text-[10px] text-slate-600 mt-0.5 leading-relaxed">
                    {enableReviewPass
                      ? 'Each chapter is reviewed by a critic agent for POV errors, contradictions & weak transitions before saving. Recommended.'
                      : 'Chapters are saved without review — faster and cheaper, but may contain inconsistencies.'}
                  </p>
                </div>
              </label>
            </div>
          )}

          {/* Main Action Button */}
          <button
            id={`btn-write-novel-${project.id}`}
            onClick={handleStartGeneration}
            disabled={isQueuing || isAlreadyWriting || !hasPlot}
            className="w-full flex items-center justify-center space-x-2 px-4 py-3.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-violet-600 text-white font-bold text-sm hover:from-fuchsia-500 hover:to-violet-500 transition shadow-lg disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isQueuing ? (
              <><Loader2 className="w-4 h-4 animate-spin" /><span>Queuing Job…</span></>
            ) : isAlreadyWriting ? (
              <><Loader2 className="w-4 h-4 animate-spin" /><span>Generation In Progress…</span></>
            ) : (
              <><Sparkles className="w-4 h-4" /><span>{completedChapters > 0 ? 'Continue Generating Novel' : 'Start Writing Novel'}</span></>
            )}
          </button>

          {/* Feedback banner */}
          {feedback && (
            <div className={`flex items-start space-x-2 text-xs px-3 py-2.5 rounded-xl ${
              feedback.type === 'success'
                ? 'bg-emerald-950/40 border border-emerald-800/30 text-emerald-400'
                : 'bg-rose-950/30 border border-rose-800/30 text-rose-400'
            }`}>
              {feedback.type === 'success' ? <CheckCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
              <span>{feedback.msg}</span>
            </div>
          )}

          {/* Job Progress */}
          {jobEntry && (
            <div className="border border-slate-800/60 rounded-xl overflow-hidden">
              <div className="px-4 py-3 bg-slate-900/60 border-b border-slate-800/60 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <BookOpen className="w-3.5 h-3.5 text-violet-400" />
                  <span className="text-xs font-semibold text-slate-300">Active Job</span>
                  <span className="font-mono text-[10px] text-slate-600">#{jobEntry.jobId}</span>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border ${
                  jobEntry.status === 'completed' ? 'bg-emerald-950/50 border-emerald-800/30 text-emerald-400' :
                  jobEntry.status === 'failed' ? 'bg-rose-950/50 border-rose-800/30 text-rose-400' :
                  jobEntry.status === 'paused' ? 'bg-amber-950/50 border-amber-800/30 text-amber-400' :
                  jobEntry.status === 'stopped' ? 'bg-slate-900 border-slate-800 text-slate-500' :
                  jobEntry.status === 'generating' ? 'bg-violet-950/60 border-violet-800/40 text-violet-400 animate-pulse' :
                  'bg-slate-800 border-slate-700 text-slate-500'
                }`}>{jobEntry.status}</span>
              </div>
              <div className="p-4 bg-slate-950/40 space-y-3">
                <div className="space-y-2">
                  <div className="flex justify-between text-[10px] font-mono text-slate-500">
                    <span>Progress</span>
                    <span>{jobEntry.progress}%</span>
                  </div>
                  <div className="h-2 bg-slate-900 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 transition-all duration-500"
                      style={{ width: `${jobEntry.progress}%` }}
                    />
                  </div>
                </div>
                
                {/* Controls */}
                <div className="flex items-center justify-between border-t border-slate-800/50 pt-3">
                  <div className="flex items-center space-x-2">
                    <button 
                      onClick={() => handleControl(jobEntry.status === 'paused' ? 'resume' : 'pause')}
                      disabled={jobEntry.status === 'completed' || jobEntry.status === 'failed' || jobEntry.status === 'stopped'}
                      className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition disabled:opacity-50"
                      title={jobEntry.status === 'paused' ? 'Resume' : 'Pause'}
                    >
                      {jobEntry.status === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                    </button>
                    <button 
                      onClick={() => handleControl('stop')}
                      disabled={jobEntry.status === 'completed' || jobEntry.status === 'failed' || jobEntry.status === 'stopped'}
                      className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition disabled:opacity-50"
                      title="Stop"
                    >
                      <Square className="w-4 h-4" />
                    </button>
                  </div>
                  
                  {jobEntry.status === 'failed' && (
                    <button 
                      onClick={handleRetry}
                      className="flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-rose-950/50 border border-rose-900/50 text-rose-400 hover:bg-rose-900/50 transition text-xs font-medium"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry Failed Job</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Live Logs */}
          {logs.length > 0 && (
            <div className="border border-slate-800/60 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setIsLogOpen(!isLogOpen)}
                className="w-full flex items-center justify-between px-4 py-2.5 bg-slate-900/60 border-b border-slate-800/60 text-xs text-slate-400 font-semibold hover:bg-slate-900 transition"
              >
                <div className="flex items-center space-x-2">
                  <BookText className="w-3.5 h-3.5 text-slate-500" />
                  <span>Worker Logs</span>
                  <span className="px-1.5 py-0.5 bg-slate-800 rounded text-[10px] font-mono text-slate-500">{logs.length}</span>
                </div>
                {isLogOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </button>
              {isLogOpen && (
                <div className="bg-slate-950/60 p-3 max-h-52 overflow-y-auto font-mono text-[11px] space-y-1">
                  {logs.map((log, i) => (
                    <div key={i} className="text-slate-500 leading-relaxed">{log}</div>
                  ))}
                  <div ref={logEndRef} />
                </div>
              )}
            </div>
          )}

          {/* Chapter completion grid */}
          {project.chapters.length > 0 && (
            <div>
              <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Chapter Status</h4>
              <div className="grid grid-cols-10 gap-1">
                {project.chapters.map((ch, idx) => (
                  <div
                    key={idx}
                    title={`Chapter ${idx + 1}: ${ch.status}`}
                    className={`h-2.5 rounded-sm transition-all ${
                      ch.status === 'completed' ? 'bg-emerald-500' :
                      ch.status === 'generating' ? 'bg-violet-500 animate-pulse' :
                      'bg-slate-800'
                    }`}
                  />
                ))}
              </div>
              <div className="flex justify-between text-[10px] text-slate-600 mt-1 font-mono">
                <span>Ch 1</span>
                <span>Ch {project.chapters.length}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
