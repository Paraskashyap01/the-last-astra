import { useCallback, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { GameSettings, GraphicsPreset } from '../../types/game';
import { detectSoftwareWebGL } from '../../utils/webgl';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import { MainMenuScene } from './MainMenuScene';

interface SceneCanvasProps {
  settings: GameSettings;
  isTransitioning: boolean;
  isChapterIntro: boolean;
  onAwakeningComplete: () => void;
  onAutoDowngrade: (next: GraphicsPreset) => void;
}

export function SceneCanvas({
  settings,
  isTransitioning,
  isChapterIntro,
  onAwakeningComplete,
  onAutoDowngrade,
}: SceneCanvasProps) {
  const [contextLost, setContextLost] = useState(false);
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);

  const dpr = useMemo<[number, number]>(() => {
    if (isSoftwareGl) return [1, 1];
    const scaled = Math.max(0.6, Math.min(2.0, settings.renderScale * (window.devicePixelRatio || 1)));
    return [Math.min(1, scaled), scaled];
  }, [isSoftwareGl, settings.renderScale]);

  const handleCreated = useCallback(
    ({ gl }: { gl: THREE.WebGLRenderer }) => {
      gl.shadowMap.type = THREE.PCFShadowMap;
      const dom = gl.domElement;
      const onLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const onRestored = () => {
        setContextLost(false);
      };
      dom.addEventListener('webglcontextlost', onLost, false);
      dom.addEventListener('webglcontextrestored', onRestored, false);
    },
    [],
  );

  if (contextLost) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#090b12] text-[#e8dfd0]">
        <div className="text-center px-6">
          <p className="font-display text-xl tracking-[0.22em] text-[#e6bf72]">
            DISPLAY CONTEXT LOST
          </p>
          <p className="mt-2 text-sm text-[#a69c8c]">
            Restoring the temple renderer...
          </p>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary
      fallback={
        <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_70%_40%,#2d3448_0%,#111524_55%,#07090f_100%)]" />
      }
    >
      <div className="fixed inset-0 w-full h-full">
        <Canvas
          key={settings.antiAliasing ? 'aa-on' : 'aa-off'}
          shadows={!isSoftwareGl && settings.shadowQuality !== 'off' ? 'percentage' : false}
          dpr={dpr}
          camera={{ fov: 44, near: 0.1, far: 340, position: [-1.45, 2.48, 8.15] }}
          gl={{
            antialias: !isSoftwareGl && settings.antiAliasing,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
            outputColorSpace: THREE.SRGBColorSpace,
          }}
          onCreated={handleCreated}
        >
          <MainMenuScene
            settings={settings}
            isTransitioning={isTransitioning}
            isChapterIntro={isChapterIntro}
            isSoftwareGl={isSoftwareGl}
            onAwakeningComplete={onAwakeningComplete}
            onAutoDowngrade={onAutoDowngrade}
          />
        </Canvas>
      </div>
    </ErrorBoundary>
  );
}
