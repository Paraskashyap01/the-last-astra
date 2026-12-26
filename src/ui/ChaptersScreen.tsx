import { useState } from 'react';
import { Lock } from 'lucide-react';
import { CHAPTERS } from '../config/chapters';
import { OrnamentalDivider } from './GameIcons';
import { soundEngine } from '../audio/SoundEngine';

interface ChaptersScreenProps {
  visible: boolean;
  onBack: () => void;
  onPreviewChapter1: () => void;
}

export function ChaptersScreen({
  visible,
  onBack,
  onPreviewChapter1,
}: ChaptersScreenProps) {
  const [selected, setSelected] = useState(0);
  const current = CHAPTERS[selected];

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between px-8 sm:px-14 lg:px-20 py-10 overflow-y-auto"
      style={{
        background:
          'linear-gradient(120deg, rgba(6,8,14,0.95) 0%, rgba(10,13,22,0.88) 55%, rgba(6,8,14,0.92) 100%)',
      }}
    >
      {/* Header */}
      <div className="flex items-end justify-between border-b border-[#c89b49]/25 pb-5">
        <div>
          <p className="font-ui text-[11px] tracking-[0.26em] text-[#c89b49]">
            CHRONICLES OF THE ASTRA
          </p>
          <h2 className="mt-1 font-display text-3xl sm:text-4xl tracking-[0.2em] gold-metal-text">
            CHAPTERS
          </h2>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playHover();
            onBack();
          }}
          className="px-5 py-2 border border-[#c89b49]/40 hover:border-[#f2cf84] text-xs font-display tracking-[0.22em] text-[#dfd1b8] hover:text-[#fff1c9] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          BACK
        </button>
      </div>

      {/* Main Content Grid */}
      <div className="my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* 8 Chapter Slots */}
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {CHAPTERS.map((ch, idx) => {
            const isSel = idx === selected;
            return (
              <button
                key={ch.number}
                type="button"
                onClick={() => {
                  soundEngine.playHover();
                  setSelected(idx);
                }}
                className={`relative p-4 text-left border transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[126px] ${
                  isSel
                    ? 'border-[#e6bf72] bg-[#1e1810]/85'
                    : ch.unlocked
                      ? 'border-[#c89b49]/40 bg-[#0d1019]/75 hover:border-[#d9ad5c]'
                      : 'border-white/10 bg-[#090c14]/70 hover:border-white/25 opacity-65'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="font-display text-lg tracking-[0.16em] text-[#e6bf72] tabular-nums">
                    {ch.roman}
                  </span>
                  {!ch.unlocked && <Lock className="w-3.5 h-3.5 text-[#8a8278]" />}
                </div>
                <div className="mt-4">
                  <p className="font-display text-[11px] tracking-[0.14em] leading-snug text-[#e6dac6]">
                    {ch.unlocked ? ch.title : 'SEALED CHAPTER'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Chapter Detail Panel */}
        <div className="lg:col-span-5 lg:pl-8 lg:border-l border-[#c89b49]/20">
          <p className="font-ui text-xs tracking-[0.2em] text-[#c89b49]">
            CHAPTER {current.roman} · {current.location.toUpperCase()}
          </p>
          <h3 className="mt-2 font-display text-2xl sm:text-3xl tracking-[0.16em] text-[#f4dfad]">
            {current.title}
          </h3>
          <OrnamentalDivider className="w-60 my-4" />
          <p className="font-prose text-lg leading-relaxed text-[#cfc3b0]">
            {current.description}
          </p>

          <div className="mt-8">
            {current.unlocked ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playConfirm();
                  onPreviewChapter1();
                }}
                className="px-7 py-3 border border-[#e6bf72] bg-[#c89b49]/15 hover:bg-[#c89b49]/28 text-[#fff0c8] font-display text-xs tracking-[0.26em] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                PREVIEW CHAPTER I
              </button>
            ) : (
              <p className="inline-flex items-center gap-2 text-xs font-ui tracking-[0.14em] text-[#8d8478]">
                <Lock className="w-3.5 h-3.5" />
                <span>{current.subtitle}</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Footer note */}
      <div className="text-[11px] font-ui tracking-[0.14em] text-[#8b8173]">
        PRESS ESC TO RETURN
      </div>
    </div>
  );
}
