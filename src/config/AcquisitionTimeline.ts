/**
 * Deterministic 30-second timeline configuration for the DIVYADHANU acquisition cinematic.
 * Shot boundaries, subtitle cues (Hindi Devanagari + English), and local voiceover paths.
 * Note: Missing optional local dialogue MP3 files fail silently without errors.
 */

export interface CinematicShotDef {
  id: string;
  label: string;
  start: number;
  end: number;
  fovStart: number;
  fovEnd: number;
}

export interface SubtitleCue {
  id: string;
  start: number;
  end: number;
  speaker: string;
  hindi: string;
  english: string;
  audioPath: string;
}

export const ACQUISITION_TOTAL_DURATION = 30.0;
export const HOLD_INTERACT_DURATION = 1.5;
export const HOLD_SKIP_DURATION = 1.5;

export const ACQUISITION_SHOTS: readonly CinematicShotDef[] = [
  { id: 'shot1_the_call', label: 'The Call', start: 0.0, end: 3.0, fovStart: 54, fovEnd: 50 },
  { id: 'shot2_recognition', label: 'The Recognition', start: 3.0, end: 6.0, fovStart: 46, fovEnd: 40 },
  { id: 'shot3_markings', label: 'The Divine Markings', start: 6.0, end: 9.0, fovStart: 36, fovEnd: 34 },
  { id: 'shot4_temple_awakens', label: 'The Temple Awakens', start: 9.0, end: 12.0, fovStart: 62, fovEnd: 58 },
  { id: 'shot5_connection', label: 'The Connection', start: 12.0, end: 16.0, fovStart: 48, fovEnd: 43 },
  { id: 'shot6_weapon_chooses', label: 'The Weapon Chooses', start: 16.0, end: 19.0, fovStart: 44, fovEnd: 38 },
  { id: 'shot7_shockwave', label: 'The Shockwave', start: 19.0, end: 22.0, fovStart: 56, fovEnd: 52 },
  { id: 'shot8_last_guardian', label: 'The Last Guardian', start: 22.0, end: 26.0, fovStart: 46, fovEnd: 44 },
  { id: 'shot9_weapon_acquired', label: 'Weapon Acquired', start: 26.0, end: 30.0, fovStart: 48, fovEnd: 60 },
] as const;

export const ACQUISITION_SUBTITLES: readonly SubtitleCue[] = [
  {
    id: 'guardian_01',
    start: 6.2,
    end: 10.6,
    speaker: 'ANCIENT GUARDIAN',
    hindi: 'युगों की प्रतीक्षा आज समाप्त हुई।',
    english: 'The wait of ages has finally ended.',
    audioPath: '/audio/dialogue/guardian_01.mp3',
  },
  {
    id: 'guardian_02',
    start: 12.4,
    end: 16.4,
    speaker: 'ANCIENT GUARDIAN',
    hindi: 'जिस शक्ति को संसार भूल चुका था, उसने तुम्हें चुन लिया है।',
    english: 'The power forgotten by the world has chosen you.',
    audioPath: '/audio/dialogue/guardian_02.mp3',
  },
  {
    id: 'guardian_03',
    start: 22.2,
    end: 26.4,
    speaker: 'ANCIENT GUARDIAN',
    hindi: 'स्मरण रखना, वीर… अस्त्र की वास्तविक शक्ति उसके विनाश में नहीं, उसके संयम में है।',
    english: 'Remember, Veer... the true strength of a divine weapon lies in the restraint of its wielder.',
    audioPath: '/audio/dialogue/guardian_03.mp3',
  },
] as const;

/** Safe standing mark directly south of the sacred altar dais where Veer begins the acquisition */
export const ACQUISITION_STAND_POS = [0.72, 0.06, 1.32] as const;
/** Two slow reverent steps northward toward the altar edge */
export const ACQUISITION_STEP_POS = [0.72, 0.06, 0.96] as const;
/** Target facing yaw (Veer local +Z points directly toward pedestal at z = -1.75) */
export const ACQUISITION_FACE_YAW = Math.PI;
