import { AstraCrest, OrnamentalDivider } from './GameIcons';
import { soundEngine } from '../audio/SoundEngine';

interface CreditsScreenProps {
  visible: boolean;
  onBack: () => void;
}

const CREDIT_BLOCKS = [
  { role: 'GAME DIRECTION & CONCEPT', names: ['THE LAST ASTRA STUDIO'] },
  { role: 'ENVIRONMENT & ARCHITECTURE', names: ['Himalayan Temple Sanctum', 'Procedural Sandstone Pipeline'] },
  { role: 'CHARACTER & ARTIFACT DESIGN', names: ['Veer — Warrior Concept', 'The Divine Bow — Astra Craftsmanship'] },
  { role: 'REAL-TIME GRAPHICS & SHADERS', names: ['Three.js · React Three Fiber', 'Custom GLSL Atmospheric Shaders', 'ACES Filmic Color Pipeline'] },
  { role: 'ENVIRONMENTAL SOUNDSCAPE', names: ['Procedural Web Audio Engine', 'Himalayan Wind, Bells & Ember Ambience'] },
  { role: 'PHASE I MILESTONE', names: ['Cinematic Real-Time 3D Main Menu', 'Foundation for Action-Adventure Gameplay'] },
];

export function CreditsScreen({ visible, onBack }: CreditsScreenProps) {
  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col items-center justify-between overflow-hidden"
      style={{
        background:
          'linear-gradient(180deg, rgba(5,7,12,0.97) 0%, rgba(10,12,20,0.92) 50%, rgba(5,7,12,0.98) 100%)',
      }}
    >
      {/* Top fade mask */}
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#05070c] to-transparent z-10 pointer-events-none" />

      {/* Scrolling Credits */}
      <div className="w-full max-w-xl px-8 text-center animate-credits-scroll py-20">
        <AstraCrest className="w-12 h-12 text-[#e6bf72] mx-auto mb-5" />
        <h2 className="font-display text-4xl sm:text-5xl tracking-[0.22em] gold-metal-text">
          THE LAST ASTRA
        </h2>
        <p className="mt-3 font-prose italic text-lg text-[#bcae96]">
          “When the gods fell silent, the weapons remained.”
        </p>
        <OrnamentalDivider centered className="w-64 mx-auto my-10" />

        <div className="space-y-12">
          {CREDIT_BLOCKS.map((block) => (
            <div key={block.role}>
              <p className="font-ui text-[11px] tracking-[0.28em] text-[#c89b49]">
                {block.role}
              </p>
              <div className="mt-2.5 space-y-1.5">
                {block.names.map((name) => (
                  <p key={name} className="font-display text-lg tracking-[0.14em] text-[#ece2cf]">
                    {name}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>

        <OrnamentalDivider centered className="w-52 mx-auto mt-16 mb-8" />
        <p className="font-prose text-base text-[#a39887]">
          Original mythological fiction. All textures, shaders, and audio are procedurally crafted.
        </p>
      </div>

      {/* Bottom Bar */}
      <div className="relative z-20 w-full flex items-center justify-center pb-8 pt-6 bg-gradient-to-t from-[#05070c] via-[#05070c]/90 to-transparent">
        <button
          type="button"
          onClick={() => {
            soundEngine.playHover();
            onBack();
          }}
          className="px-7 py-2.5 border border-[#c89b49]/45 hover:border-[#f2cf84] text-xs font-display tracking-[0.24em] text-[#e6d5b2] hover:text-[#fff1c9] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          RETURN TO MENU
        </button>
      </div>
    </div>
  );
}
