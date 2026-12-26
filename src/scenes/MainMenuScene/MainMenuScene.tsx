import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GameSettings, GraphicsPreset } from '../../types/game';
import { GRAPHICS_PRESETS, PARTICLE_MULTIPLIERS, SHADOW_MAP_SIZES } from '../../config/settings';
import { SCENE_LAYOUT } from '../../config/sceneLayout';
import { createSkyMaterial } from '../../shaders/skyShader';
import { TempleFloor } from '../../environments/TempleFloor';
import { TemplePillars } from '../../environments/TemplePillars';
import { HimalayanBackdrop } from '../../environments/HimalayanBackdrop';
import { TempleProps } from '../../environments/TempleProps';
import { Vegetation } from '../../environments/Vegetation';
import { DivineBow } from '../../weapons/DivineBow';
import { SacredPedestal } from '../../environments/SacredPedestal';
import { SacredMandala } from '../../environments/SacredMandala';
import { VeerCharacter } from '../../characters/VeerCharacter';
import { AtmosphericEffects } from '../../effects/AtmosphericEffects';
import { DivineParticles } from '../../effects/DivineParticles';
import { EnergyTrails } from '../../effects/EnergyTrails';
import { EnergyShockwave } from '../../effects/EnergyShockwave';
import { FloatingDebris } from '../../effects/FloatingDebris';
import { WeaponAwakening } from '../../cinematics/WeaponAwakening';
import { createInitialAwakeningState, resetAwakeningState } from '../../config/astraConfig';
import { PostProcessingStack } from '../../effects/PostProcessingStack';
import { CinematicCamera } from '../../camera/CinematicCamera';
import { AdaptivePerformanceMonitor } from '../../systems/performanceMonitor';
import { useGameStore } from '../../stores/gameStore';
import { GameplayScene } from '../../gameplay/GameplayScene';

interface MainMenuSceneProps {
  settings: GameSettings;
  isTransitioning: boolean;
  isChapterIntro: boolean;
  isSoftwareGl: boolean;
  onAwakeningComplete: () => void;
  onAutoDowngrade: (next: GraphicsPreset) => void;
}

/**
 * Loads the real CC0 2K Poly Haven mountain dusk HDRI (`/env/qwantani_dusk_2_2k.hdr`)
 * and pre-filters it via `PMREMGenerator` for realistic wet-stone, bronze, gold, and armor IBL.
 * Falls back gracefully to procedural `RoomEnvironment` if the HDRI fails to load.
 */
function SceneEnvironmentIBL() {
  const { gl, scene } = useThree();

  useEffect(() => {
    let disposed = false;
    let activeTarget: THREE.WebGLRenderTarget | null = null;
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();

    const applyFallback = () => {
      if (disposed) return;
      const roomEnv = new RoomEnvironment();
      const target = pmrem.fromScene(roomEnv, 0.04);
      roomEnv.dispose();
      activeTarget?.dispose();
      activeTarget = target;
      scene.environment = target.texture;
      scene.environmentIntensity = 0.72;
    };

    const rgbeLoader = new RGBELoader();
    rgbeLoader.load(
      '/env/qwantani_dusk_2_2k.hdr',
      (hdrTex) => {
        if (disposed) {
          hdrTex.dispose();
          return;
        }
        hdrTex.mapping = THREE.EquirectangularReflectionMapping;
        const target = pmrem.fromEquirectangular(hdrTex);
        hdrTex.dispose();
        activeTarget?.dispose();
        activeTarget = target;
        scene.environment = target.texture;
        // Rich twilight reflection intensity for wet stone puddles & antique bronze
        scene.environmentIntensity = 0.88;
        console.info('[THE LAST ASTRA] Loaded 2K Poly Haven HDRI (qwantani_dusk_2_2k.hdr)');
      },
      undefined,
      (err) => {
        console.warn('[THE LAST ASTRA] HDRI failed to load; using procedural fallback IBL.', err);
        applyFallback();
      },
    );

    return () => {
      disposed = true;
      scene.environment = null;
      activeTarget?.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  return null;
}

/** Occasional restrained distant Himalayan lightning glow across storm clouds */
function DistantLightning() {
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const timerRef = useRef(0);
  const nextStrikeRef = useRef(7.5);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timerRef.current += dt;
    const t = timerRef.current;
    const light = lightRef.current;
    if (!light) return;

    const elapsed = t - nextStrikeRef.current;
    if (elapsed >= 0 && elapsed < 0.42) {
      // Double-pulse distant thunderhead flash
      const p1 = Math.max(0, 1 - Math.abs(elapsed - 0.06) / 0.06);
      const p2 = Math.max(0, 1 - Math.abs(elapsed - 0.22) / 0.09) * 0.72;
      light.intensity = (p1 + p2) * 3.8;
    } else if (elapsed >= 0.42) {
      light.intensity = 0;
      nextStrikeRef.current = t + 11 + ((Math.sin(t * 17.3) * 0.5 + 0.5) * 9);
    } else {
      light.intensity = 0;
    }
  });

  return (
    <directionalLight
      ref={lightRef}
      position={[28, 22, -48]}
      color="#b9d1ff"
      intensity={0}
    />
  );
}

export function MainMenuScene({
  settings,
  isTransitioning,
  isChapterIntro,
  isSoftwareGl,
  onAwakeningComplete,
  onAutoDowngrade,
}: MainMenuSceneProps) {
  const { gl } = useThree();
  const skyMat = useMemo(() => createSkyMaterial(), []);
  const perfRef = useRef<AdaptivePerformanceMonitor | null>(null);
  const awakeningRef = useRef(createInitialAwakeningState());
  const bowBoundsRef = useRef(new THREE.Box3());
  const bowObjectRef = useRef<THREE.Group | null>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const fillLightRef = useRef<THREE.DirectionalLight>(null);

  if (!perfRef.current) {
    perfRef.current = new AdaptivePerformanceMonitor(settings.preset, onAutoDowngrade);
  }

  const gameState = useGameStore((s) => s.gameState);
  const settingsReturnState = useGameStore((s) => s.settingsReturnState);
  const sessionId = useGameStore((s) => s.sessionId);

  const gameplayMounted =
    gameState === 'CHAPTER_INTRO' ||
    gameState === 'GAMEPLAY' ||
    gameState === 'PAUSED' ||
    gameState === 'INTERACTION' ||
    gameState === 'WEAPON_ACQUISITION_CINEMATIC' ||
    (gameState === 'SETTINGS' && settingsReturnState === 'PAUSED');

  useEffect(() => {
    if (gameState === 'MAIN_MENU') {
      resetAwakeningState(awakeningRef.current);
    }
  }, [gameState, sessionId]);

  useEffect(() => {
    perfRef.current?.setPreset(settings.preset);
  }, [settings.preset]);

  const maxAniso = useMemo(() => {
    try {
      return Math.min(8, gl.capabilities.getMaxAnisotropy());
    } catch {
      return 4;
    }
  }, [gl]);

  const presetCfg = GRAPHICS_PRESETS[settings.preset];
  const shadowMapSize =
    isSoftwareGl || settings.shadowQuality === 'off'
      ? 0
      : SHADOW_MAP_SIZES[settings.shadowQuality];
  const shadowsEnabled = shadowMapSize > 0;
  const particleMult = PARTICLE_MULTIPLIERS[settings.particleDensity];
  const energySurge = isTransitioning || isChapterIntro ? 1 : 0;

  const timeRef = useRef(0);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    skyMat.uniforms.uTime.value = timeRef.current;

    // Gently dim surrounding ambient lights during the Weapon Awakening cinematic
    const dim = THREE.MathUtils.clamp(awakeningRef.current.ambientDim, 0, 1);
    if (hemiRef.current) hemiRef.current.intensity = 0.86 * (1 - dim * 0.45);
    if (sunLightRef.current) sunLightRef.current.intensity = 2.85 * (1 - dim * 0.35);
    if (fillLightRef.current) fillLightRef.current.intensity = 0.48 * (1 - dim * 0.5);

    perfRef.current?.tick(dt, isSoftwareGl);
  });

  useEffect(() => {
    return () => {
      skyMat.dispose();
    };
  }, [skyMat]);

  return (
    <>
      <color attach="background" args={[SCENE_LAYOUT.fogColor]} />
      <fogExp2 attach="fog" args={[SCENE_LAYOUT.fogColor, 0.0115]} />

      <SceneEnvironmentIBL />

      {/* Dramatic storm-lit Himalayan twilight sky dome */}
      <mesh material={skyMat} scale={240}>
        <sphereGeometry args={[1, 36, 22]} />
      </mesh>

      {/* Cool overcast storm blue zenith / damp warm stone ground bounce */}
      <hemisphereLight ref={hemiRef} args={['#5671a3', '#2e2620', 0.86]} />

      {/* Golden sunlight breaking beneath approaching storm clouds across the Himalayan ridge */}
      <directionalLight
        ref={sunLightRef}
        position={[-16, 11.5, -24]}
        intensity={2.85}
        color="#f5c68a"
        castShadow={shadowsEnabled}
        shadow-mapSize={shadowsEnabled ? [shadowMapSize, shadowMapSize] : [512, 512]}
        shadow-camera-left={gameplayMounted ? -26 : -13}
        shadow-camera-right={gameplayMounted ? 26 : 13}
        shadow-camera-top={gameplayMounted ? 24 : 12}
        shadow-camera-bottom={gameplayMounted ? -22 : -8}
        shadow-camera-near={2}
        shadow-camera-far={76}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-radius={3}
      />

      {/* Cool desaturated atmospheric front-left fill */}
      <directionalLight ref={fillLightRef} position={[-12, 8, 14]} intensity={0.48} color="#6280b8" />

      {/* Focused warm golden rim light sculpting Veer's bronze armor, topknot, and saffron sash */}
      <spotLight
        position={[0.65, 3.8, -1.2]}
        angle={0.62}
        penumbra={0.85}
        intensity={26}
        distance={14}
        color="#ffbc69"
      />

      <DistantLightning />

      {!gameplayMounted && (
        <>
          <WeaponAwakening
            isTransitioning={isTransitioning}
            isChapterIntro={isChapterIntro}
            awakeningRef={awakeningRef}
            onComplete={onAwakeningComplete}
          />

          <CinematicCamera
            mouseSensitivity={settings.mouseSensitivity}
            isTransitioning={isTransitioning}
            isChapterIntro={isChapterIntro}
            awakeningRef={awakeningRef}
            bowBoundsRef={bowBoundsRef}
          />
        </>
      )}

      {/* Layered Environment: Himalayas -> Temple Floor & Puddles -> Temple Ruins -> Props/Fire/Bells/Flags -> Vegetation/Pines */}
      <HimalayanBackdrop maxAnisotropy={maxAniso} />
      <TempleFloor maxAnisotropy={maxAniso} showMenuContactShadow={!gameplayMounted} />
      <TemplePillars maxAnisotropy={maxAniso} awakeningRef={awakeningRef} />
      <TempleProps maxAnisotropy={maxAniso} awakeningRef={awakeningRef} />
      <Vegetation grassCount={presetCfg.grassCount} maxAnisotropy={maxAniso} />

      {/* Hero Sanctum: Engraved Mandala, Octagonal Pedestal w/ 8 Dormant Astra Slots, SINGLE DIVYADHANU */}
      <SacredMandala awakeningRef={awakeningRef} />
      <SacredPedestal maxAnisotropy={maxAniso} awakeningRef={awakeningRef} />
      <DivineBow
        ref={bowObjectRef}
        maxAnisotropy={maxAniso}
        awakeningRef={awakeningRef}
        boundsRef={bowBoundsRef}
      />

      {/* Strictly ONE Veer instance at any time: menu hero OR playable Rapier controller */}
      {!gameplayMounted ? (
        <VeerCharacter maxAnisotropy={maxAniso} />
      ) : (
        <GameplayScene
          key={`gameplay_session_${sessionId}`}
          bowRef={bowObjectRef}
          mouseSensitivity={settings.mouseSensitivity}
          cameraShakeIntensity={settings.cameraShakeIntensity}
          reducedFlash={settings.reducedFlash}
          subtitleLanguage={settings.subtitleLanguage}
          maxAnisotropy={maxAniso}
          awakeningRef={awakeningRef}
        />
      )}

      {/* Organic Supernatural Weapon VFX & Awakening Effects */}
      <DivineParticles particleMultiplier={particleMult} awakeningRef={awakeningRef} />
      <EnergyTrails awakeningRef={awakeningRef} />
      <EnergyShockwave awakeningRef={awakeningRef} />
      <FloatingDebris maxAnisotropy={maxAniso} awakeningRef={awakeningRef} />

      {/* Real-time Atmospheric VFX, mist, god rays, leaves, embers, edge rain drips */}
      <AtmosphericEffects
        particleMultiplier={particleMult}
        fogLayers={presetCfg.fogLayers}
        leafCount={presetCfg.leafCount}
        energySurge={energySurge}
      />

      <PostProcessingStack
        enableBloom={settings.bloom}
        enableDOF={presetCfg.enableDOF}
        isSoftwareGl={isSoftwareGl}
        energySurge={energySurge}
      />
    </>
  );
}
