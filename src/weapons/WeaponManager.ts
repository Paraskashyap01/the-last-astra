import { WeaponSocketName } from '../config/WeaponSocketOffsets';

/**
 * Authoritative runtime state for the single DIVYADHANU weapon instance.
 * Shared across MainMenuScene, WeaponAcquisition cinematic, BowEquipment, and DivineBow.
 */
export interface BowRuntimeState {
  /** Current authoritative socket ownership */
  socket: WeaponSocketName;
  /** True while flying along a curved trajectory during Shot 6 */
  inFlight: boolean;
  /** Normalized flight progress [0..1] in Shot 6 */
  flightProgress: number;
  /** True once Veer has permanently claimed the bow */
  acquired: boolean;
  /** Saved pre-traversal socket so Vault/Climb auto-stow restores cleanly */
  preTraversalSocket: WeaponSocketName | null;
  /** Active equip/stow transition animation state */
  transitionMode: 'none' | 'equipping' | 'stowing';
  /** Elapsed time inside equip/stow reach animation */
  transitionElapsed: number;
  /** True once the socket transfer event fired mid-animation */
  transitionSwapped: boolean;
  /** 0 = unarmed pose, 1 = armed bow-carry upper-body pose */
  armedPoseBlend: number;
  /** 0 = open right hand, 1 = relaxed rest */
  rightHandOpen: number;
  /** 0 = rest fingers, 1 = tight bow grip around handle */
  leftHandGrip: number;
}

class WeaponManager {
  public state: BowRuntimeState = {
    socket: 'PEDESTAL',
    inFlight: false,
    flightProgress: 0,
    acquired: false,
    preTraversalSocket: null,
    transitionMode: 'none',
    transitionElapsed: 0,
    transitionSwapped: false,
    armedPoseBlend: 0,
    rightHandOpen: 0,
    leftHandGrip: 0,
  };

  public resetToPedestal(): void {
    this.state.socket = 'PEDESTAL';
    this.state.inFlight = false;
    this.state.flightProgress = 0;
    this.state.acquired = false;
    this.state.preTraversalSocket = null;
    this.state.transitionMode = 'none';
    this.state.transitionElapsed = 0;
    this.state.transitionSwapped = false;
    this.state.armedPoseBlend = 0;
    this.state.rightHandOpen = 0;
    this.state.leftHandGrip = 0;
  }

  public setAcquiredSocket(socket: WeaponSocketName): void {
    this.state.acquired = true;
    this.state.inFlight = false;
    this.state.flightProgress = 1;
    this.state.socket = socket;
    this.state.preTraversalSocket = null;
    this.state.transitionMode = 'none';
    this.state.transitionElapsed = 0;
    this.state.transitionSwapped = false;
    this.state.armedPoseBlend = socket === 'LEFT_HAND' ? 1 : 0;
    this.state.leftHandGrip = socket === 'LEFT_HAND' ? 1 : 0;
  }

  public startEquip(): boolean {
    if (!this.state.acquired || this.state.transitionMode !== 'none') return false;
    if (this.state.socket === 'LEFT_HAND') return false;
    this.state.transitionMode = 'equipping';
    this.state.transitionElapsed = 0;
    this.state.transitionSwapped = false;
    return true;
  }

  public startStow(): boolean {
    if (!this.state.acquired || this.state.transitionMode !== 'none') return false;
    if (this.state.socket === 'BACK') return false;
    this.state.transitionMode = 'stowing';
    this.state.transitionElapsed = 0;
    this.state.transitionSwapped = false;
    return true;
  }

  public enterTwoHandTraversal(): void {
    if (!this.state.acquired || this.state.preTraversalSocket !== null) return;
    if (this.state.socket === 'LEFT_HAND') {
      this.state.preTraversalSocket = 'LEFT_HAND';
      this.state.socket = 'BACK';
      this.state.leftHandGrip = 0;
    }
  }

  public exitTwoHandTraversal(): void {
    if (!this.state.acquired || this.state.preTraversalSocket === null) return;
    this.state.socket = this.state.preTraversalSocket;
    this.state.preTraversalSocket = null;
    this.state.leftHandGrip = this.state.socket === 'LEFT_HAND' ? 1 : 0;
  }
}

export const weaponManager = new WeaponManager();
