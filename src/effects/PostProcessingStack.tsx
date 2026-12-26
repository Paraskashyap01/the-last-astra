import {
  Bloom,
  DepthOfField,
  EffectComposer,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';

interface PostProcessingStackProps {
  enableBloom: boolean;
  enableDOF: boolean;
  isSoftwareGl: boolean;
  energySurge: number;
}

/**
 * Balanced AAA post-processing pipeline.
 * Automatically skipped on software WebGL renderers to preserve responsiveness
 * while keeping lighting/tone-mapping identical via the renderer's ACESFilmic pipeline.
 */
export function PostProcessingStack({
  enableBloom,
  enableDOF,
  isSoftwareGl,
  energySurge,
}: PostProcessingStackProps) {
  if (isSoftwareGl) return null;

  const bloomIntensity = 0.42 + energySurge * 0.35;

  return (
    <EffectComposer multisampling={0}>
      <Bloom
        mipmapBlur
        luminanceThreshold={enableBloom ? 1.0 : 99}
        luminanceSmoothing={0.22}
        intensity={enableBloom ? bloomIntensity : 0}
      />
      {enableDOF ? (
        <DepthOfField
          focusDistance={0.028}
          focalLength={0.055}
          bokehScale={1.35}
        />
      ) : (
        <></>
      )}
      <Vignette eskil={false} offset={0.26} darkness={0.56} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
