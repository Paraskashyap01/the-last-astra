import { useGameStore } from '../stores/gameStore';

interface HintDef {
  key: string;
  label: string;
  done: boolean;
}

/**
 * Progressive first-time control hints persisted in localStorage.
 * Displays strictly one unobtrusive hint at a time in the bottom-left corner.
 */
export function TutorialHints() {
  const gameState = useGameStore((s) => s.gameState);
  const tutorial = useGameStore((s) => s.tutorial);
  const interactionTarget = useGameStore((s) => s.interactionTarget);

  if (gameState !== 'GAMEPLAY') return null;

  const sequence: HintDef[] = [
    { key: 'WASD', label: 'Move', done: tutorial.moved },
    { key: 'MOUSE', label: 'Drag / Look Around', done: tutorial.looked },
    { key: 'SHIFT', label: 'Sprint', done: tutorial.sprinted },
    { key: 'SPACE', label: 'Jump', done: tutorial.jumped },
    { key: 'CTRL', label: 'Dodge Roll', done: tutorial.dodged },
    { key: 'C', label: 'Crouch (Low Arches)', done: tutorial.crouched },
  ];

  const active =
    interactionTarget === 'divyadhanu' && !tutorial.interacted
      ? { key: 'E', label: 'Interact', done: false }
      : sequence.find((h) => !h.done);

  if (!active) return null;

  return (
    <div className="fixed bottom-7 left-7 z-10 pointer-events-none select-none transition-opacity duration-500">
      <div className="flex items-center gap-2.5 px-3.5 py-2 bg-[#090b12]/65 border border-white/[0.08] backdrop-blur-sm">
        <span className="px-2 py-0.5 border border-[#c89b49]/60 font-display text-[10px] tracking-[0.16em] text-[#f2cf84]">
          {active.key}
        </span>
        <span className="font-ui text-[11px] tracking-[0.14em] text-[#dfd4c1]">
          {active.label}
        </span>
      </div>
    </div>
  );
}
