/**
 * Centralized gameplay input manager (keyboard, pointer-lock mouse, click-drag fallback, wheel).
 * Clears all active inputs on window blur / visibilitychange to prevent stuck keys.
 */
export interface InputFrameState {
  moveX: number; // -1 left, +1 right
  moveZ: number; // +1 forward, -1 backward
  sprint: boolean;
  slowWalk: boolean;
  crouchHeld: boolean;
  jumpBuffered: boolean;
  dodgeBuffered: boolean;
  crouchToggled: boolean;
  interactPressed: boolean;
  interactHeld: boolean;
  equipPressed: boolean;
  stowPressed: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
  zoomDelta: number;
  hasPointerDrag: boolean;
}

export class PlayerInput {
  private keys = new Set<string>();
  private jumpBufferTimer = 0;
  private dodgeBufferTimer = 0;
  private crouchTogglePending = false;
  private interactPending = false;
  private equipPending = false;
  private stowPending = false;
  private lookX = 0;
  private lookY = 0;
  private zoomDelta = 0;
  private isDragging = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private attached = false;
  private domElement: HTMLElement | null = null;
  private onPointerLockChangeCb?: (locked: boolean) => void;
  private onEscapeCb?: () => void;
  private onDebugToggleCb?: () => void;
  private onAnyLookCb?: () => void;
  private onShoulderSwitchCb?: () => void;
  private lookMovedSignificantly = false;

  public attach(
    domElement: HTMLElement,
    callbacks: {
      onPointerLockChange?: (locked: boolean) => void;
      onEscape?: () => void;
      onDebugToggle?: () => void;
      onAnyLook?: () => void;
      onShoulderSwitch?: () => void;
    } = {},
  ): void {
    if (this.attached) this.detach();
    this.domElement = domElement;
    this.onPointerLockChangeCb = callbacks.onPointerLockChange;
    this.onEscapeCb = callbacks.onEscape;
    this.onDebugToggleCb = callbacks.onDebugToggle;
    this.onAnyLookCb = callbacks.onAnyLook;
    this.onShoulderSwitchCb = callbacks.onShoulderSwitch;

    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('pointerlockerror', this.handlePointerLockError);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    this.attached = true;
  }

  public detach(): void {
    if (!this.attached) return;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('pointerlockerror', this.handlePointerLockError);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('wheel', this.handleWheel);
    this.clearAll();
    this.attached = false;
    this.domElement = null;
  }

  public clearAll(): void {
    this.keys.clear();
    this.jumpBufferTimer = 0;
    this.dodgeBufferTimer = 0;
    this.crouchTogglePending = false;
    this.interactPending = false;
    this.equipPending = false;
    this.stowPending = false;
    this.lookX = 0;
    this.lookY = 0;
    this.zoomDelta = 0;
    this.isDragging = false;
  }

  public consumeJumpBuffer(): void {
    this.jumpBufferTimer = 0;
  }

  public consumeDodgeBuffer(): void {
    this.dodgeBufferTimer = 0;
  }

  public isPointerLocked(): boolean {
    return (
      typeof document !== 'undefined' &&
      this.domElement !== null &&
      document.pointerLockElement === this.domElement
    );
  }

  public requestPointerLock(): void {
    if (!this.domElement || typeof this.domElement.requestPointerLock !== 'function') return;
    try {
      const result = this.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
      if (result && typeof result.catch === 'function') {
        result.catch(() => {
          // Safe fallback in sandboxed iframes where pointer lock may be disallowed
        });
      }
    } catch {
      // Safe fallback
    }
  }

  public exitPointerLock(): void {
    try {
      if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
        document.exitPointerLock();
      }
    } catch {
      // Ignore
    }
  }

  /** Advance input buffer timers and sample current frame input snapshot */
  public sample(dt: number): InputFrameState {
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    if (this.dodgeBufferTimer > 0) this.dodgeBufferTimer = Math.max(0, this.dodgeBufferTimer - dt);

    let moveX = 0;
    let moveZ = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ -= 1;

    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    const state: InputFrameState = {
      moveX,
      moveZ,
      sprint: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      slowWalk: this.keys.has('AltLeft') || this.keys.has('AltRight'),
      crouchHeld: false,
      jumpBuffered: this.jumpBufferTimer > 0,
      dodgeBuffered: this.dodgeBufferTimer > 0,
      crouchToggled: this.crouchTogglePending,
      interactPressed: this.interactPending,
      interactHeld: this.keys.has('KeyE'),
      equipPressed: this.equipPending,
      stowPressed: this.stowPending,
      lookDeltaX: this.lookX,
      lookDeltaY: this.lookY,
      zoomDelta: this.zoomDelta,
      hasPointerDrag: this.isDragging,
    };

    // Consume edge events and accumulated pointer deltas
    this.crouchTogglePending = false;
    this.interactPending = false;
    this.equipPending = false;
    this.stowPending = false;
    this.lookX = 0;
    this.lookY = 0;
    this.zoomDelta = 0;

    return state;
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'F3'
    ) {
      e.preventDefault();
    }

    if (code === 'F3' && !e.repeat) {
      this.onDebugToggleCb?.();
      return;
    }

    if (code === 'Escape' && !e.repeat) {
      this.onEscapeCb?.();
      return;
    }

    if (!e.repeat) {
      if (code === 'Space') {
        this.jumpBufferTimer = 0.12; // 120ms jump buffer
      } else if (code === 'ControlLeft' || code === 'ControlRight') {
        this.dodgeBufferTimer = 0.12;
      } else if (code === 'KeyC') {
        this.crouchTogglePending = true;
      } else if (code === 'KeyE') {
        this.interactPending = true;
      } else if (code === 'Digit1') {
        this.equipPending = true;
      } else if (code === 'KeyX') {
        this.stowPending = true;
      } else if (code === 'KeyV') {
        this.onShoulderSwitchCb?.();
      }
    }

    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.clearAll();
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.clearAll();
    }
  };

  private handlePointerLockChange = (): void => {
    const locked = this.isPointerLocked();
    this.onPointerLockChangeCb?.(locked);
  };

  private handlePointerLockError = (): void => {
    this.onPointerLockChangeCb?.(false);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    // Only initiate drag look if clicking inside the canvas itself (not HUD buttons)
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button, input, [data-ui-overlay="true"]')) return;
    if (e.button === 0 || e.button === 2) {
      this.isDragging = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  };

  private handleMouseUp = (): void => {
    this.isDragging = false;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    let dx = 0;
    let dy = 0;
    if (this.isPointerLocked()) {
      dx = e.movementX || 0;
      dy = e.movementY || 0;
    } else if (this.isDragging) {
      dx = e.clientX - this.lastDragX;
      dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    } else {
      return;
    }

    // Clamp extreme browser jump spikes on pointer lock acquisition
    dx = Math.max(-120, Math.min(120, dx));
    dy = Math.max(-120, Math.min(120, dy));

    this.lookX += dx;
    this.lookY += dy;

    if (!this.lookMovedSignificantly && Math.hypot(dx, dy) > 2) {
      this.lookMovedSignificantly = true;
      this.onAnyLookCb?.();
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    this.zoomDelta += Math.max(-120, Math.min(120, e.deltaY)) * 0.004;
  };
}
