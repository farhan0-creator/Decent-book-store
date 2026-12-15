import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Layers, Move, RotateCw } from 'lucide-react';
import type { Book } from '../types';
import { computeDragOrbitAngles, type OrbitAngles } from '../utils/interactiveShowcase';
import { getSpinePalette } from '../utils/studioLogic';
import { ProtectedImage } from './ProtectedImage';

type InspectorPreset = 'front' | 'angle' | 'back' | 'custom';

interface BookCover3DInspectorProps {
  book: Book;
}

export const BookCover3DInspector: React.FC<BookCover3DInspectorProps> = ({ book }) => {
  const [preset, setPreset] = useState<InspectorPreset>('front');
  const [orbit, setOrbit] = useState<OrbitAngles>({ yaw: 0, pitch: 0 });
  const [autoSpin, setAutoSpin] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [hoverSpot, setHoverSpot] = useState({ mx: 50, my: 40, active: false });
  const frameRef = useRef<HTMLDivElement>(null);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);

  const spinePalette = getSpinePalette(book);

  useEffect(() => {
    setPreset('front');
    setOrbit({ yaw: 0, pitch: 0 });
    setAutoSpin(false);
  }, [book.id]);

  useEffect(() => {
    if (!autoSpin || isDragging) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      setPreset('custom');
      setOrbit((prev) => ({
        yaw: prev.yaw >= 180 ? -178 : prev.yaw + 2,
        pitch: prev.pitch,
      }));
    }, 45);
    return () => window.clearInterval(id);
  }, [autoSpin, isDragging]);

  const selectPreset = (next: Exclude<InspectorPreset, 'custom'>) => {
    setAutoSpin(false);
    setPreset(next);
    if (next === 'front') setOrbit({ yaw: 0, pitch: 0 });
    if (next === 'angle') setOrbit({ yaw: 44, pitch: 5 });
    if (next === 'back') setOrbit({ yaw: 180, pitch: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    setIsDragging(true);
    setAutoSpin(false);
    setPreset('custom');
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (frameRef.current) {
      const rect = frameRef.current.getBoundingClientRect();
      const mx = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
      const my = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
      setHoverSpot({ mx, my, active: true });
    }

    if (!isDragging || !lastPointerRef.current) return;
    const dx = e.clientX - lastPointerRef.current.x;
    const dy = e.clientY - lastPointerRef.current.y;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    setOrbit((prev) => computeDragOrbitAngles(prev, dx, dy, 0.58));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    lastPointerRef.current = null;
    setIsDragging(false);
  };

  const displayTransform = `rotateX(${orbit.pitch}deg) rotateY(${orbit.yaw}deg)`;

  return (
    <div className="space-y-4">
      <div
        ref={frameRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onMouseLeave={() => {
          setHoverSpot((prev) => ({ ...prev, active: false }));
        }}
        className={`book-stage-3d max-w-sm mx-auto select-none touch-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        aria-label={`Interactive 360 degree 3D hardcover specimen of ${book.title}. Drag to rotate.`}
      >
        <div
          className="book-flip-inner aspect-[3/4] w-full"
          style={{
            transform: displayTransform,
            transition: isDragging || autoSpin ? 'none' : undefined,
          }}
        >
          {/* Solid Inner Hardcover Core & Stacked Paper Block Planes */}
          <div className="book-inner-board-back" style={{ backgroundColor: spinePalette.bg }} />
          <div className="book-core-slice" style={{ transform: 'translateZ(-13px)' }} />
          <div className="book-core-slice" style={{ transform: 'translateZ(-7px)' }} />
          <div className="book-core-3d" />
          <div className="book-core-slice" style={{ transform: 'translateZ(7px)' }} />
          <div className="book-core-slice" style={{ transform: 'translateZ(13px)' }} />
          <div className="book-inner-board-front" style={{ backgroundColor: spinePalette.bg }} />

          {/* Front Cover Face */}
          <div
            className="book-face-front absolute inset-0 rounded-r-[4px] rounded-l-none overflow-hidden bg-[#EFECE5] border border-[#D8D0C1] shadow-xl"
            style={{
              ['--mx' as string]: `${hoverSpot.mx}%`,
              ['--my' as string]: `${hoverSpot.my}%`,
            }}
          >
            <ProtectedImage
              src={book.coverUrl}
              alt={`${book.title} cover`}
              fallbackTitle={book.title}
              eager
              className="w-full h-full object-cover pointer-events-none"
            />
            <div className="absolute inset-0 pointer-events-none book-spine-sheen" />
            <div
              className={`absolute inset-0 pointer-events-none book-spotlight ${
                hoverSpot.active && Math.abs(orbit.yaw) < 55 ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </div>

          {/* 3D Left Hardcover Spine */}
          <div
            className="book-spine-3d border-y border-white/15 flex items-center justify-center overflow-hidden shadow-inner"
            style={{ backgroundColor: spinePalette.bg, color: spinePalette.text }}
          >
            <span
              className="text-[11px] font-serif tracking-wider whitespace-nowrap px-3 opacity-95"
              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            >
              {book.title} · {book.authorName}
            </span>
          </div>

          {/* 3D Ribbed Cream Page Edges (Right, Top, Bottom) */}
          <div className="book-edge-right-3d" style={{ borderColor: spinePalette.bg }} />
          <div className="book-edge-top-3d" style={{ borderColor: spinePalette.bg }} />
          <div className="book-edge-bottom-3d" style={{ borderColor: spinePalette.bg }} />

          {/* Back Jacket Face */}
          <div className="book-face-back absolute inset-0 rounded-l-[4px] rounded-r-none overflow-hidden bg-[#152B26] text-[#F8F6F1] border border-[#28473F] p-6 sm:p-7 flex flex-col justify-between shadow-xl">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-white/15 pb-3">
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#D7C39A] font-medium">
                  Decent Book Store Edition
                </span>
                <span className="text-xs font-semibold text-[#F4E6C3] tabular-nums">
                  ₹{book.priceInr || 399}
                </span>
              </div>
              <h2 className="font-serif text-xl font-semibold text-white leading-snug line-clamp-2">
                {book.title}
              </h2>
              <p className="text-xs text-[#C7D3CE] leading-relaxed line-clamp-6">
                {book.overview || book.description}
              </p>
            </div>

            <div className="space-y-3 border-t border-white/15 pt-4">
              {book.topics.length > 0 && (
                <p className="text-[11px] text-[#D7C39A] leading-relaxed">
                  Topics: {book.topics.slice(0, 4).join(' · ')}
                </p>
              )}
              <div className="flex items-center justify-between text-[11px] text-[#A9B8B2]">
                <span>{book.categoryName}</span>
                <span>{book.publisher || 'Decent Book Store Curated'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Drag Hint & Angle Telemetry */}
      <div className="max-w-sm mx-auto flex items-center justify-between text-[11px] text-[#787268] px-1">
        <span className="inline-flex items-center gap-1.5">
          <Move className="w-3.5 h-3.5 text-[#B48A3E]" />
          <span>Drag cover to orbit 360°</span>
        </span>
        <span className="font-mono tabular-nums">
          {orbit.yaw}° / {orbit.pitch}°
        </span>
      </div>

      {/* Tactile 3D Inspection Switcher */}
      <div className="max-w-sm mx-auto grid grid-cols-4 gap-1.5 bg-[#EFECE5] p-1 rounded-xl border border-[#E2DDD3]">
        <button
          type="button"
          onClick={() => selectPreset('front')}
          className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1 transition-all whitespace-nowrap cursor-pointer ${
            preset === 'front' && !autoSpin
              ? 'bg-white text-[#1A1917] shadow-sm'
              : 'text-[#6A655D] hover:text-[#1A1917]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Cover</span>
        </button>
        <button
          type="button"
          onClick={() => selectPreset('angle')}
          className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1 transition-all whitespace-nowrap cursor-pointer ${
            preset === 'angle' && !autoSpin
              ? 'bg-white text-[#1A1917] shadow-sm'
              : 'text-[#6A655D] hover:text-[#1A1917]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Spine</span>
        </button>
        <button
          type="button"
          onClick={() => selectPreset('back')}
          className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1 transition-all whitespace-nowrap cursor-pointer ${
            preset === 'back' && !autoSpin
              ? 'bg-white text-[#1A1917] shadow-sm'
              : 'text-[#6A655D] hover:text-[#1A1917]'
          }`}
        >
          <span>Back</span>
        </button>
        <button
          type="button"
          onClick={() => setAutoSpin((s) => !s)}
          aria-pressed={autoSpin}
          className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 transition-all whitespace-nowrap cursor-pointer ${
            autoSpin
              ? 'bg-[#1F4E46] text-white shadow-sm'
              : 'text-[#6A655D] hover:text-[#1A1917]'
          }`}
        >
          <RotateCw className="w-3.5 h-3.5" />
          <span>Spin</span>
        </button>
      </div>
    </div>
  );
};
