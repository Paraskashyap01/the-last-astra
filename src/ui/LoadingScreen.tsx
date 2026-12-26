import { LoadingProgress } from '../types/game';
import { AstraCrest, OrnamentalDivider } from './GameIcons';

interface LoadingScreenProps {
  loading: LoadingProgress;
  visible: boolean;
}

export function LoadingScreen({ loading, visible }: LoadingScreenProps) {
  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#07090f] transition-opacity duration-700 ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div className="flex flex-col items-center max-w-md w-full px-8 text-center">
        <AstraCrest className="w-14 h-14 text-[#d8aa54] mb-6" />

        <h1 className="font-display text-3xl sm:text-4xl tracking-[0.26em] gold-metal-text">
          THE LAST ASTRA
        </h1>

        <OrnamentalDivider centered className="w-64 my-5" />

        {/* Real staged asset progress bar */}
        <div className="w-full h-[2px] bg-[#1e2230] overflow-hidden mt-3">
          <div
            className="h-full bg-gradient-to-r from-[#8e6323] via-[#f0cb7e] to-[#c48d3a] transition-all duration-300 ease-out"
            style={{ width: `${Math.min(100, Math.max(0, loading.progress))}%` }}
          />
        </div>

        <div className="mt-4 flex items-center justify-between w-full text-xs font-ui tracking-[0.12em] text-[#a69c8c]">
          <span className="truncate pr-3">{loading.stage}</span>
          <span className="tabular-nums text-[#d8b064] shrink-0">
            {Math.round(loading.progress)}%
          </span>
        </div>
      </div>
    </div>
  );
}
