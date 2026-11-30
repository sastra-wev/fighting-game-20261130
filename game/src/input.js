// Keyboard input for two players on one keyboard, plus the menu keys. Held state is read
// every step; "pressed" edges are latched per step so a tap between frames is never lost,
// and each player's recent attack presses are kept as a short input buffer the world
// reads when a fighter becomes free — inputs come out when you mean them.

export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
  jab: 'KeyF', cross: 'KeyG', sweep: 'KeyH', launcher: 'KeyJ', bolt: 'KeyK', special: 'KeyL',
};

export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
  jab: 'Numpad1', cross: 'Numpad2', sweep: 'Numpad3', launcher: 'Numpad0', bolt: 'NumpadEnter', special: 'NumpadAdd',
};

const ATTACKS = ['jab', 'cross', 'sweep', 'launcher', 'bolt', 'special'];
const BUFFER_SECONDS = 0.18;

export class Input {
  constructor() {
    this.held = new Set();
    this.edges = new Set();
    this.buffers = [new Map(), new Map()];
    this.time = 0;
    this.onFirstKey = null;
    window.addEventListener('keydown', (event) => {
      if (event.code.startsWith('Arrow')) event.preventDefault();
      if (!event.repeat) {
        this.edges.add(event.code);
        if (this.onFirstKey) this.onFirstKey();
      }
      this.held.add(event.code);
    });
    window.addEventListener('keyup', (event) => this.held.delete(event.code));
    window.addEventListener('blur', () => {
      this.held.clear();
      this.edges.clear();
    });
  }

  /** Advance one fixed step: age the input buffers and clear the per-step key edges. */
  beginStep(step) {
    this.time += step;
    for (const buffer of this.buffers) {
      for (const [move, at] of buffer) {
        if (this.time - at > BUFFER_SECONDS) buffer.delete(move);
      }
    }
  }

  endStep() {
    this.edges.clear();
  }

  /** Snapshot one player's controls for this step, recording fresh attack presses. */
  read(playerIndex, keys) {
    const held = (name) => this.held.has(keys[name]);
    const pressed = (name) => this.edges.has(keys[name]);
    const buffer = this.buffers[playerIndex];
    for (const move of ATTACKS) {
      if (pressed(move)) buffer.set(move, this.time);
    }
    return {
      left: held('left'),
      right: held('right'),
      up: held('up'),
      down: held('down'),
      upPressed: pressed('up'),
      buffered: (move) => buffer.has(move),
      consume: (move) => buffer.delete(move),
      anyAttackPressed: ATTACKS.some((move) => pressed(move)),
    };
  }

  /** Menu keys: confirm, cancel, and direction taps for the select screens. */
  menu() {
    return {
      confirm: this.edges.has('Enter') || this.edges.has('Space'),
      cancel: this.edges.has('Escape'),
      pause: this.edges.has('KeyP'),
      up: this.edges.has('ArrowUp') || this.edges.has('KeyW'),
      down: this.edges.has('ArrowDown') || this.edges.has('KeyS'),
      left: this.edges.has('ArrowLeft') || this.edges.has('KeyA'),
      right: this.edges.has('ArrowRight') || this.edges.has('KeyD'),
    };
  }
}
