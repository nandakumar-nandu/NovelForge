import { useState } from 'react';
import {
  BookOpen, Sparkles, ChevronDown, ChevronRight, Loader2, X,
  User, MapPin, Target, CheckCircle, AlertCircle, Zap
} from 'lucide-react';

interface PlotStructure {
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

interface ChapterOutline {
  chapterNumber: number;
  title: string;
  synopsis: string;
  povCharacter?: string;
  keyEvents: string[];
  status: string;
  
  // Detailed fields
  location?: string;
  purpose?: string;
  conflict?: string;
  characterDevelopment?: string;
  informationRevealed?: string;
  closingHook?: string;
  targetWordCount?: number;
  continuityFactsNeeded?: string[];
}

interface Chapter {
  id: string;
  number: number;
  title: string;
  outline: ChapterOutline;
  status: string;
}

interface Project {
  id: string;
  title: string;
  genre: string;
  tone: string;
  summary: string;
  targetWordCount: number;
  chapterCount: number;
  plot?: PlotStructure;
  chapters: Chapter[];
}

interface PlotOutlinePanelProps {
  project: Project;
  onClose: () => void;
  onSaved: (updated: Project) => void;
}

export default function PlotOutlinePanel({ project, onClose, onSaved }: PlotOutlinePanelProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [expandedChapter, setExpandedChapter] = useState<number | null>(null);
  const [plotOpen, setPlotOpen] = useState(true);

  // ── Generate Plot & Outlines ──────────────────────────────────────────────
  const handleGenerate = async () => {
    setIsGenerating(true);
    setFeedback(null);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/projects/${project.id}/generate-plot`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Plot generation failed');
      
      setFeedback({ type: 'success', msg: data.message });
      onSaved(data.project);
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err.message });
    } finally {
      setIsGenerating(false);
    }
  };

  const hasPlot = !!project.plot;
  const hasOutlines = project.chapters.some(c => c.outline && c.outline.purpose);

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm" onClick={onClose} />

      {/* Slide-over Panel */}
      <div className="relative ml-auto w-full max-w-2xl h-full bg-[#0b0b0e] border-l border-slate-800 flex flex-col shadow-2xl overflow-hidden">
        
        {/* Ambient glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-violet-600/5 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80 shrink-0 bg-[#0d0d11]/80 backdrop-blur-md relative z-10">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-violet-600/15 border border-violet-500/20 flex items-center justify-center">
              <BookOpen className="w-4 h-4 text-violet-400" />
            </div>
            <div>
              <h2 className="font-bold text-slate-100 text-sm leading-tight">{project.title}</h2>
              <span className="text-[10px] text-slate-500">Plot Structure &amp; Chapter Outlining</span>
            </div>
          </div>
          <button id="btn-close-plot" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-500 hover:text-slate-300 transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Generate Bar */}
        <div className="px-6 py-3 border-b border-slate-800/60 bg-slate-950/40 shrink-0 relative z-10 flex items-center justify-between">
          <button
            id="btn-generate-plot"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-semibold text-xs hover:from-violet-500 hover:to-fuchsia-500 transition shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <><Loader2 className="w-3.5 h-3.5 animate-spin" /><span>Structuring Plot…</span></>
            ) : (
              <><Sparkles className="w-3.5 h-3.5" /><span>{hasPlot ? 'Regenerate Plot & Outlines' : 'Generate Plot & Chapter Outlines'}</span></>
            )}
          </button>
          {hasOutlines && (
            <span className="px-2 py-0.5 rounded bg-violet-900/60 border border-violet-800/40 text-[10px] font-bold text-violet-400">
              {project.chapters.length} Chapter Outlines scaffolded
            </span>
          )}
        </div>

        {/* Feedback banner */}
        {feedback && (
          <div className="px-6 py-2 bg-slate-950/40 border-b border-slate-800/60 relative z-10">
            <div className={`flex items-center space-x-2 text-xs px-3 py-2 rounded-lg ${
              feedback.type === 'success'
                ? 'bg-emerald-950/40 border border-emerald-800/30 text-emerald-400'
                : 'bg-rose-950/30 border border-rose-800/30 text-rose-400'
            }`}>
              {feedback.type === 'success' ? <CheckCircle className="w-3.5 h-3.5 shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
              <span>{feedback.msg}</span>
            </div>
          </div>
        )}

        {/* Main Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 relative z-10">
          
          {/* Empty State */}
          {!hasPlot && !isGenerating && (
            <div className="flex flex-col items-center justify-center py-20 space-y-4 text-center">
              <div className="w-16 h-16 rounded-2xl bg-violet-950/30 border border-violet-800/20 flex items-center justify-center">
                <BookOpen className="w-7 h-7 text-violet-500" />
              </div>
              <div>
                <p className="text-slate-300 font-semibold">No Plot Structure yet</p>
                <p className="text-slate-500 text-sm mt-1 max-w-xs">
                  Generate your book's master dramatic arc and detailed chapter synopses from the concept summary.
                </p>
              </div>
            </div>
          )}

          {/* Structuring Progress */}
          {isGenerating && (
            <div className="space-y-3">
              {['Analyzing premise and theme…', 'Mapping three-act turning points…', 'Distributing chapter word counts…', 'Writing detailed scene-by-scene blueprints…'].map((step, i) => (
                <div key={i} className="flex items-center space-x-3 p-3 bg-slate-900/40 border border-slate-800/60 rounded-xl animate-pulse">
                  <Loader2 className="w-4 h-4 text-violet-500 animate-spin shrink-0" />
                  <span className="text-xs text-slate-400">{step}</span>
                </div>
              ))}
            </div>
          )}

          {/* Plot & Outlines Display */}
          {hasPlot && !isGenerating && (
            <>
              {/* High-Level Plot Section */}
              <div className="border border-slate-800/60 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setPlotOpen(!plotOpen)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-slate-900/60 hover:bg-slate-900 transition text-left"
                >
                  <div className="flex items-center space-x-2.5">
                    <span className="text-violet-400"><Target className="w-4 h-4" /></span>
                    <span className="font-semibold text-slate-200 text-sm">Master Plot Structure</span>
                  </div>
                  <span className="text-slate-500">
                    {plotOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </span>
                </button>
                {plotOpen && (
                  <div className="border-t border-slate-800/60 bg-slate-950/40 p-4 space-y-3.5 text-xs text-slate-300">
                    <div>
                      <span className="text-[10px] font-bold text-violet-400 uppercase tracking-wider block">Opening Hook</span>
                      <p className="mt-0.5 leading-relaxed">{project.plot?.openingHook}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-violet-400 uppercase tracking-wider block">Inciting Incident</span>
                      <p className="mt-0.5 leading-relaxed">{project.plot?.incitingIncident}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-violet-400 uppercase tracking-wider block">Main Conflict</span>
                      <p className="mt-0.5 leading-relaxed">{project.plot?.mainConflict}</p>
                    </div>
                    {project.plot?.turningPoints && project.plot.turningPoints.length > 0 && (
                      <div>
                        <span className="text-[10px] font-bold text-violet-400 uppercase tracking-wider block">Turning Points</span>
                        <ul className="list-disc pl-4 mt-1 space-y-1.5">
                          {project.plot.turningPoints.map((tp, idx) => (
                            <li key={idx} className="leading-relaxed">{tp}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-4 border-t border-slate-800/40 pt-3">
                      <div>
                        <span className="text-[10px] font-bold text-violet-400 uppercase tracking-wider block">Midpoint</span>
                        <p className="mt-0.5 leading-relaxed">{project.plot?.midpoint}</p>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-violet-400 uppercase tracking-wider block">Major Reversal</span>
                        <p className="mt-0.5 leading-relaxed">{project.plot?.majorReversal}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4 border-t border-slate-800/40 pt-3">
                      <div>
                        <span className="text-[10px] font-bold text-violet-400 uppercase tracking-wider block">Lowest Point</span>
                        <p className="mt-0.5 leading-relaxed">{project.plot?.lowestPoint}</p>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-violet-400 uppercase tracking-wider block">Climax</span>
                        <p className="mt-0.5 leading-relaxed">{project.plot?.climax}</p>
                      </div>
                    </div>
                    <div className="border-t border-slate-800/40 pt-3">
                      <span className="text-[10px] font-bold text-violet-400 uppercase tracking-wider block">Resolution</span>
                      <p className="mt-0.5 leading-relaxed">{project.plot?.resolution}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Collapsible Chapter Outlines List */}
              <div className="space-y-2.5">
                <h3 className="font-semibold text-slate-200 text-sm flex items-center space-x-2">
                  <Zap className="w-4 h-4 text-violet-400" />
                  <span>Collapsible Chapter Outlines</span>
                </h3>

                <div className="space-y-2">
                  {project.chapters.map((ch) => {
                    const isOpen = expandedChapter === ch.number;
                    const o = ch.outline;

                    return (
                      <div
                        key={ch.id}
                        className={`border rounded-xl overflow-hidden transition-colors ${
                          isOpen ? 'bg-[#0f0f14] border-violet-800/40' : 'bg-slate-900/30 border-slate-800/60 hover:border-slate-800'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setExpandedChapter(isOpen ? null : ch.number)}
                          className="w-full flex items-center justify-between px-4 py-3 text-left"
                        >
                          <div className="flex items-center space-x-3 flex-1 min-w-0">
                            <span className="font-mono text-xs text-violet-500 font-bold">Ch {ch.number}</span>
                            <span className="font-semibold text-slate-200 text-sm truncate">{ch.title}</span>
                            {o?.povCharacter && (
                              <span className="px-2 py-0.5 rounded bg-slate-800/60 text-slate-400 text-[10px] font-medium shrink-0">
                                POV: {o.povCharacter}
                              </span>
                            )}
                            {o?.targetWordCount && (
                              <span className="px-2 py-0.5 rounded bg-slate-800/60 text-slate-500 text-[10px] font-mono shrink-0">
                                {o.targetWordCount.toLocaleString()} words
                              </span>
                            )}
                          </div>
                          <span className="text-slate-500">
                            {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                          </span>
                        </button>

                        {isOpen && (
                          <div className="border-t border-slate-800/60 bg-slate-950/40 p-4 space-y-4 text-xs text-slate-300 leading-relaxed">
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block flex items-center space-x-1">
                                  <MapPin className="w-3 h-3 text-violet-400" />
                                  <span>Setting / Location</span>
                                </span>
                                <span className="text-slate-300 block mt-0.5 font-medium">{o?.location || 'Unspecified'}</span>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block flex items-center space-x-1">
                                  <User className="w-3 h-3 text-violet-400" />
                                  <span>POV Character</span>
                                </span>
                                <span className="text-slate-300 block mt-0.5 font-medium">{o?.povCharacter || 'Unspecified'}</span>
                              </div>
                            </div>

                            <div>
                              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Narrative Purpose</span>
                              <p className="text-slate-300 mt-0.5">{o?.purpose || o?.synopsis}</p>
                            </div>

                            {o?.keyEvents && o.keyEvents.length > 0 && (
                              <div>
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Scene Events &amp; Action Beats</span>
                                <ul className="list-disc pl-4 mt-1 space-y-1 text-slate-400">
                                  {o.keyEvents.map((evt, idx) => (
                                    <li key={idx}>{evt}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            <div>
                              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Tension &amp; Conflict</span>
                              <p className="text-slate-300 mt-0.5">{o?.conflict || 'Internal/External struggle details not generated'}</p>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Character Development</span>
                                <p className="text-slate-300 mt-0.5">{o?.characterDevelopment || 'N/A'}</p>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Information Revealed</span>
                                <p className="text-slate-300 mt-0.5">{o?.informationRevealed || 'N/A'}</p>
                              </div>
                            </div>

                            <div>
                              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Closing Hook</span>
                              <p className="text-slate-300 mt-0.5">{o?.closingHook || 'N/A'}</p>
                            </div>

                            {o?.continuityFactsNeeded && o.continuityFactsNeeded.length > 0 && (
                              <div className="border-t border-slate-800/40 pt-3">
                                <span className="text-[10px] font-bold text-amber-500/80 uppercase tracking-wider block flex items-center space-x-1">
                                  <AlertCircle className="w-3 h-3 text-amber-500" />
                                  <span>Continuity Facts Needed</span>
                                </span>
                                <ul className="list-disc pl-4 mt-1 space-y-1 text-slate-400">
                                  {o.continuityFactsNeeded.map((fact, idx) => (
                                    <li key={idx}>{fact}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

        </div>
      </div>
    </div>
  );
}
