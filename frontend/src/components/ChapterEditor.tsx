import { useState, useEffect } from 'react';
import { X, ChevronRight, Save, History, RefreshCw, AlertCircle, Loader2 } from 'lucide-react';

interface Chapter {
  id: string;
  number: number;
  title: string;
  content: string;
  originalContent?: string;
  status: string;
  wordCount: number;
}

interface ChapterEditorProps {
  project: any;
  onClose: () => void;
  onSaved: (updatedProject: any) => void;
}

export default function ChapterEditor({ project, onClose, onSaved }: ChapterEditorProps) {
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(
    project.chapters.length > 0 ? project.chapters[0].id : null
  );
  const [content, setContent] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);

  const selectedChapter = project.chapters.find((c: Chapter) => c.id === selectedChapterId) as Chapter | undefined;

  // Initialize content when selecting a new chapter
  useEffect(() => {
    if (selectedChapter) {
      setContent(selectedChapter.content || '');
      setShowOriginal(false);
      setFeedback(null);
    }
  }, [selectedChapterId, project.chapters]);

  const handleSelectChapter = (chapterId: string) => {
    setSelectedChapterId(chapterId);
    const chapter = project.chapters.find((c: Chapter) => c.id === chapterId);
    setContent(chapter?.content || '');
    setShowOriginal(false);
    setFeedback(null);
  };

  const handleSave = async () => {
    if (!selectedChapter) return;
    setIsSaving(true);
    setFeedback(null);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/projects/${project.id}/chapters/${selectedChapter.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ content })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save chapter');
      
      onSaved(data.project);
      setFeedback({ type: 'success', msg: 'Chapter saved successfully!' });
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err.message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRegenerate = async () => {
    if (!selectedChapter) return;
    if (!confirm('Are you sure you want to regenerate this chapter? This will queue a new job.')) return;
    
    setIsRegenerating(true);
    setFeedback(null);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/projects/${project.id}/chapters/${selectedChapter.id}/regenerate`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to regenerate chapter');
      
      onSaved(data.project);
      setFeedback({ type: 'success', msg: 'Regeneration job queued. Check the dashboard!' });
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err.message });
    } finally {
      setIsRegenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex bg-[#0a0a0d]">
      {/* Sidebar: Chapter List */}
      <div className="w-80 border-r border-slate-800 flex flex-col bg-[#0b0b0f]">
        <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
          <h2 className="font-bold text-slate-100 truncate">{project.title}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-500 hover:text-slate-300">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {project.chapters.map((chapter: Chapter) => (
            <button
              key={chapter.id}
              onClick={() => handleSelectChapter(chapter.id)}
              className={`w-full text-left px-3 py-2.5 rounded-lg transition text-sm flex items-center justify-between ${
                selectedChapterId === chapter.id
                  ? 'bg-violet-900/40 text-violet-300 border border-violet-800/50'
                  : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-300 border border-transparent'
              }`}
            >
              <div className="truncate">
                <span className="font-mono text-[10px] uppercase text-slate-500 mr-2">Ch {chapter.number}</span>
                <span className="font-medium truncate">{chapter.title}</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 opacity-50 shrink-0" />
            </button>
          ))}
        </div>
      </div>

      {/* Main Editor Area */}
      <div className="flex-1 flex flex-col relative overflow-hidden bg-[#0a0a0d]">
        {/* Ambient glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-fuchsia-700/5 rounded-full blur-3xl pointer-events-none" />
        
        {selectedChapter ? (
          <>
            {/* Toolbar */}
            <div className="flex items-center justify-between p-4 border-b border-slate-800/80 bg-[#0b0b0f]/50 backdrop-blur-sm z-10">
              <div>
                <h3 className="font-bold text-slate-200">Chapter {selectedChapter.number}: {selectedChapter.title}</h3>
                <p className="text-xs text-slate-500 mt-1">{selectedChapter.wordCount} words • {selectedChapter.status}</p>
              </div>
              <div className="flex items-center space-x-3">
                {selectedChapter.originalContent && (
                  <button
                    onClick={() => setShowOriginal(!showOriginal)}
                    className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition border ${
                      showOriginal 
                        ? 'bg-amber-950/40 border-amber-800 text-amber-400'
                        : 'bg-slate-900 border-slate-700 hover:bg-slate-800 text-slate-400'
                    }`}
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>{showOriginal ? 'Viewing Original' : 'View Original'}</span>
                  </button>
                )}
                
                <button
                  onClick={handleRegenerate}
                  disabled={isRegenerating || isSaving}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 border border-slate-700 hover:bg-slate-800 hover:text-violet-400 text-slate-300 transition disabled:opacity-50"
                  title="Re-runs generation for ONE chapter only, using the SAME story bible and continuity ledger."
                >
                  {isRegenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  <span>Regenerate Chapter</span>
                </button>
                
                <button
                  onClick={handleSave}
                  disabled={isSaving || isRegenerating || showOriginal}
                  className="flex items-center space-x-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600/20 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-600/30 transition disabled:opacity-50"
                >
                  {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>Save Edits</span>
                </button>
              </div>
            </div>

            {/* Feedback */}
            {feedback && (
              <div className={`mx-4 mt-4 p-3 rounded-lg flex items-center space-x-2 text-sm z-10 ${
                feedback.type === 'success' ? 'bg-emerald-950/50 text-emerald-400 border border-emerald-900' : 'bg-rose-950/50 text-rose-400 border border-rose-900'
              }`}>
                <AlertCircle className="w-4 h-4" />
                <span>{feedback.msg}</span>
              </div>
            )}

            {/* Editor Textarea */}
            <div className="flex-1 p-4 relative z-10">
              <textarea
                value={showOriginal ? selectedChapter.originalContent : content}
                onChange={(e) => !showOriginal && setContent(e.target.value)}
                disabled={showOriginal}
                placeholder="Chapter content will appear here..."
                className="w-full h-full bg-slate-950/50 border border-slate-800 rounded-xl p-6 text-slate-300 font-serif leading-relaxed resize-none focus:outline-none focus:border-violet-500/50 focus:ring-1 focus:ring-violet-500/50 transition"
              />
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-500">
            Select a chapter from the sidebar to view or edit its contents.
          </div>
        )}
      </div>
    </div>
  );
}
