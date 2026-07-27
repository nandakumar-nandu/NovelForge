import React, { useState, useCallback, useEffect } from 'react';
import {
  BookMarked, User, MapPin, Scroll, Sparkles, ChevronDown, ChevronRight,
  Save, Loader2, AlertCircle, CheckCircle, X,
  Globe, Users, Eye, EyeOff
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface CharacterEntry {
  id: string;
  name: string;
  role: string;
  description: string;
  appearance: string;
  backstory: string;
  personality: string;
  keyRelationships: string;
  arcOverview: string;
  continuityNotes: string;
  
  // New fields from Commit 3
  age?: string;
  strengths?: string[];
  flaws?: string[];
  fears?: string[];
  goals?: string[];
  motivations?: string;
  secrets?: string;
}

interface LocationEntry {
  id: string;
  name: string;
  description: string;
  loreContext: string;
}

interface LoreEntry {
  id: string;
  title: string;
  content: string;
}

interface StoryBible {
  characters: CharacterEntry[];
  locations: LocationEntry[];
  lore: LoreEntry[];
  styleGuide: string;

  // New fields from Commit 3
  worldRules?: string;
  history?: string;
  timeline?: string;
  magicTechRules?: string;
  namingConventions?: string;
  factions?: Array<{ name: string; description: string; goals: string; members: string }>;
  terminology?: Record<string, string>;
}

interface Project {
  id: string;
  title: string;
  genre: string;
  tone: string;
  storyBible: StoryBible;
}

interface BibleEditorProps {
  project: Project;
  onClose: () => void;
  onSaved: (updated: Project) => void;
}

// ─── Utility Components ────────────────────────────────────────────────────────

/** Animated collapsible section wrapper */
function CollapsibleSection({
  title, icon, badge, defaultOpen = false, children
}: {
  title: string;
  icon: React.ReactNode;
  badge?: string | number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-slate-800/60 rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 bg-slate-900/60 hover:bg-slate-900 transition text-left"
      >
        <div className="flex items-center space-x-2.5">
          <span className="text-violet-400">{icon}</span>
          <span className="font-semibold text-slate-200 text-sm">{title}</span>
          {badge !== undefined && (
            <span className="px-1.5 py-0.5 rounded bg-violet-900/60 border border-violet-800/40 text-[10px] font-bold text-violet-400">
              {badge}
            </span>
          )}
        </div>
        <span className="text-slate-500">
          {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </span>
      </button>
      {open && (
        <div className="border-t border-slate-800/60 bg-slate-950/40 p-4 space-y-3">
          {children}
        </div>
      )}
    </div>
  );
}

/** Labelled editable textarea field with secure hide/reveal logic */
function EditableField({
  label, value, onChange, rows = 3, mono = false, secret = false
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  mono?: boolean;
  secret?: boolean;
}) {
  const [showSecret, setShowSecret] = useState(false);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{label}</label>
        {secret && (
          <button
            type="button"
            onClick={() => setShowSecret(s => !s)}
            className="text-[10px] text-slate-600 hover:text-slate-400 flex items-center space-x-1 transition"
          >
            {showSecret ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            <span>{showSecret ? 'Hide' : 'Reveal'}</span>
          </button>
        )}
      </div>
      <textarea
        value={secret && !showSecret ? '••••••••' : value}
        onChange={e => {
          if (secret && !showSecret) return;
          onChange(e.target.value);
        }}
        readOnly={secret && !showSecret}
        rows={rows}
        className={`w-full bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-violet-600 transition resize-y leading-relaxed ${mono ? 'font-mono' : ''}`}
      />
    </div>
  );
}

// ─── Character Card ───────────────────────────────────────────────────────────

function CharacterCard({ char, index, onChange }: {
  char: CharacterEntry;
  index: number;
  onChange: (updated: CharacterEntry) => void;
}) {
  const set = (key: keyof CharacterEntry) => (v: string) => onChange({ ...char, [key]: v });

  const setArray = (key: keyof CharacterEntry) => (v: string) => {
    const arr = v.split(',').map(s => s.trim()).filter(Boolean);
    onChange({ ...char, [key]: arr });
  };

  const getArrayVal = (key: keyof CharacterEntry) => {
    const val = char[key];
    if (Array.isArray(val)) return val.join(', ');
    return '';
  };

  return (
    <CollapsibleSection
      title={char.name || `Character ${index + 1}`}
      icon={<User className="w-4 h-4" />}
      defaultOpen={index === 0}
    >
      <div className="grid grid-cols-3 gap-3">
        <EditableField label="Name (canonical)" value={char.name} onChange={set('name')} rows={1} />
        <EditableField label="Role" value={char.role} onChange={set('role')} rows={1} />
        <EditableField label="Age" value={char.age || ''} onChange={set('age')} rows={1} />
      </div>
      <EditableField label="Physical Description" value={char.appearance || ''} onChange={set('appearance')} rows={3} />
      <EditableField label="Personality" value={char.description || ''} onChange={set('description')} rows={3} />
      <EditableField label="Voice Patterns & Speech Quirks" value={char.personality || ''} onChange={set('personality')} rows={2} />
      <div className="grid grid-cols-2 gap-3">
        <EditableField label="Strengths (comma-separated)" value={getArrayVal('strengths')} onChange={setArray('strengths')} rows={2} />
        <EditableField label="Flaws (comma-separated)" value={getArrayVal('flaws')} onChange={setArray('flaws')} rows={2} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <EditableField label="Fears (comma-separated)" value={getArrayVal('fears')} onChange={setArray('fears')} rows={2} />
        <EditableField label="Goals (comma-separated)" value={getArrayVal('goals')} onChange={setArray('goals')} rows={2} />
      </div>
      <EditableField label="Motivations" value={char.motivations || ''} onChange={set('motivations')} rows={3} />
      <EditableField label="Secrets" value={char.secrets || ''} onChange={set('secrets')} rows={2} secret />
      <EditableField label="Backstory" value={char.backstory || ''} onChange={set('backstory')} rows={4} />
      <EditableField label="Character Arc" value={char.arcOverview || ''} onChange={set('arcOverview')} rows={3} />
      <EditableField label="Key Relationships (JSON)" value={char.keyRelationships || ''} onChange={set('keyRelationships')} rows={3} mono />
      <EditableField label="Continuity Notes" value={char.continuityNotes || ''} onChange={set('continuityNotes')} rows={2} />
    </CollapsibleSection>
  );
}

// ─── Main BibleEditor ──────────────────────────────────────────────────────────

export default function BibleEditor({ project, onClose, onSaved }: BibleEditorProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // View Mode: 'form' (collapsible forms) or 'json' (collapsible JSON editors)
  const [viewMode, setViewMode] = useState<'form' | 'json'>('form');

  // Local editable copy of the bible
  const [bible, setBible] = useState<StoryBible>(
    project.storyBible ?? { characters: [], locations: [], lore: [], styleGuide: '' }
  );

  // States for JSON editing mode to handle raw textareas safely
  const [storyBibleJson, setStoryBibleJson] = useState('');
  const [characterBibleJson, setCharacterBibleJson] = useState('');
  const [jsonErrors, setJsonErrors] = useState<{ story?: string; characters?: string }>({});

  const syncJsonFromState = useCallback((currentBible: StoryBible) => {
    // Exclude characters from the story bible JSON block to edit them separately
    const { characters, ...restStoryBible } = currentBible;
    setStoryBibleJson(JSON.stringify(restStoryBible, null, 2));
    setCharacterBibleJson(JSON.stringify(characters, null, 2));
    setJsonErrors({});
  }, []);

  // Sync when project storyBible changes
  useEffect(() => {
    if (project.storyBible) {
      setBible(project.storyBible);
      syncJsonFromState(project.storyBible);
    }
  }, [project.storyBible, syncJsonFromState]);

  // Handle manual tab toggle
  const handleModeToggle = (mode: 'form' | 'json') => {
    if (mode === 'json') {
      syncJsonFromState(bible);
    }
    setViewMode(mode);
  };

  // ── Character helpers ─────────────────────────────────────────────────────
  const updateCharacter = useCallback((i: number, updated: CharacterEntry) => {
    setBible(b => ({ ...b, characters: b.characters.map((c, idx) => idx === i ? updated : c) }));
  }, []);

  const updateLocation = useCallback((i: number, key: keyof LocationEntry, val: string) => {
    setBible(b => ({
      ...b,
      locations: b.locations.map((l, idx) => idx === i ? { ...l, [key]: val } : l),
    }));
  }, []);

  const updateLore = useCallback((i: number, key: keyof LoreEntry, val: string) => {
    setBible(b => ({
      ...b,
      lore: b.lore.map((l, idx) => idx === i ? { ...l, [key]: val } : l),
    }));
  }, []);

  // ── JSON Edit Handlers ───────────────────────────────────────────────────
  const handleStoryBibleJsonChange = (val: string) => {
    setStoryBibleJson(val);
    try {
      const parsed = JSON.parse(val);
      setJsonErrors(errs => ({ ...errs, story: undefined }));
      setBible(b => ({
        ...b,
        ...parsed,
        characters: b.characters, // Keep characters untouched in this block
      }));
    } catch (err: any) {
      setJsonErrors(errs => ({ ...errs, story: err.message }));
    }
  };

  const handleCharacterBibleJsonChange = (val: string) => {
    setCharacterBibleJson(val);
    try {
      const parsed = JSON.parse(val);
      if (!Array.isArray(parsed)) {
        throw new Error('Characters payload must be a JSON array');
      }
      setJsonErrors(errs => ({ ...errs, characters: undefined }));
      setBible(b => ({
        ...b,
        characters: parsed,
      }));
    } catch (err: any) {
      setJsonErrors(errs => ({ ...errs, characters: err.message }));
    }
  };

  // ── Generate Bible ────────────────────────────────────────────────────────
  const handleGenerate = async () => {
    setIsGenerating(true);
    setFeedback(null);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/projects/${project.id}/generate-bible`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Generation failed');
      
      setBible(data.project.storyBible);
      syncJsonFromState(data.project.storyBible);
      setFeedback({ type: 'success', msg: data.message });
      onSaved(data.project);
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err.message });
    } finally {
      setIsGenerating(false);
    }
  };

  // ── Save Edits ────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (jsonErrors.story || jsonErrors.characters) {
      setFeedback({ type: 'error', msg: 'Cannot save changes while JSON syntax is invalid' });
      return;
    }
    setIsSaving(true);
    setFeedback(null);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/projects/${project.id}/bible`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ storyBible: bible }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setFeedback({ type: 'success', msg: 'Story Bible saved to database' });
      onSaved(data.project);
      syncJsonFromState(data.project.storyBible);
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err.message });
    } finally {
      setIsSaving(false);
    }
  };

  const hasContent = bible.characters.length > 0 || bible.locations.length > 0 || bible.lore.length > 0;
  const isJsonInvalid = !!jsonErrors.story || !!jsonErrors.characters;

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm" onClick={onClose} />

      {/* Slide-over Panel */}
      <div className="relative ml-auto w-full max-w-2xl h-full bg-[#0b0b0e] border-l border-slate-800 flex flex-col shadow-2xl overflow-hidden">

        {/* Ambient glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-violet-600/5 rounded-full blur-3xl pointer-events-none" />

        {/* ── Header ── */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80 shrink-0 bg-[#0d0d11]/80 backdrop-blur-md relative z-10">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-violet-600/15 border border-violet-500/20 flex items-center justify-center">
              <BookMarked className="w-4 h-4 text-violet-400" />
            </div>
            <div>
              <h2 className="font-bold text-slate-100 text-sm leading-tight">{project.title}</h2>
              <span className="text-[10px] text-slate-500">Story Bible &amp; Character Bible</span>
            </div>
          </div>
          <button id="btn-close-bible" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-500 hover:text-slate-300 transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ── Generate / Save / Toggle Bar ── */}
        <div className="px-6 py-3 border-b border-slate-800/60 bg-slate-950/40 shrink-0 relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              id="btn-generate-bible"
              onClick={handleGenerate}
              disabled={isGenerating || isSaving}
              className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-semibold text-xs hover:from-violet-500 hover:to-fuchsia-500 transition shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isGenerating ? (
                <><Loader2 className="w-3.5 h-3.5 animate-spin" /><span>Generating with AI…</span></>
              ) : (
                <><Sparkles className="w-3.5 h-3.5" /><span>{hasContent ? 'Regenerate Bible' : 'Generate Bible with AI'}</span></>
              )}
            </button>
            {hasContent && (
              <button
                id="btn-save-bible"
                onClick={handleSave}
                disabled={isSaving || isGenerating || isJsonInvalid}
                className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 font-semibold text-xs hover:bg-slate-700 transition disabled:opacity-50"
              >
                {isSaving ? (
                  <><Loader2 className="w-3.5 h-3.5 animate-spin" /><span>Saving…</span></>
                ) : (
                  <><Save className="w-3.5 h-3.5" /><span>Save Edits</span></>
                )}
              </button>
            )}
          </div>

          {hasContent && (
            <div className="flex items-center space-x-1 bg-slate-900/60 border border-slate-800/80 p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => handleModeToggle('form')}
                className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition ${viewMode === 'form' ? 'bg-violet-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
              >
                Forms
              </button>
              <button
                type="button"
                onClick={() => handleModeToggle('json')}
                className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition ${viewMode === 'json' ? 'bg-violet-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
              >
                JSON Editor
              </button>
            </div>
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

        {/* ── Body ── */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4 relative z-10">

          {/* Empty state */}
          {!hasContent && !isGenerating && (
            <div className="flex flex-col items-center justify-center py-20 space-y-4 text-center">
              <div className="w-16 h-16 rounded-2xl bg-violet-950/30 border border-violet-800/20 flex items-center justify-center">
                <BookMarked className="w-7 h-7 text-violet-500" />
              </div>
              <div>
                <p className="text-slate-300 font-semibold">No Bible generated yet</p>
                <p className="text-slate-500 text-sm mt-1 max-w-xs">
                  Click <strong className="text-violet-400">Generate Bible with AI</strong> to synthesise your Story Bible and Character profiles from the project outline.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 max-w-xs">
                {['World Rules', 'Locations', 'Factions', 'Timeline', 'Terminology', 'Character Profiles'].map(f => (
                  <div key={f} className="flex items-center space-x-1.5 bg-slate-900/40 rounded-lg px-2 py-1.5">
                    <Sparkles className="w-2.5 h-2.5 text-violet-700" /><span>{f}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Generating indicator */}
          {isGenerating && (
            <div className="space-y-3">
              {['Analysing outline…', 'Extracting world rules…', 'Building location database…', 'Profiling characters…'].map((step, i) => (
                <div key={i} className="flex items-center space-x-3 p-3 bg-slate-900/40 border border-slate-800/60 rounded-xl animate-pulse">
                  <Loader2 className="w-4 h-4 text-violet-500 animate-spin shrink-0" />
                  <span className="text-xs text-slate-400">{step}</span>
                </div>
              ))}
            </div>
          )}

          {/* ── JSON Editor Mode ── */}
          {hasContent && !isGenerating && viewMode === 'json' && (
            <div className="space-y-4">
              {/* Story Bible JSON Section */}
              <CollapsibleSection title="Story Bible (World & Lore) JSON" icon={<Globe className="w-4 h-4" />} defaultOpen>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Raw JSON Data</span>
                    {jsonErrors.story ? (
                      <span className="px-2 py-0.5 rounded bg-rose-950/60 border border-rose-800/40 text-[10px] font-bold text-rose-400">
                        Invalid: {jsonErrors.story}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-800/40 text-[10px] font-bold text-emerald-400">
                        Valid JSON
                      </span>
                    )}
                  </div>
                  <textarea
                    value={storyBibleJson}
                    onChange={e => handleStoryBibleJsonChange(e.target.value)}
                    rows={15}
                    className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs font-mono text-slate-300 focus:outline-none focus:border-violet-600 transition resize-y leading-relaxed"
                  />
                </div>
              </CollapsibleSection>

              {/* Character Bible JSON Section */}
              <CollapsibleSection title="Character Bible JSON" icon={<Users className="w-4 h-4" />} defaultOpen>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Raw JSON Array</span>
                    {jsonErrors.characters ? (
                      <span className="px-2 py-0.5 rounded bg-rose-950/60 border border-rose-800/40 text-[10px] font-bold text-rose-400">
                        Invalid: {jsonErrors.characters}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-800/40 text-[10px] font-bold text-emerald-400">
                        Valid JSON
                      </span>
                    )}
                  </div>
                  <textarea
                    value={characterBibleJson}
                    onChange={e => handleCharacterBibleJsonChange(e.target.value)}
                    rows={15}
                    className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs font-mono text-slate-300 focus:outline-none focus:border-violet-600 transition resize-y leading-relaxed"
                  />
                </div>
              </CollapsibleSection>
            </div>
          )}

          {/* ── Form Mode ── */}
          {hasContent && !isGenerating && viewMode === 'form' && (
            <>
              {/* Style Guide / World Rules */}
              {bible.styleGuide !== undefined && (
                <CollapsibleSection title="World Rules & Style Guide" icon={<Globe className="w-4 h-4" />} defaultOpen>
                  <EditableField
                    label="Rules, Magic/Tech System, Naming Conventions"
                    value={bible.styleGuide}
                    onChange={v => setBible(b => ({ ...b, styleGuide: v }))}
                    rows={8}
                  />
                </CollapsibleSection>
              )}

              {/* Locations */}
              {bible.locations && bible.locations.length > 0 && (
                <CollapsibleSection
                  title="Locations"
                  icon={<MapPin className="w-4 h-4" />}
                  badge={bible.locations.length}
                >
                  <div className="space-y-4">
                    {bible.locations.map((loc, i) => (
                      <div key={loc.id} className="p-3 bg-slate-950/60 border border-slate-800/60 rounded-xl space-y-2">
                        <EditableField label="Name" value={loc.name} onChange={v => updateLocation(i, 'name', v)} rows={1} />
                        <EditableField label="Description & Atmosphere" value={loc.description} onChange={v => updateLocation(i, 'description', v)} rows={4} />
                        <EditableField label="Lore Context" value={loc.loreContext || ''} onChange={v => updateLocation(i, 'loreContext', v)} rows={2} />
                      </div>
                    ))}
                  </div>
                </CollapsibleSection>
              )}

              {/* Lore / Terminology */}
              {bible.lore && bible.lore.length > 0 && (
                <CollapsibleSection
                  title="Lore & Terminology"
                  icon={<Scroll className="w-4 h-4" />}
                  badge={bible.lore.length}
                >
                  <div className="space-y-3">
                    {bible.lore.map((entry, i) => (
                      <div key={entry.id} className="p-3 bg-slate-950/60 border border-slate-800/60 rounded-xl space-y-2">
                        <EditableField label="Term" value={entry.title} onChange={v => updateLore(i, 'title', v)} rows={1} />
                        <EditableField label="Definition" value={entry.content} onChange={v => updateLore(i, 'content', v)} rows={2} />
                      </div>
                    ))}
                  </div>
                </CollapsibleSection>
              )}

              {/* Characters */}
              {bible.characters && bible.characters.length > 0 && (
                <CollapsibleSection
                  title="Character Bible"
                  icon={<Users className="w-4 h-4" />}
                  badge={bible.characters.length}
                  defaultOpen
                >
                  <div className="space-y-3">
                    {bible.characters.map((char, i) => (
                      <CharacterCard
                        key={char.id}
                        char={char}
                        index={i}
                        onChange={updated => updateCharacter(i, updated)}
                      />
                    ))}
                  </div>
                </CollapsibleSection>
              )}
            </>
          )}
        </div>

        {/* ── Footer Save Bar ── */}
        {hasContent && (
          <div className="px-6 py-3 border-t border-slate-800/60 bg-[#0d0d11]/80 shrink-0 flex items-center justify-between relative z-10">
            <span className="text-[11px] text-slate-600">
              {bible.characters.length} characters · {bible.locations.length} locations · {bible.lore.length} lore entries
            </span>
            <button
              id="btn-save-bible-footer"
              onClick={handleSave}
              disabled={isSaving || isGenerating || isJsonInvalid}
              className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-600 text-white font-semibold text-xs transition disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save All Changes</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
