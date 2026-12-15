import { useMemo, useState } from 'react';
import { BookOpen, ScanSearch, Search } from 'lucide-react';
import { HERITAGE_SAMPLES } from '../data/heritageSamples';
import type { HeritageSample } from '../types/heritage';

interface HeritageExplorerProps {
  onLoadSampleInScanner: (sample: HeritageSample) => void;
}

export function HeritageExplorer({ onLoadSampleInScanner }: HeritageExplorerProps) {
  const [search, setSearch] = useState('');
  const [scriptFilter, setScriptFilter] = useState<string>('All');
  const [selectedSample, setSelectedSample] = useState<HeritageSample | null>(HERITAGE_SAMPLES[0]);

  const scripts = useMemo(() => {
    const unique = Array.from(new Set(HERITAGE_SAMPLES.map((s) => s.script)));
    return ['All', ...unique];
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return HERITAGE_SAMPLES.filter((item) => {
      const matchesScript = scriptFilter === 'All' || item.script === scriptFilter;
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.script.toLowerCase().includes(q) ||
        item.language.toLowerCase().includes(q) ||
        item.region.toLowerCase().includes(q) ||
        item.period.toLowerCase().includes(q);
      return matchesScript && matchesQuery;
    });
  }, [search, scriptFilter]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E3DACB] dark:border-[#342B27] pb-6">
        <div>
          <p className="text-xs tracking-[0.16em] uppercase text-[#542C32] dark:text-[#D4AC63] font-medium mb-1">
            Curated Epigraphic Reference Gallery
          </p>
          <h2 className="font-display text-3xl font-semibold">Heritage Explorer</h2>
          <p className="text-sm text-[#665E55] dark:text-[#B6ABA0] mt-1">
            Educational specimens representing major Indian epigraphic traditions. Load any specimen
            image directly into the AI Scanner to test preprocessing and vision analysis.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#665E55]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by script, region, era..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] text-sm focus:outline-none focus:ring-2 focus:ring-[#C49A52]"
          />
        </div>
      </div>

      {/* Script Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-lg bg-[#F2ECE1] dark:bg-[#251F1C] w-fit">
        {scripts.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setScriptFilter(s)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              scriptFilter === s
                ? 'bg-white dark:bg-[#1D1816] text-[#542C32] dark:text-[#D4AC63] shadow-xs'
                : 'text-[#665E55] dark:text-[#B6ABA0] hover:text-[#282521] dark:hover:text-[#F3EDE2]'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Grid + Detail Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
          {filtered.map((sample) => {
            const isSelected = selectedSample?.id === sample.id;
            return (
              <div
                key={sample.id}
                onClick={() => setSelectedSample(sample)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setSelectedSample(sample);
                }}
                className={`rounded-xl border overflow-hidden bg-white dark:bg-[#1D1816] transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#542C32] dark:border-[#D4AC63]'
                    : 'border-[#E3DACB] dark:border-[#342B27] hover:border-[#C49A52]'
                }`}
              >
                {sample.imageUrl ? (
                  <div className="h-44 bg-[#EBE3D5] dark:bg-[#251F1C] overflow-hidden">
                    <img
                      src={sample.imageUrl}
                      alt={sample.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="h-44 bg-[#F2ECE1] dark:bg-[#251F1C] flex flex-col items-center justify-center p-4 text-center border-b border-[#E3DACB] dark:border-[#342B27]">
                    <p className="font-display text-2xl text-[#542C32] dark:text-[#D4AC63] mb-1">
                      {sample.sampleTranscription}
                    </p>
                    <p className="text-[11px] text-[#665E55] dark:text-[#B6ABA0]">
                      Paleographic Typographic Reference Plate
                    </p>
                  </div>
                )}

                <div className="p-4">
                  <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] mb-1">
                    {sample.script} · {sample.period}
                  </p>
                  <h3 className="font-display text-lg font-semibold leading-snug mb-2">
                    {sample.title}
                  </h3>
                  <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] line-clamp-2">
                    {sample.description}
                  </p>
                </div>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="sm:col-span-2 p-8 rounded-xl border border-[#E3DACB] dark:border-[#342B27] text-center text-sm text-[#665E55] dark:text-[#B6ABA0]">
              No matching historical specimens found for "{search}".
            </div>
          )}
        </div>

        {/* Selected Accession Detail Panel */}
        {selectedSample && (
          <div className="lg:col-span-5 rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] p-6 space-y-5 lg:sticky lg:top-20">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#542C32] dark:text-[#D4AC63] font-medium mb-1">
                Educational Example · {selectedSample.script}
              </p>
              <h3 className="font-display text-2xl font-semibold leading-snug">
                {selectedSample.title}
              </h3>
            </div>

            {selectedSample.imageUrl && (
              <div className="rounded-lg overflow-hidden border border-[#E3DACB] dark:border-[#342B27] h-52 bg-[#F2ECE1] dark:bg-[#251F1C]">
                <img
                  src={selectedSample.imageUrl}
                  alt={selectedSample.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <dl className="divide-y divide-[#E3DACB] dark:divide-[#342B27] text-xs">
              <div className="py-2 flex justify-between gap-4">
                <dt className="text-[#665E55] dark:text-[#B6ABA0]">Language</dt>
                <dd className="font-medium text-right">{selectedSample.language}</dd>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <dt className="text-[#665E55] dark:text-[#B6ABA0]">Historical Period</dt>
                <dd className="font-medium text-right">{selectedSample.period}</dd>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <dt className="text-[#665E55] dark:text-[#B6ABA0]">Region</dt>
                <dd className="font-medium text-right">{selectedSample.region}</dd>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <dt className="text-[#665E55] dark:text-[#B6ABA0]">Medium</dt>
                <dd className="font-medium text-right">{selectedSample.material}</dd>
              </div>
            </dl>

            <div className="space-y-3 text-sm">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-1">
                  Sample Reading &amp; Transliteration
                </h4>
                <p className="p-3 rounded-lg bg-[#F8F5EF] dark:bg-[#251F1C] font-mono text-xs leading-relaxed">
                  {selectedSample.sampleTranscription}
                </p>
                <p className="text-xs italic text-[#665E55] dark:text-[#B6ABA0] mt-1.5">
                  {selectedSample.sampleTransliteration}
                </p>
                <p className="text-xs mt-1 text-[#282521] dark:text-[#F3EDE2]">
                  "{selectedSample.sampleTranslation}"
                </p>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-1">
                  Historical Importance
                </h4>
                <p className="text-xs leading-relaxed text-[#665E55] dark:text-[#B6ABA0]">
                  {selectedSample.historicalImportance}
                </p>
              </div>

              <div className="flex items-start gap-2 text-[11px] text-[#665E55] dark:text-[#B6ABA0] pt-2 border-t border-[#E3DACB] dark:border-[#342B27]">
                <BookOpen className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#542C32] dark:text-[#D4AC63]" />
                <span>{selectedSample.citationNote}</span>
              </div>
            </div>

            {selectedSample.imageUrl && (
              <button
                type="button"
                onClick={() => onLoadSampleInScanner(selectedSample)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#542C32] hover:bg-[#422126] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <ScanSearch className="w-4 h-4" />
                Load Specimen into AI Scanner
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
