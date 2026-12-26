import { useGameStore } from '../stores/gameStore';
import { usePlayerStore } from '../stores/playerStore';

/**
 * Extended Phase 2.1 hidden F3 developer telemetry & visual debug overlay.
 * All visualizers default to OFF.
 */
export function DebugOverlay() {
  const showDebug = useGameStore((s) => s.showDebug);
  const gameState = useGameStore((s) => s.gameState);
  const showColliders = useGameStore((s) => s.showColliders);
  const debugSkeleton = useGameStore((s) => s.debugSkeleton);
  const debugFootIK = useGameStore((s) => s.debugFootIK);
  const debugTraversal = useGameStore((s) => s.debugTraversal);
  const debugCameraRay = useGameStore((s) => s.debugCameraRay);

  const toggleColliders = useGameStore((s) => s.toggleColliders);
  const toggleDebugSkeleton = useGameStore((s) => s.toggleDebugSkeleton);
  const toggleDebugFootIK = useGameStore((s) => s.toggleDebugFootIK);
  const toggleDebugTraversal = useGameStore((s) => s.toggleDebugTraversal);
  const toggleDebugCameraRay = useGameStore((s) => s.toggleDebugCameraRay);

  const pointerLocked = useGameStore((s) => s.pointerLocked);
  const snap = usePlayerStore();

  if (!showDebug) return null;

  return (
    <div
      data-ui-overlay="true"
      className="fixed top-16 right-7 z-40 w-72 bg-[#070a10]/90 border border-[#c89b49]/40 backdrop-blur-sm p-3.5 text-[11px] font-mono text-[#dfd8cb] select-none"
    >
      <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-white/10">
        <span className="text-[#f2cf84] font-semibold tracking-wider">DEBUG [F3]</span>
        <span className="text-[10px] text-[#9fa7b5]">{gameState}</span>
      </div>

      <div className="space-y-1 text-[10px] leading-snug">
        <Row label="FPS / Frame" value={`${snap.fps} (${snap.frameTimeMs} ms)`} />
        <Row label="Draw / Tris" value={`${snap.drawCalls} / ${snap.triangles.toLocaleString()}`} />
        <Row label="Move State" value={snap.movementState} />
        <Row label="Animation" value={snap.animation} />
        <div className="pt-0.5 pb-1 text-[9px] text-[#f2cf84]/90 truncate" title={snap.blendWeightsText}>
          Weights: {snap.blendWeightsText}
        </div>
        <Row label="Pos (XYZ)" value={`${snap.position[0]}, ${snap.position[1]}, ${snap.position[2]}`} />
        <Row label="Vel (XYZ)" value={`${snap.velocity[0]}, ${snap.velocity[1]}, ${snap.velocity[2]}`} />
        <Row label="Speed / Slope" value={`${snap.speed} m/s · ${snap.slopeDeg}°`} />
        <Row label="Grounded" value={snap.grounded ? 'YES' : 'NO'} />
        <Row label="Foot Contact" value={`L:${snap.leftFootContact}  R:${snap.rightFootContact}`} />
        <Row label="Surface" value={snap.surfaceType} />
        <Row label="Traversal" value={snap.traversalActive} />
        <Row label="Shoulder [V]" value={snap.shoulderSide.toUpperCase()} />
        <Row label="Camera" value={pointerLocked ? 'pointer_lock' : snap.cameraMode} />
      </div>

      <div className="mt-3 pt-2 border-t border-white/10 grid grid-cols-2 gap-1.5">
        <ToggleBtn active={debugSkeleton} label="Skeleton" onClick={toggleDebugSkeleton} />
        <ToggleBtn active={showColliders} label="Colliders" onClick={toggleColliders} />
        <ToggleBtn active={debugFootIK} label="Foot IK" onClick={toggleDebugFootIK} />
        <ToggleBtn active={debugTraversal} label="Traversal" onClick={toggleDebugTraversal} />
        <ToggleBtn active={debugCameraRay} label="Cam Ray" onClick={toggleDebugCameraRay} span2 />
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-[#8f97a8]">{label}</span>
      <span className="text-[#efe7d8] tabular-nums">{value}</span>
    </div>
  );
}

function ToggleBtn({
  active,
  label,
  onClick,
  span2 = false,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  span2?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`py-1 border text-[9px] tracking-widest uppercase cursor-pointer transition-colors ${
        span2 ? 'col-span-2' : ''
      } ${
        active
          ? 'border-[#f2cf84] bg-[#c89b49]/25 text-[#fff2cf]'
          : 'border-white/20 text-[#b8b0a2] hover:border-[#c89b49]/60'
      }`}
    >
      {label}: {active ? 'ON' : 'OFF'}
    </button>
  );
}
