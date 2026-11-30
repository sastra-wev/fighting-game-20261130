// The AI opponent: a small state machine over the same control snapshot a keyboard
// player produces. It walks into its preferred range, pokes, reacts to whiffs and
// jumps-in, blocks when a strike is coming, spends meter, and goes for the launcher
// juggle when the opponent is open. Reaction delay and mistake rate set the difficulty,
// so it plays like a sparring partner, not a wall.

import { BODY, MOVES } from './config.js';

const REACT_SECONDS = 0.16;
const DECIDE_SECONDS = 0.09;

export class AiController {
  constructor(random, index) {
    this.random = random;
    this.index = index;
    this.think = 0;
    this.time = 0;
    this.plan = { left: false, right: false, down: false };
    this.bufferedMoves = new Map();
    this.reactedAt = -1;
  }

  /** A press stays live for a quarter second, like a human's input buffer. */
  press(move) {
    this.bufferedMoves.set(move, this.time);
  }

  hasBuffered(move) {
    const at = this.bufferedMoves.get(move);
    return at !== undefined && this.time - at < 0.25;
  }

  /** One control snapshot for this step, in the shape input.js returns for a human. */
  read(state, step) {
    const me = state.fighters[this.index];
    const foe = state.fighters[1 - this.index];
    this.time += step;
    this.think -= step;
    const out = {
      left: this.plan.left,
      right: this.plan.right,
      up: false,
      down: this.plan.down,
      upPressed: this.plan.jump === true,
      buffered: (move) => this.hasBuffered(move),
      consume: (move) => this.bufferedMoves.delete(move),
      anyAttackPressed: this.bufferedMoves.size > 0,
    };
    this.plan.jump = false;
    if (state.phase !== 'fight' || me.state === 'ko') return out;

    const dist = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 'right' : 'left';
    const away = toward === 'right' ? 'left' : 'right';
    const myReach = BODY.width + MOVES.cross.range * me.def.reachScale;

    // React to the opponent's attack starting: usually block, sometimes eat it.
    if (foe.state === 'attack' && foe.attack && this.reactedAt !== foe.stateT) {
      this.reactedAt = foe.stateT;
      const inRange = dist < BODY.width + foe.attack.move.range * foe.def.reachScale + 46;
      if (inRange && this.random() < 0.78) {
        this.plan = { left: away === 'left', right: away === 'right', down: foe.attack.move.height === 'low' && this.random() < 0.7 };
        this.think = Math.max(this.think, REACT_SECONDS);
        return this.snapshot();
      }
    }

    if (this.think > 0) return this.snapshot();
    this.think = DECIDE_SECONDS + this.random() * 0.05;

    // Get up fighting: throw a jab as we rise if they crowd us.
    if (me.state === 'getup' && dist < myReach && this.random() < 0.5) this.press('jab');

    // Anti-air: a jumping opponent in range eats a launcher.
    if (foe.y < 560 && dist < myReach + 20 && this.random() < 0.65) {
      this.plan = { left: false, right: false, down: false };
      this.press('launcher');
      return this.snapshot();
    }

    // Punish a whiffed heavy: step in and cross.
    if (foe.state === 'attack' && foe.attack && foe.attack.fired && !foe.attack.hasHit && dist < myReach + 60) {
      this.plan = { left: toward === 'left', right: toward === 'right', down: false };
      if (dist < myReach) this.press('cross');
      return this.snapshot();
    }

    if (dist > myReach + 130) {
      // Approach, with the odd dash-in bolt or jump-in.
      this.plan = { left: toward === 'left', right: toward === 'right', down: false };
      if (me.meter >= 25 && this.random() < 0.16) this.press('bolt');
      else if (dist < 420 && this.random() < 0.1) this.plan.jump = true;
      return this.snapshot();
    }

    if (dist > myReach + 26) {
      this.plan = { left: toward === 'left', right: toward === 'right', down: false };
      return this.snapshot();
    }

    // In range: mix pokes, a low, the odd launcher, and meter spends.
    this.plan = { left: false, right: false, down: false };
    const roll = this.random();
    if (me.meter >= 50 && roll < 0.14) this.press('special');
    else if (roll < 0.4) this.press('jab');
    else if (roll < 0.62) this.press('cross');
    else if (roll < 0.76) {
      this.plan.down = true;
      this.press('sweep');
    } else if (roll < 0.88) this.press('launcher');
    else {
      // Back off and reset, or crouch-guard a beat.
      this.plan = { left: away === 'left', right: away === 'right', down: this.random() < 0.4 };
    }
    return this.snapshot();
  }

  snapshot() {
    return {
      left: this.plan.left,
      right: this.plan.right,
      up: false,
      down: this.plan.down,
      upPressed: this.plan.jump === true,
      buffered: (move) => this.hasBuffered(move),
      consume: (move) => this.bufferedMoves.delete(move),
      anyAttackPressed: this.bufferedMoves.size > 0,
    };
  }
}
