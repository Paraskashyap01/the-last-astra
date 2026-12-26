import {
  GameSettings,
  GraphicsPreset,
  ParticleDensity,
  ShadowQuality,
  SubtitleLanguage,
} from '../types/game';
import { soundEngine } from '../audio/SoundEngine';

interface SettingsScreenProps {
  visible: boolean;
  settings: GameSettings;
  onUpdate: <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => void;
  onApplyPreset: (preset: GraphicsPreset) => void;
  onToggleFullscreen: () => void;
  onReset: () => void;
  onBack: () => void;
}

const PRESETS: GraphicsPreset[] = ['low', 'medium', 'high', 'ultra'];
const SHADOWS: ShadowQuality[] = ['off', 'low', 'medium', 'high'];
const PARTICLES: ParticleDensity[] = ['low', 'medium', 'high', 'ultra'];
const SUBTITLES: SubtitleLanguage[] = ['english', 'hindi', 'off'];

function SegmentedRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: T[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 border-b border-white/[0.06]">
      <span className="font-display text-xs tracking-[0.2em] text-[#dfd1b8]">
        {label}
      </span>
      <div className="flex items-center gap-1.5">
        {options.map((opt) => {
          const active = opt === value;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => {
                soundEngine.playHover();
                onChange(opt);
              }}
              className={`px-3.5 py-1.5 font-ui text-[11px] uppercase tracking-[0.14em] border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'border-[#e6bf72] bg-[#c89b49]/20 text-[#fff0c8]'
                  : 'border-white/12 text-[#a89e8e] hover:border-[#c89b49]/50 hover:text-[#e8d9be]'
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-white/[0.06]">
      <span className="font-display text-xs tracking-[0.2em] text-[#dfd1b8]">
        {label}
      </span>
      <button
        type="button"
        onClick={() => {
          soundEngine.playHover();
          onChange(!value);
        }}
        className={`px-4 py-1.5 font-ui text-[11px] tracking-[0.16em] border transition-colors cursor-pointer whitespace-nowrap shrink-0 min-w-[84px] ${
          value
            ? 'border-[#e6bf72] bg-[#c89b49]/20 text-[#fff0c8]'
            : 'border-white/15 text-[#9e9588] hover:border-white/30'
        }`}
      >
        {value ? 'ON' : 'OFF'}
      </button>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (val: number) => void;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 border-b border-white/[0.06]">
      <span className="font-display text-xs tracking-[0.2em] text-[#dfd1b8]">
        {label}
      </span>
      <div className="flex items-center gap-4 w-full sm:w-64">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          style={{ ['--slider-pct' as string]: `${pct}%` }}
          className="astra-slider flex-1"
        />
        <span className="font-ui text-xs tabular-nums text-[#e6bf72] w-12 text-right shrink-0">
          {display}
        </span>
      </div>
    </div>
  );
}

export function SettingsScreen({
  visible,
  settings,
  onUpdate,
  onApplyPreset,
  onToggleFullscreen,
  onReset,
  onBack,
}: SettingsScreenProps) {
  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between px-8 sm:px-14 lg:px-20 py-10 overflow-y-auto"
      style={{
        background:
          'linear-gradient(120deg, rgba(6,8,14,0.95) 0%, rgba(10,13,22,0.9) 55%, rgba(6,8,14,0.95) 100%)',
      }}
    >
      {/* Header */}
      <div className="flex items-end justify-between border-b border-[#c89b49]/25 pb-5">
        <div>
          <p className="font-ui text-[11px] tracking-[0.26em] text-[#c89b49]">
            SYSTEM CONFIGURATION
          </p>
          <h2 className="mt-1 font-display text-3xl sm:text-4xl tracking-[0.2em] gold-metal-text">
            SETTINGS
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

      {/* Settings List */}
      <div className="my-auto py-6 max-w-3xl w-full">
        <SegmentedRow
          label="GRAPHICS QUALITY"
          options={PRESETS}
          value={settings.preset}
          onChange={onApplyPreset}
        />

        <SliderRow
          label="RENDER RESOLUTION SCALE"
          value={settings.renderScale}
          min={0.5}
          max={1.5}
          step={0.05}
          display={`${Math.round(settings.renderScale * 100)}%`}
          onChange={(v) => onUpdate('renderScale', v)}
        />

        <SegmentedRow
          label="SHADOW QUALITY"
          options={SHADOWS}
          value={settings.shadowQuality}
          onChange={(v) => onUpdate('shadowQuality', v)}
        />

        <ToggleRow
          label="ANTI-ALIASING"
          value={settings.antiAliasing}
          onChange={(v) => onUpdate('antiAliasing', v)}
        />

        <ToggleRow
          label="BLOOM"
          value={settings.bloom}
          onChange={(v) => onUpdate('bloom', v)}
        />

        <SegmentedRow
          label="PARTICLE DENSITY"
          options={PARTICLES}
          value={settings.particleDensity}
          onChange={(v) => onUpdate('particleDensity', v)}
        />

        <SliderRow
          label="SOUND VOLUME"
          value={settings.volume}
          min={0}
          max={1}
          step={0.02}
          display={`${Math.round(settings.volume * 100)}%`}
          onChange={(v) => {
            soundEngine.unlock();
            onUpdate('volume', v);
          }}
        />

        <SliderRow
          label="MOUSE SENSITIVITY"
          value={settings.mouseSensitivity}
          min={0.2}
          max={2.0}
          step={0.1}
          display={`${settings.mouseSensitivity.toFixed(1)}x`}
          onChange={(v) => onUpdate('mouseSensitivity', v)}
        />

        <SliderRow
          label="CAMERA SHAKE"
          value={settings.cameraShakeIntensity}
          min={0}
          max={1}
          step={0.05}
          display={
            settings.cameraShakeIntensity <= 0.01
              ? 'OFF'
              : `${Math.round(settings.cameraShakeIntensity * 100)}%`
          }
          onChange={(v) => onUpdate('cameraShakeIntensity', v)}
        />

        <SegmentedRow
          label="SUBTITLES"
          options={SUBTITLES}
          value={settings.subtitleLanguage}
          onChange={(v) => onUpdate('subtitleLanguage', v)}
        />

        <ToggleRow
          label="REDUCED FLASH"
          value={settings.reducedFlash}
          onChange={(v) => onUpdate('reducedFlash', v)}
        />

        <div className="flex items-center justify-between py-3 border-b border-white/[0.06]">
          <span className="font-display text-xs tracking-[0.2em] text-[#dfd1b8]">
            FULLSCREEN MODE
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.playHover();
              onToggleFullscreen();
            }}
            className="px-4 py-1.5 font-ui text-[11px] tracking-[0.16em] border border-[#c89b49]/45 hover:border-[#f2cf84] text-[#e8d2a2] hover:text-[#fff1c9] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {settings.fullscreen ? 'EXIT FULLSCREEN' : 'ENTER FULLSCREEN'}
          </button>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-between pt-4 border-t border-white/[0.06]">
        <span className="text-[11px] font-ui tracking-[0.14em] text-[#8b8173]">
          CHANGES ARE SAVED AUTOMATICALLY
        </span>
        <button
          type="button"
          onClick={() => {
            soundEngine.playConfirm();
            onReset();
          }}
          className="text-xs font-display tracking-[0.2em] text-[#b8a582] hover:text-[#f2cf84] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          RESET DEFAULTS
        </button>
      </div>
    </div>
  );
}
