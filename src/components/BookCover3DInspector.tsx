import React, { useRef, useState } from 'react';
import { RotateCw, Layers, BookOpen } from 'lucide-react';
import type { Book } from '../types';
import { ProtectedImage } from './ProtectedImage';

type InspectorView = 'front' | 'angle' | 'back';

interface BookCover3DInspectorProps {
  book: Book;
}

export const BookCover3DInspector: React.FC<BookCover3DInspectorProps> = ({ book }) => {
  const [view, setView] = useState<InspectorView>('front');
  const [hoverTilt, setHoverTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 40 });
  const [isHovering, setIsHovering] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!frameRef.current || view !== 'front') return;
    const rect = frameRef.current.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    const nx = (xPct - 50) / 50;
    const ny = (yPct - 50) / 50;
    setHoverTilt({
      rx: -ny * 7,
      ry: nx * 9,
      mx: Math.max(0, Math.min(100, xPct)),
      my: Math.max(0, Math.min(100, yPct)),
    });
  };

  const getTransform = () => {
    if (view === 'back') return 'rotateY(180deg)';
    if (view === 'angle') return 'rotateY(34deg) rotateX(4deg)';
    if (isHovering) {
      return `rotateX(${hoverTilt.rx.toFixed(2)}deg) rotateY(${hoverTilt.ry.toFixed(2)}deg) translateY(-4px)`;
    }
    return 'rotateY(0deg) rotateX(0deg)';
  };

  return (
    <div className="space-y-4">
      <div
        ref={frameRef}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => {
          setIsHovering(false);
          setHoverTilt({ rx: 0, ry: 0, mx: 50, my: 40 });
        }}
        onMouseMove={handleMouseMove}
        className="book-stage-3d max-w-sm mx-auto"
      >
        <div
          className="book-flip-inner aspect-[3/4] w-full cursor-pointer"
          style={{
            transform: getTransform(),
          }}
          onClick={() => setView((prev) => (prev === 'front' ? 'angle' : prev === 'angle' ? 'back' : 'front'))}
          title="Click to rotate hardcover edition"
        >
          {/* Front Cover Face */}
          <div
            className="book-face-front absolute inset-0 rounded-r-xl rounded-l-[4px] overflow-hidden bg-[#EFECE5] border border-[#E2DDD3] shadow-xl"
            style={{
              ['--mx' as string]: `${hoverTilt.mx}%`,
              ['--my' as string]: `${hoverTilt.my}%`,
            }}
          >
            <ProtectedImage
              src={book.coverUrl}
              alt={`${book.title} cover`}
              fallbackTitle={book.title}
              eager
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 pointer-events-none book-spine-sheen" />
            <div
              className={`absolute inset-0 pointer-events-none book-spotlight ${
                isHovering && view === 'front' ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </div>

          {/* 3D Left Hardcover Spine */}
          <div className="book-spine-3d bg-gradient-to-b from-[#1A423B] via-[#1F4E46] to-[#132E29] border-y border-l border-[#2B635A] flex items-center justify-center overflow-hidden shadow-inner">
            <span
              className="text-[11px] font-serif tracking-wider text-[#F4E6C3] whitespace-nowrap px-3"
              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            >
              {book.title} · {book.authorName}
            </span>
          </div>

          {/* 3D Right Cream Page Stack */}
          <div className="book-edge-right-3d rounded-r-sm" />

          {/* Back Jacket Face */}
          <div className="book-face-back absolute inset-0 rounded-l-xl rounded-r-[4px] overflow-hidden bg-[#152B26] text-[#F8F6F1] border border-[#28473F] p-6 sm:p-7 flex flex-col justify-between shadow-xl">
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

      {/* Tactile 3D Inspection Switcher */}
      <div className="max-w-sm mx-auto grid grid-cols-3 gap-1.5 bg-[#EFECE5] p-1 rounded-xl border border-[#E2DDD3]">
        <button
          type="button"
          onClick={() => setView('front')}
          className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
            view === 'front'
              ? 'bg-white text-[#1A1917] shadow-sm'
              : 'text-[#6A655D] hover:text-[#1A1917]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Cover</span>
        </button>
        <button
          type="button"
          onClick={() => setView('angle')}
          className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
            view === 'angle'
              ? 'bg-white text-[#1A1917] shadow-sm'
              : 'text-[#6A655D] hover:text-[#1A1917]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>3D Spine</span>
        </button>
        <button
          type="button"
          onClick={() => setView('back')}
          className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
            view === 'back'
              ? 'bg-white text-[#1A1917] shadow-sm'
              : 'text-[#6A655D] hover:text-[#1A1917]'
          }`}
        >
          <RotateCw className="w-3.5 h-3.5" />
          <span>Back Jacket</span>
        </button>
      </div>
    </div>
  );
};
