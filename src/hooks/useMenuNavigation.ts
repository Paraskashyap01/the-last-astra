import { useEffect } from 'react';
import { MenuScreen } from '../types/game';
import { soundEngine } from '../audio/SoundEngine';

interface UseMenuNavigationOptions {
  enabled?: boolean;
  screen: MenuScreen;
  itemCount: number;
  activeIndex: number;
  disabledIndices: number[];
  setActiveIndex: (idx: number) => void;
  onSelect: (idx: number) => void;
  onEscape: () => void;
}

/**
 * Keyboard navigation supporting Arrow keys, W/S, Enter, and Escape.
 */
export function useMenuNavigation({
  enabled = true,
  screen,
  itemCount,
  activeIndex,
  disabledIndices,
  setActiveIndex,
  onSelect,
  onEscape,
}: UseMenuNavigationOptions) {
  useEffect(() => {
    if (!enabled) return;
    const findNextEnabled = (start: number, step: 1 | -1): number => {
      let idx = start;
      for (let i = 0; i < itemCount; i++) {
        idx = (idx + step + itemCount) % itemCount;
        if (!disabledIndices.includes(idx)) return idx;
      }
      return start;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        soundEngine.unlock();
        soundEngine.playHover();
        onEscape();
        return;
      }

      if (screen !== 'title') return;

      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        soundEngine.unlock();
        soundEngine.playHover();
        setActiveIndex(findNextEnabled(activeIndex, 1));
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        soundEngine.unlock();
        soundEngine.playHover();
        setActiveIndex(findNextEnabled(activeIndex, -1));
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        soundEngine.unlock();
        if (!disabledIndices.includes(activeIndex)) {
          onSelect(activeIndex);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, screen, itemCount, activeIndex, disabledIndices, setActiveIndex, onSelect, onEscape]);
}
