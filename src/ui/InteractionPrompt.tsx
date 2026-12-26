import { useGameStore } from '../stores/gameStore';
import { AstraCrest, OrnamentalDivider } from './GameIcons';

/**
 * Floating [E] Examine Divyadhanu interaction prompt during GAMEPLAY,
 * and the reverent Divyadhanu Lore Panel while in INTERACTION state.
 */
export function InteractionPrompt() {
  const gameState = useGameStore((s) => s.gameState);
  const target = useGameStore((s) => s.interactionTarget);
  const endInteraction = useGameStore((s) => s.endInteraction);

  return (
    <>
      {/* Proximity prompt */}
      <div
        className={`fixed bottom-24 left-1/2 -translate-x-1/2 z-20 pointer-events-none transition-all duration-300 ${
          gameState === 'GAMEPLAY' && target === 'divyadhanu'
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 translate-y-2'
        }`}
      >
        <div className="flex items-center gap-3 px-5 py-2 bg-[#090b12]/78 backdrop-blur-sm border border-[#d6ab5a]/55 shadow-[0_6px_28px_rgba(0,0,0,0.6)]">
          <span className="inline-flex items-center justify-center w-6 h-6 border border-[#f2cf84] font-display text-xs text-[#fff1c9]">
            E
          </span>
          <span className="font-display text-xs tracking-[0.22em] text-[#efe3cc] whitespace-nowrap">
            EXAMINE DIVYADHANU
          </span>
        </div>
      </div>

      {/* Reverent Weapon Lore Overlay */}
      {gameState === 'INTERACTION' && (
        <div
          data-ui-overlay="true"
          className="fixed inset-0 z-20 flex items-center justify-end px-8 sm:px-14 pointer-events-none"
        >
          <div className="pointer-events-auto max-w-md w-full bg-[#090b12]/86 backdrop-blur-md border border-[#c89b49]/45 p-7 shadow-[0_18px_56px_rgba(0,0,0,0.72)]">
            <div className="flex items-center gap-3 mb-2">
              <AstraCrest className="w-6 h-6 text-[#e6bf72]" />
              <span className="font-ui text-[10px] uppercase tracking-[0.3em] text-[#c9a054]">
                Celestial Relic
              </span>
            </div>

            <h3 className="font-display text-3xl tracking-[0.2em] gold-metal-text">
              DIVYADHANU
            </h3>

            <OrnamentalDivider className="w-48 my-4" />

            <p className="font-prose text-base leading-relaxed text-[#e3d7c4]/92">
              Forged millennia ago by the celestial artisans of the high peaks, Divyadhanu sleeps
              within an octagonal sanctuary bound by eight dormant Astra seals. Even unstrung, its
              central amber heart resonates with a lineage older than memory.
            </p>

            <p className="mt-4 font-prose italic text-sm leading-relaxed text-[#c9b99e]/85">
              Eight vessels wait in silence around the pedestal — Agneyastra, Varunastra,
              Vayavyastra, Vajrastra, Nagastra, Garudastra, Pashupatastra, and Brahmastra.
            </p>

            <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between">
              <span className="font-ui text-[10px] tracking-[0.22em] text-[#9e9381]">
                ESC — RETURN
              </span>
              <button
                type="button"
                onClick={endInteraction}
                className="px-5 py-2 border border-[#c89b49]/55 hover:border-[#f2cf84] text-[#f2dfba] font-display text-[11px] tracking-[0.24em] hover:bg-[#c89b49]/15 transition-colors cursor-pointer"
              >
                RETURN
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
