import { useState } from 'react';
import { Columns2, MoveHorizontal } from 'lucide-react';

interface ImageComparisonSliderProps {
  originalUrl: string;
  enhancedUrl: string;
}

export function ImageComparisonSlider({ originalUrl, enhancedUrl }: ImageComparisonSliderProps) {
  const [viewMode, setViewMode] = useState<'slider' | 'side-by-side'>('slider');
  const [position, setPosition] = useState(50);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#665E55] dark:text-[#B6ABA0]">
          Comparison View — Original Stone / Copper Plate vs Enhanced Plate
        </span>
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F2ECE1] dark:bg-[#251F1C]">
          <button
            type="button"
            onClick={() => setViewMode('slider')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'slider'
                ? 'bg-white dark:bg-[#1D1816] text-[#282521] dark:text-[#F3EDE2] shadow-xs'
                : 'text-[#665E55] dark:text-[#B6ABA0]'
            }`}
          >
            <MoveHorizontal className="w-3.5 h-3.5" />
            Slider
          </button>
          <button
            type="button"
            onClick={() => setViewMode('side-by-side')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'side-by-side'
                ? 'bg-white dark:bg-[#1D1816] text-[#282521] dark:text-[#F3EDE2] shadow-xs'
                : 'text-[#665E55] dark:text-[#B6ABA0]'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            Side by Side
          </button>
        </div>
      </div>

      {viewMode === 'side-by-side' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-lg border border-[#E3DACB] dark:border-[#342B27] overflow-hidden bg-[#EBE3D5] dark:bg-[#14110F]">
            <div className="px-3 py-1.5 text-xs font-medium border-b border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#1D1816]">
              Original Photograph
            </div>
            <img
              src={originalUrl}
              alt="Original uploaded inscription"
              referrerPolicy="no-referrer"
              className="w-full h-64 object-contain bg-black/5"
            />
          </div>
          <div className="rounded-lg border border-[#E3DACB] dark:border-[#342B27] overflow-hidden bg-[#EBE3D5] dark:bg-[#14110F]">
            <div className="px-3 py-1.5 text-xs font-medium border-b border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#1D1816]">
              Preprocessed Plate
            </div>
            <img
              src={enhancedUrl}
              alt="Preprocessed enhanced inscription"
              referrerPolicy="no-referrer"
              className="w-full h-64 object-contain bg-black/5"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="relative w-full h-72 sm:h-80 rounded-lg overflow-hidden border border-[#E3DACB] dark:border-[#342B27] bg-[#1D1816] select-none">
            {/* Underlying Enhanced Image */}
            <img
              src={enhancedUrl}
              alt="Preprocessed enhanced inscription"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-contain"
            />
            {/* Clipped Original Image */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
            >
              <img
                src={originalUrl}
                alt="Original inscription"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain bg-[#1D1816]"
              />
            </div>

            {/* Divider line */}
            <div
              className="absolute inset-y-0 w-0.5 bg-[#C49A52] pointer-events-none"
              style={{ left: `${position}%` }}
            >
              <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[#542C32] border-2 border-[#C49A52] text-white flex items-center justify-center shadow-md">
                <MoveHorizontal className="w-3.5 h-3.5" />
              </div>
            </div>

            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/70 text-[11px] text-white">
              Original
            </span>
            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-black/70 text-[11px] text-[#E6C584]">
              Enhanced
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={100}
            value={position}
            onChange={(e) => setPosition(Number(e.target.value))}
            aria-label="Adjust original and preprocessed image comparison slider"
            className="w-full accent-[#542C32] cursor-pointer"
          />
        </div>
      )}
    </div>
  );
}
