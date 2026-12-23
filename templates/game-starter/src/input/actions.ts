// Input: devices in, one ActionFrame per tick out. Keyboard uses KeyboardEvent.code
// (the physical key, so WASD stays WASD on an AZERTY layout), held keys are cleared
// on blur so nothing sticks, and gamepads are polled because the Gamepad API has
// no button events. Tests and replays inject frames here, below the devices.

import { NO_INPUT, type ActionFrame } from '../sim/game.ts';

export type Action = 'left' | 'right' | 'forward' | 'back' | 'jump';

// Default bindings. A settings screen can rebind by editing this map.
export const bindings: Record<Action, string[]> = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  jump: ['Space'],
};

const GAME_KEYS = new Set(Object.values(bindings).flat());
const DEAD_ZONE = 0.15; // radial, on the left stick

// The test hooks are called from strings (`tw check --eval`), where TypeScript cannot help. A call
// they cannot carry out throws: a wrong name that is quietly ignored, or taken for another action,
// looks like a bug in the game. NaN and anything that is not a number or a numeric string is refused.
// harvestwright: openroom https://github.com/MiniMax-AI/OpenRoom tier - 2026-12-22
export function toNumber(value: unknown, what: string, allowInfinity = false): number {
  const n = typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : NaN;
  if (Number.isNaN(n) || (!allowInfinity && !Number.isFinite(n))) throw new Error(`${what} needs a number, got ${show(value)}`);
  return n;
}
export function toFlag(value: unknown, what: string): boolean {
  if (typeof value !== 'boolean' && value !== 0 && value !== 1) throw new Error(`${what} needs true or false, got ${show(value)}`);
  return !!value;
}
// A whole frame from a partial one: missing fields are neutral, unknown fields are refused.
export function toFrame(frame: Partial<ActionFrame>, what: string): ActionFrame {
  const fields = Object.keys(NO_INPUT);
  if (typeof frame !== 'object' || !frame || Array.isArray(frame)) throw new Error(`${what} needs an object with ${fields.join(', ')}, got ${show(frame)}`);
  const wrong = Object.keys(frame).find((k) => !fields.includes(k));
  if (wrong !== undefined) throw new Error(`${what}: no field "${wrong}"; use ${fields.join(', ')} (hold() takes action names)`);
  return {
    moveX: toNumber(frame.moveX ?? 0, `${what}: moveX`, true),
    moveY: toNumber(frame.moveY ?? 0, `${what}: moveY`, true),
    jump: toFlag(frame.jump ?? false, `${what}: jump`),
  };
}
const show = (v: unknown) => (typeof v === 'number' ? String(v) : JSON.stringify(v) ?? String(v));

export class Input {
  private readonly held = new Set<string>();
  private readonly holds = new Map<Action, number>(); // action -> ticks left
  private override: ActionFrame | null = null;

  // Listen on window for keys; returns a function that removes the listeners.
  attach(target: Window = window): () => void {
    const down = (e: KeyboardEvent) => {
      if (!GAME_KEYS.has(e.code)) return;
      e.preventDefault(); // arrows and space would scroll the page (or the page around an iframe)
      this.held.add(e.code);
    };
    const up = (e: KeyboardEvent) => { this.held.delete(e.code); };
    const blur = () => { this.held.clear(); };
    target.addEventListener('keydown', down);
    target.addEventListener('keyup', up);
    target.addEventListener('blur', blur);
    return () => {
      target.removeEventListener('keydown', down);
      target.removeEventListener('keyup', up);
      target.removeEventListener('blur', blur);
    };
  }

  // Test hooks: a fixed frame used instead of the devices until clear().
  set(frame: Partial<ActionFrame>): void {
    this.override = toFrame(frame, 'input.set');
  }

  // Test hooks: press an action for the next n ticks, on top of any other input.
  // 0 releases it; Infinity holds it until clear().
  hold(action: Action, ticks: number): void {
    if (typeof action !== 'string' || !Object.hasOwn(bindings, action)) {
      throw new Error(`input.hold: no action ${show(action)}; use ${Object.keys(bindings).join(', ')}`);
    }
    this.holds.set(action, Math.max(0, Math.floor(toNumber(ticks, `input.hold('${action}', ticks): ticks`, true))));
  }

  clear(): void {
    this.override = null;
    this.holds.clear();
    this.held.clear();
  }

  // Called once per tick, never per frame.
  sample(): ActionFrame {
    let moveX = 0, moveY = 0, jump = false;
    if (this.override) {
      ({ moveX, moveY, jump } = this.override);
    } else {
      const on = (a: Action) => bindings[a].some((code) => this.held.has(code));
      moveX = (on('right') ? 1 : 0) - (on('left') ? 1 : 0);
      moveY = (on('forward') ? 1 : 0) - (on('back') ? 1 : 0);
      jump = on('jump');
      const pad = firstGamepad();
      if (pad) {
        const x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0;
        const m = Math.hypot(x, y);
        if (m > DEAD_ZONE) {
          const k = Math.min(1, (m - DEAD_ZONE) / (1 - DEAD_ZONE)) / m; // rescale so the stick still reaches 1
          moveX += x * k;
          moveY -= y * k; // stick up is negative
        }
        jump ||= !!pad.buttons[0]?.pressed; // A / Cross in the standard mapping
      }
    }
    for (const [action, left] of this.holds) {
      if (left <= 0) { this.holds.delete(action); continue; }
      if (action === 'left') moveX -= 1;
      else if (action === 'right') moveX += 1;
      else if (action === 'forward') moveY += 1;
      else if (action === 'back') moveY -= 1;
      else if (action === 'jump') jump = true;
      else { const unmapped: never = action; throw new Error(`no input for action ${unmapped}`); } // a new action fails the typecheck here
      this.holds.set(action, left - 1);
    }
    return { moveX: Math.max(-1, Math.min(1, moveX)), moveY: Math.max(-1, Math.min(1, moveY)), jump };
  }

  // Start (button 9) on a standard gamepad; the caller turns it into pause.
  startPressed(): boolean {
    return !!firstGamepad()?.buttons[9]?.pressed;
  }
}

function firstGamepad(): Gamepad | null {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
  for (const p of navigator.getGamepads()) if (p && p.connected && p.mapping === 'standard') return p;
  return null;
}
