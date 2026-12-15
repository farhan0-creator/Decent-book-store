import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Banknote,
  BookOpen,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Highlighter,
  Move,
  Play,
  RotateCw,
  ShoppingBag,
  SlidersHorizontal,
  Square,
  StickyNote,
  Sun,
} from 'lucide-react';
import type { Book } from '../../types';
import { computeDragOrbitAngles } from '../../utils/interactiveShowcase';
import { buildBookSpreadPages, getSpinePalette } from '../../utils/studioLogic';
import { useAuth } from '../../context/AuthContext';
import { useBag } from '../../context/BagContext';
import { ProtectedImage } from '../ProtectedImage';

interface StudioWorkbenchProps {
  books: Book[];
  selectedBook: Book;
  onSelectBook: (book: Book) => void;
  onBuyCod: (book: Book) => void;
}

type WorkbenchMode = '3d' | 'spread';
type PaperTint = 'cream' | 'ivory' | 'sepia' | 'night';
type LightingMood = 'emerald' | 'brass' | 'daylight' | 'midnight';

const LIGHTING_THEMES: Record<
  LightingMood,
  { label: string; stageClass: string; glowColor: string; spineTone: string }
> = {
  emerald: {
    label: 'Emerald Study',
    stageClass: 'editorial-dark-stage text-white',
    glowColor: 'rgba(180, 138, 62, 0.22)',
    spineTone: 'from-[#1A423B] via-[#1F4E46] to-[#132E29]',
  },
  brass: {
    label: 'Brass Lamp',
    stageClass: 'bg-gradient-to-br from-[#2B2115] via-[#3A2B18] to-[#1C150E] text-white',
    glowColor: 'rgba(229, 198, 135, 0.28)',
    spineTone: 'from-[#4B3619] via-[#5C4321] to-[#2F210E]',
  },
  daylight: {
    label: 'Morning Paper',
    stageClass: 'bg-gradient-to-br from-[#F4EFE4] via-[#EAE3D4] to-[#E2D9C7] text-[#1A1917]',
    glowColor: 'rgba(255, 255, 255, 0.65)',
    spineTone: 'from-[#1F4E46] via-[#275C52] to-[#163832]',
  },
  midnight: {
    label: 'Midnight Archive',
    stageClass: 'bg-gradient-to-br from-[#12171D] via-[#1B232C] to-[#0E1217] text-white',
    glowColor: 'rgba(148, 184, 218, 0.2)',
    spineTone: 'from-[#23303E] via-[#2D3D4E] to-[#17202A]',
  },
};

const PAPER_STYLES: Record<PaperTint, { label: string; classes: string; muted: string }> = {
  cream: {
    label: 'Archival Cream',
    classes: 'bg-[#FAF7F0] text-[#1A1917] border-[#E2DDD3]',
    muted: 'text-[#6A655D]',
  },
  ivory: {
    label: 'Crisp Ivory',
    classes: 'bg-white text-[#1A1917] border-[#E5E2DC]',
    muted: 'text-[#6A655D]',
  },
  sepia: {
    label: 'Warm Sepia',
    classes: 'bg-[#F2E7D3] text-[#2F2419] border-[#DEC9A8]',
    muted: 'text-[#6D563F]',
  },
  night: {
    label: 'Night Study',
    classes: 'bg-[#14231F] text-[#F2EEE6] border-[#264038]',
    muted: 'text-[#A9B8B2]',
  },
};

const NOTE_STORAGE_KEY = 'dbs_studio_notes_v1';

export const StudioWorkbench: React.FC<StudioWorkbenchProps> = ({
  books,
  selectedBook,
  onSelectBook,
  onBuyCod,
}) => {
  const { isSaved, toggleSaveBook, user, updateSavedNote } = useAuth();
  const { addToBag, isInBag, openDrawer } = useBag();

  const [mode, setMode] = useState<WorkbenchMode>('3d');
  const [yaw, setYaw] = useState(22);
  const [pitch, setPitch] = useState(5);
  const [zoom, setZoom] = useState(100);
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [isDragging3D, setIsDragging3D] = useState(false);
  const lastDragPosRef = useRef<{ x: number; y: number } | null>(null);
  const [lighting, setLighting] = useState<LightingMood>('emerald');
  const [bookSearch, setBookSearch] = useState('');

  // Open Spread Reader controls
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [fontSize, setFontSize] = useState(16);
  const [paperTint, setPaperTint] = useState<PaperTint>('cream');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);

  // Study Notes per book
  const [notesMap, setNotesMap] = useState<Record<number, string>>(() => {
    try {
      const raw = window.localStorage.getItem(NOTE_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<number, string>) : {};
    } catch {
      return {};
    }
  });
  const [noteStatus, setNoteStatus] = useState('');

  const spreadPages = useMemo(() => buildBookSpreadPages(selectedBook), [selectedBook]);
  const spinePalette = useMemo(() => getSpinePalette(selectedBook), [selectedBook]);

  useEffect(() => {
    setSpreadIndex(0);
    setNoteStatus('');
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  }, [selectedBook.id]);

  useEffect(() => {
    if (!autoOrbit || mode !== '3d') return;
    const id = window.setInterval(() => {
      setYaw((prev) => (prev >= 180 ? -180 : prev + 2));
    }, 45);
    return () => window.clearInterval(id);
  }, [autoOrbit, mode]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const filteredBooks = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    if (!q) return books;
    return books.filter((b) =>
      `${b.title} ${b.authorName} ${b.categoryName}`.toLowerCase().includes(q)
    );
  }, [books, bookSearch]);

  const currentNote = notesMap[selectedBook.id] || '';
  const saved = isSaved(selectedBook.id);
  const inBag = isInBag(selectedBook.id);
  const lightCfg = LIGHTING_THEMES[lighting];
  const paperCfg = PAPER_STYLES[paperTint];

  const handleSaveNote = async () => {
    try {
      window.localStorage.setItem(NOTE_STORAGE_KEY, JSON.stringify(notesMap));
      if (user) {
        await updateSavedNote(selectedBook.id, 'saved', currentNote);
      }
      setNoteStatus('Note saved to your study pad.');
      window.setTimeout(() => setNoteStatus(''), 2500);
    } catch {
      setNoteStatus('Saved locally.');
    }
  };

  const toggleReadAloud = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    const pageA = spreadPages[spreadIndex * 2];
    const pageB = spreadPages[spreadIndex * 2 + 1];
    const text = [selectedBook.title, pageA?.heading, pageA?.body, pageB?.heading, pageB?.body]
      .filter(Boolean)
      .join('. ');
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = speechRate;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    setIsSpeaking(true);
  };

  const handleClipToNote = async (heading: string, excerpt: string) => {
    const snippet = `[${heading}] ${excerpt.slice(0, 140)}${excerpt.length > 140 ? '…' : ''}`;
    const existing = notesMap[selectedBook.id] || '';
    const updatedText = existing ? `${existing}\n\n${snippet}` : snippet;
    const nextMap = { ...notesMap, [selectedBook.id]: updatedText };
    setNotesMap(nextMap);
    try {
      window.localStorage.setItem(NOTE_STORAGE_KEY, JSON.stringify(nextMap));
      if (user) {
        await updateSavedNote(selectedBook.id, 'saved', updatedText);
      }
      setNoteStatus('Excerpt clipped to your Personal Study Note.');
      window.setTimeout(() => setNoteStatus(''), 2500);
    } catch {
      setNoteStatus('Excerpt saved locally.');
    }
  };

  const leftPage = spreadPages[spreadIndex * 2];
  const rightPage = spreadPages[spreadIndex * 2 + 1];
  const totalSpreads = Math.ceil(spreadPages.length / 2);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Interactive Picker + Controls */}
      <div className="lg:col-span-4 space-y-4">
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold text-[#1A1917]">Select Edition</h2>
            <span className="text-xs font-mono text-[#787268] tabular-nums">
              {filteredBooks.length} titles
            </span>
          </div>
          <input
            type="search"
            value={bookSearch}
            onChange={(e) => setBookSearch(e.target.value)}
            placeholder="Filter title, SSC, NCERT, NEET..."
            aria-label="Filter editions in workbench"
            className="w-full min-h-[40px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm text-[#1A1917] placeholder:text-[#787268]"
          />
          <div className="max-h-[260px] overflow-y-auto space-y-1.5 pr-1">
            {filteredBooks.map((book) => {
              const active = book.id === selectedBook.id;
              return (
                <button
                  key={book.id}
                  type="button"
                  aria-label={`Select ${book.title}`}
                  onClick={() => onSelectBook(book)}
                  className={`w-full text-left p-2 rounded-xl border transition-colors flex items-center gap-3 ${
                    active
                      ? 'bg-[#1F4E46] border-[#1F4E46] text-white'
                      : 'bg-[#F8F6F1] border-transparent hover:border-[#CFC8BA] text-[#1A1917]'
                  }`}
                >
                  <div className="w-9 h-12 rounded bg-[#EFECE5] overflow-hidden shrink-0">
                    <ProtectedImage
                      src={book.coverUrl}
                      alt={book.title}
                      fallbackTitle={book.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-sm font-semibold truncate">{book.title}</p>
                    <p
                      className={`text-[11px] truncate ${
                        active ? 'text-[#D7C39A]' : 'text-[#787268]'
                      }`}
                    >
                      {book.categoryName} · ₹{book.priceInr || 399}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Controls depending on Mode */}
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#787268]">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#1F4E46]" />
            <span>{mode === '3d' ? '3D Hardcover Rig' : 'Spread Reader Controls'}</span>
          </div>

          {mode === '3d' ? (
            <div className="space-y-3.5">
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setAutoOrbit(false);
                    setYaw(0);
                    setPitch(0);
                  }}
                  className="min-h-[34px] px-2 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs font-medium text-[#1A1917] hover:border-[#1F4E46]"
                >
                  Front
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoOrbit(false);
                    setYaw(36);
                    setPitch(6);
                  }}
                  className="min-h-[34px] px-2 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs font-medium text-[#1A1917] hover:border-[#1F4E46]"
                >
                  Spine
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoOrbit(false);
                    setYaw(180);
                    setPitch(0);
                  }}
                  className="min-h-[34px] px-2 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs font-medium text-[#1A1917] hover:border-[#1F4E46]"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setAutoOrbit((v) => !v)}
                  aria-pressed={autoOrbit}
                  className={`min-h-[34px] px-2 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1 ${
                    autoOrbit
                      ? 'bg-[#1F4E46] border-[#1F4E46] text-white'
                      : 'bg-[#F8F6F1] border-[#E2DDD3] text-[#1A1917]'
                  }`}
                >
                  <RotateCw className="w-3 h-3" />
                  <span>Spin</span>
                </button>
              </div>

              <label className="block text-xs text-[#4A463F]">
                <span className="flex justify-between mb-1">
                  <span>Horizontal Spin (Yaw)</span>
                  <span className="font-mono tabular-nums">{yaw}°</span>
                </span>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={yaw}
                  onChange={(e) => {
                    setAutoOrbit(false);
                    setYaw(Number(e.target.value));
                  }}
                  className="w-full accent-[#1F4E46]"
                />
              </label>

              <label className="block text-xs text-[#4A463F]">
                <span className="flex justify-between mb-1">
                  <span>Vertical Tilt (Pitch)</span>
                  <span className="font-mono tabular-nums">{pitch}°</span>
                </span>
                <input
                  type="range"
                  min={-30}
                  max={30}
                  value={pitch}
                  onChange={(e) => setPitch(Number(e.target.value))}
                  className="w-full accent-[#1F4E46]"
                />
              </label>

              <label className="block text-xs text-[#4A463F]">
                <span className="flex justify-between mb-1">
                  <span>Specimen Scale</span>
                  <span className="font-mono tabular-nums">{zoom}%</span>
                </span>
                <input
                  type="range"
                  min={85}
                  max={115}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-[#1F4E46]"
                />
              </label>

              <div>
                <p className="text-xs text-[#4A463F] mb-1.5 inline-flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5 text-[#B48A3E]" />
                  <span>Studio Lighting</span>
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(LIGHTING_THEMES) as LightingMood[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setLighting(key)}
                      className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium border text-left transition-colors ${
                        lighting === key
                          ? 'bg-[#1F4E46] border-[#1F4E46] text-white'
                          : 'bg-[#F8F6F1] border-[#E2DDD3] text-[#4A463F] hover:text-[#1A1917]'
                      }`}
                    >
                      {LIGHTING_THEMES[key].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              <label className="block text-xs text-[#4A463F]">
                <span className="flex justify-between mb-1">
                  <span>Typography Size</span>
                  <span className="font-mono tabular-nums">{fontSize}px</span>
                </span>
                <input
                  type="range"
                  min={14}
                  max={20}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="w-full accent-[#1F4E46]"
                />
              </label>

              <div>
                <p className="text-xs text-[#4A463F] mb-1.5">Paper Tint</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(PAPER_STYLES) as PaperTint[]).map((tint) => (
                    <button
                      key={tint}
                      type="button"
                      onClick={() => setPaperTint(tint)}
                      className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium border text-left ${
                        paperTint === tint
                          ? 'bg-[#1F4E46] border-[#1F4E46] text-white'
                          : 'bg-[#F8F6F1] border-[#E2DDD3] text-[#4A463F]'
                      }`}
                    >
                      {PAPER_STYLES[tint].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-[#EFECE5] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={toggleReadAloud}
                    className={`flex-1 min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                      isSpeaking
                        ? 'bg-[#B48A3E] text-[#111916]'
                        : 'bg-[#1F4E46] text-white hover:bg-[#173B35]'
                    }`}
                  >
                    {isSpeaking ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isSpeaking ? 'Stop Narration' : 'Read Spread Aloud'}</span>
                  </button>
                  <select
                    aria-label="Narration speed"
                    value={speechRate}
                    onChange={(e) => setSpeechRate(Number(e.target.value))}
                    className="min-h-[38px] px-2 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs font-mono"
                  >
                    <option value={0.85}>0.85x</option>
                    <option value={1}>1.0x</option>
                    <option value={1.25}>1.25x</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Interactive Personal Study Pad */}
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="studio-note-pad"
              className="text-xs font-semibold uppercase tracking-wider text-[#787268] inline-flex items-center gap-1.5"
            >
              <StickyNote className="w-3.5 h-3.5 text-[#B48A3E]" />
              <span>Personal Study Note</span>
            </label>
            <button
              type="button"
              onClick={handleSaveNote}
              className="text-xs font-semibold text-[#1F4E46] hover:underline"
            >
              Save Note
            </button>
          </div>
          <textarea
            id="studio-note-pad"
            rows={3}
            value={currentNote}
            onChange={(e) =>
              setNotesMap((prev) => ({ ...prev, [selectedBook.id]: e.target.value }))
            }
            placeholder={`Jot key formulas, chapters, or highlights for ${selectedBook.title}...`}
            className="w-full p-3 rounded-xl border border-[#E2DDD3] bg-[#FAF7F0] text-xs text-[#1A1917] leading-relaxed"
          />
          {noteStatus && <p className="text-[11px] font-medium text-[#1F4E46]">{noteStatus}</p>}
        </div>
      </div>

      {/* Right Interactive Stage */}
      <div className="lg:col-span-8 space-y-4">
        {/* Stage Header Switcher */}
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-[#F8F6F1] border border-[#E2DDD3] rounded-xl">
            <button
              type="button"
              onClick={() => setMode('3d')}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === '3d'
                  ? 'bg-[#1F4E46] text-white'
                  : 'text-[#4A463F] hover:text-[#1A1917]'
              }`}
            >
              3D Hardcover Specimen
            </button>
            <button
              type="button"
              onClick={() => setMode('spread')}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                mode === 'spread'
                  ? 'bg-[#1F4E46] text-white'
                  : 'text-[#4A463F] hover:text-[#1A1917]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Open Spread Preview</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => toggleSaveBook(selectedBook)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 ${
                saved
                  ? 'bg-[#1F4E46]/10 border-[#1F4E46]/30 text-[#1F4E46]'
                  : 'bg-white border-[#E2DDD3] text-[#4A463F] hover:text-[#1A1917]'
              }`}
            >
              {saved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
              <span>{saved ? 'Saved' : 'Save'}</span>
            </button>

            <button
              type="button"
              onClick={() => (inBag ? openDrawer() : addToBag(selectedBook))}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                inBag
                  ? 'bg-[#B48A3E]/15 border-[#B48A3E] text-[#1A1917]'
                  : 'bg-[#F8F6F1] border-[#E2DDD3] text-[#1A1917] hover:border-[#1F4E46]'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#1F4E46]" />
              <span>{inBag ? 'In Reading Bag' : 'Add to Bag'}</span>
            </button>

            <button
              type="button"
              onClick={() => onBuyCod(selectedBook)}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#1F4E46] text-white hover:bg-[#173B35] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Banknote className="w-3.5 h-3.5" />
              <span>Buy COD · ₹{selectedBook.priceInr || 399}</span>
            </button>
          </div>
        </div>

        {/* Main Stage Surface */}
        {mode === '3d' ? (
          <div
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('a')) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              lastDragPosRef.current = { x: e.clientX, y: e.clientY };
              setIsDragging3D(true);
              setAutoOrbit(false);
            }}
            onPointerMove={(e) => {
              if (!isDragging3D || !lastDragPosRef.current) return;
              const dx = e.clientX - lastDragPosRef.current.x;
              const dy = e.clientY - lastDragPosRef.current.y;
              lastDragPosRef.current = { x: e.clientX, y: e.clientY };
              const next = computeDragOrbitAngles({ yaw, pitch }, dx, dy, 0.55);
              setYaw(next.yaw);
              setPitch(next.pitch);
            }}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              lastDragPosRef.current = null;
              setIsDragging3D(false);
            }}
            onPointerCancel={() => {
              lastDragPosRef.current = null;
              setIsDragging3D(false);
            }}
            className={`relative rounded-2xl border border-[#E2DDD3] p-6 sm:p-8 min-h-[500px] flex flex-col justify-between overflow-hidden select-none touch-none ${lightCfg.stageClass} ${
              isDragging3D ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: `radial-gradient(circle at 50% 42%, ${lightCfg.glowColor} 0%, transparent 65%)`,
              }}
            />
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs opacity-85">
              <span>{selectedBook.categoryName} · {selectedBook.authorName}</span>
              <span className="font-mono inline-flex items-center gap-1.5">
                <Move className="w-3.5 h-3.5 text-[#D7C39A]" />
                <span>Drag book to orbit 360°</span>
              </span>
            </div>

            <div className="relative z-10 my-auto py-10 flex flex-col items-center justify-center">
              <div className="book-stage-3d w-[205px] sm:w-[232px]">
                <div
                  role="img"
                  aria-label={`3D hardcover edition of ${selectedBook.title}`}
                  className="book-flip-inner aspect-[3/4] w-full text-left"
                  style={{
                    transform: `scale(${zoom / 100}) rotateX(${pitch}deg) rotateY(${yaw}deg)`,
                    transition: isDragging3D || autoOrbit ? 'none' : undefined,
                  }}
                >
                  {/* Front Cover */}
                  <div className="book-face-front absolute inset-0 rounded-r-xl rounded-l-[4px] overflow-hidden bg-[#EFECE5] border border-white/20 shadow-2xl">
                    <ProtectedImage
                      src={selectedBook.coverUrl}
                      alt={`${selectedBook.title} 3D front cover`}
                      fallbackTitle={selectedBook.title}
                      eager
                      className="w-full h-full object-cover pointer-events-none"
                    />
                    <div className="absolute inset-0 pointer-events-none book-spine-sheen" />
                  </div>

                  {/* Dynamic Spine */}
                  <div
                    className="book-spine-3d border-y border-l border-white/15 flex items-center justify-center overflow-hidden shadow-inner"
                    style={{ backgroundColor: spinePalette.bg, color: spinePalette.text }}
                  >
                    <span
                      className="text-[11px] font-serif tracking-wider whitespace-nowrap px-3 opacity-95"
                      style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                    >
                      {selectedBook.title} · {selectedBook.authorName}
                    </span>
                  </div>

                  {/* Right, Top & Bottom Ribbed Page Edges */}
                  <div className="book-edge-right-3d rounded-r-sm" />
                  <div className="book-edge-top-3d rounded-t-sm" />
                  <div className="book-edge-bottom-3d rounded-b-sm" />

                  {/* Back Cover */}
                  <div className="book-face-back absolute inset-0 rounded-l-xl rounded-r-[4px] bg-[#152B26] text-[#F8F6F1] border border-white/15 p-5 flex flex-col justify-between shadow-2xl">
                    <div className="space-y-2">
                      <p className="text-[10px] uppercase tracking-[0.18em] text-[#D7C39A]">
                        Decent Book Store Edition
                      </p>
                      <h3 className="font-serif text-lg font-semibold text-white leading-snug line-clamp-2">
                        {selectedBook.title}
                      </h3>
                      <p className="text-xs text-[#C7D3CE] leading-relaxed line-clamp-6">
                        {selectedBook.overview || selectedBook.description}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-white/15 flex items-center justify-between text-[11px] text-[#D7C39A]">
                      <span>{selectedBook.publisher || 'Curated Print'}</span>
                      <span className="font-mono font-semibold">₹{selectedBook.priceInr || 399}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div
                aria-hidden="true"
                className="mt-7 w-44 h-4 rounded-full bg-black/35 blur-md pointer-events-none"
              />
            </div>

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-current/10">
              <div>
                <h3 className="font-serif text-xl sm:text-2xl font-semibold">{selectedBook.title}</h3>
                <p className="text-xs opacity-80 mt-0.5 line-clamp-1">{selectedBook.description}</p>
              </div>
              <Link
                to={`/books/${selectedBook.slug}`}
                className="min-h-[38px] px-4 py-2 rounded-xl bg-white text-[#1A1917] text-xs font-semibold hover:bg-[#F8F6F1] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>Full Book Page</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ) : (
          <div className={`rounded-2xl border p-5 sm:p-8 min-h-[460px] flex flex-col justify-between transition-colors ${paperCfg.classes}`}>
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-current/10">
              <div>
                <p className={`text-xs uppercase tracking-widest ${paperCfg.muted}`}>
                  {selectedBook.categoryName} · {selectedBook.authorName}
                </p>
                <h3 className="font-serif text-xl sm:text-2xl font-semibold mt-0.5">
                  {selectedBook.title}
                </h3>
              </div>
              <span className="font-mono text-xs tabular-nums">
                Spread {spreadIndex + 1} / {totalSpreads}
              </span>
            </div>

            {/* Two-Page Open Spread */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-10 py-6 my-auto">
              {[leftPage, rightPage].map(
                (page, idx) =>
                  page && (
                    <article
                      key={page.pageNumber}
                      className={`space-y-3 ${
                        idx === 0 ? 'md:border-r md:border-current/10 md:pr-8' : ''
                      }`}
                    >
                      <div className={`flex items-center justify-between text-[11px] uppercase tracking-wider ${paperCfg.muted}`}>
                        <span>{page.heading}</span>
                        <span className="font-mono">p. {page.pageNumber}</span>
                      </div>
                      <p
                        className="font-serif leading-relaxed"
                        style={{ fontSize: `${fontSize}px` }}
                      >
                        {page.body}
                      </p>
                      <p className={`text-xs pt-3 border-t border-current/10 ${paperCfg.muted}`}>
                        {page.footnote}
                      </p>
                    </article>
                  )
              )}
            </div>

            <div className="pt-4 border-t border-current/10 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={spreadIndex === 0}
                onClick={() => setSpreadIndex((i) => Math.max(0, i - 1))}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-current/20 text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous Spread</span>
              </button>
              {leftPage && (
                <button
                  type="button"
                  onClick={() => handleClipToNote(leftPage.heading, leftPage.body)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-current/25 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-black/5 cursor-pointer"
                >
                  <Highlighter className="w-3.5 h-3.5 text-[#B48A3E]" />
                  <span>Clip Page to Note</span>
                </button>
              )}
              <button
                type="button"
                disabled={spreadIndex >= totalSpreads - 1}
                onClick={() => setSpreadIndex((i) => Math.min(totalSpreads - 1, i + 1))}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1F4E46] text-white text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Turn Page</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
