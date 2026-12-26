import { useGameStore } from '../stores/gameStore';
import { AstraCrest, OrnamentalDivider } from './GameIcons';
import { InteractionProgress } from './InteractionProgress';

/**
 * Floating interaction prompts during GAMEPLAY:
 * - [E] EXAMINE DIVYADHANU before examination
 * - [HOLD E] CLAIM DIVYADHANU with 1.5s golden circular progress ring after examination
 * - [E] INSPECT SEALED GATE at the awakened North doorway post-acquisition
 * Plus the reverent Divyadhanu Lore Panel and Sealed Gate message modal.
 */
export function InteractionPrompt() {
  const gameState = useGameStore((s) => s.gameState);
  const target = useGameStore((s) => s.interactionTarget);
  const bowExamined = useGameStore((s) => s.bowExamined);
  const bowAcquired = useGameStore((s) => s.bowAcquired);
  const claimHoldProgress = useGameStore((s) => s.claimHoldProgress);
  const gateMessageVisible = useGameStore((s) => s.gateMessageVisible);
  const setGateMessageVisible = useGameStore((s) => s.setGateMessageVisible);
  const endInteraction = useGameStore((s) => s.endInteraction);

  const showExaminePrompt = gameState === 'GAMEPLAY' && target === 'divyadhanu' && !bowExamined && !bowAcquired;
  const showClaimPrompt = gameState === 'GAMEPLAY' && target === 'divyadhanu' && bowExamined && !bowAcquired;
  const showGatePrompt = gameState === 'GAMEPLAY' && target === 'sealed_gate' && bowAcquired && !gateMessageVisible;

  return (
    <>
      {/* Proximity prompt: Examine Divyadhanu */}
      <div
        className={`fixed bottom-24 left-1/2 -translate-x-1/2 z-20 pointer-events-none transition-all duration-300 ${
          showExaminePrompt ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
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

      {/* Proximity prompt: Hold E to Claim Divyadhanu */}
      <div
        className={`fixed bottom-24 left-1/2 -translate-x-1/2 z-20 pointer-events-none transition-all duration-300 ${
          showClaimPrompt ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
        }`}
      >
        <InteractionProgress
          progress={claimHoldProgress}
          label="CLAIM DIVYADHANU"
          keyLabel="E"
        />
      </div>

      {/* Proximity prompt: Inspect Sealed Gate */}
      <div
        className={`fixed bottom-24 left-1/2 -translate-x-1/2 z-20 pointer-events-none transition-all duration-300 ${
          showGatePrompt ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
        }`}
      >
        <div className="flex items-center gap-3 px-5 py-2 bg-[#090b12]/78 backdrop-blur-sm border border-[#d6ab5a]/55 shadow-[0_6px_28px_rgba(0,0,0,0.6)]">
          <span className="inline-flex items-center justify-center w-6 h-6 border border-[#f2cf84] font-display text-xs text-[#fff1c9]">
            E
          </span>
          <span className="font-display text-xs tracking-[0.22em] text-[#efe3cc] whitespace-nowrap">
            INSPECT SEALED GATE
          </span>
        </div>
      </div>

      {/* Reverent Weapon Lore Overlay */}
      {gameState === 'INTERACTION' && (
        <div
          data-ui-overlay="true"
          className="fixed inset-0 z-20 flex items-center justify-end px-8 sm:px-14 pointer-events-none"
        >
          <div className="pointer-events-auto max-w-md w-full bg-[#090b12]/88 backdrop-blur-md border border-[#c89b49]/45 p-7 shadow-[0_18px_56px_rgba(0,0,0,0.72)]">
            <div className="flex items-center gap-3 mb-2">
              <AstraCrest className="w-6 h-6 text-[#e6bf72]" />
              <span className="font-ui text-[10px] uppercase tracking-[0.3em] text-[#c9a054]">
                The Celestial Bow
              </span>
            </div>

            <h3 className="font-display text-3xl tracking-[0.2em] gold-metal-text">
              DIVYADHANU
            </h3>

            <OrnamentalDivider className="w-48 my-4" />

            <p className="font-prose text-base sm:text-lg leading-relaxed text-[#ece0cc]/95 italic">
              &ldquo;Forged during the age of celestial warriors, this sacred weapon has remained
              dormant for countless generations. Its power can only be awakened by the blood of its
              rightful guardian.&rdquo;
            </p>

            <p className="mt-4 font-prose text-sm leading-relaxed text-[#c9b99e]/82">
              Eight dormant seals ring the octagonal sanctuary — Agneyastra, Varunastra,
              Vayavyastra, Vajrastra, Nagastra, Garudastra, Pashupatastra, and Brahmastra.
            </p>

            <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between">
              <span className="font-ui text-[10px] tracking-[0.22em] text-[#d4ad5f]">
                HOLD [E] TO CLAIM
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

      {/* Subtle Sealed Gate Lore Message */}
      {gateMessageVisible && (
        <div
          data-ui-overlay="true"
          className="fixed inset-0 z-20 flex items-center justify-center px-6 bg-black/35 backdrop-blur-[2px]"
        >
          <div className="max-w-md w-full bg-[#090b12]/92 border border-[#c89b49]/50 p-7 text-center shadow-[0_20px_60px_rgba(0,0,0,0.78)]">
            <p className="font-ui text-[10px] tracking-[0.34em] text-[#c9a054] uppercase">
              Chapter I · North Sanctum
            </p>
            <h3 className="mt-1 font-display text-2xl tracking-[0.22em] gold-metal-text">
              THE SEALED GATE
            </h3>
            <OrnamentalDivider className="w-44 mx-auto my-4" />
            <p className="font-prose italic text-base sm:text-lg leading-relaxed text-[#ece0cc]/92">
              Golden seams pulse beneath centuries of mountain frost. Awakened by Divyadhanu, the
              threshold waits for the path beyond the Forgotten Temple.
            </p>
            <p className="mt-3 font-ui text-[10px] tracking-[0.2em] text-[#9f9380]">
              THE JOURNEY CONTINUES IN CHAPTER II
            </p>
            <button
              type="button"
              onClick={() => setGateMessageVisible(false)}
              className="mt-6 px-6 py-2 border border-[#c89b49]/55 hover:border-[#f2cf84] text-[#f2dfba] font-display text-[11px] tracking-[0.24em] hover:bg-[#c89b49]/15 transition-colors cursor-pointer"
            >
              CLOSE
            </button>
          </div>
        </div>
      )}
    </>
  );
}

