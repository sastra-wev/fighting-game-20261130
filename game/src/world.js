// The fight itself: two fighters, frame-data attacks, blocking, projectiles, meter,
// rounds and KOs. Pure simulation on a fixed step — no DOM, no rendering — so the same
// code runs the live game, the AI and the screenshot scenes. Everything the renderer and
// the sound bank need to know about a step is pushed into state.events.

import { BODY, BLOCK, FIELD, MATCH, METER, MOVES, STEP } from './config.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_END = 'end';
export const PHASE_OVER = 'over';

const INTRO_SECONDS = 1.7;
const END_SECONDS = 2.4;
const DOWN_SECONDS = 0.55;
const GETUP_SECONDS = 0.32;

function makeFighter(def, x, facing) {
  return {
    def,
    x,
    y: FIELD.floorY,
    vx: 0,
    kx: 0,
    vy: 0,
    facing,
    health: 100,
    meter: 0,
    state: 'idle',
    stateT: 0,
    attack: null,
    roundsWon: 0,
    wins: 0,
  };
}

/** A fresh match: two fighter defs from config, first to MATCH.roundsToWin rounds. */
export function createMatch(defA, defB) {
  const state = {
    fighters: [makeFighter(defA, 430, 1), makeFighter(defB, 850, -1)],
    projectiles: [],
    events: [],
    phase: PHASE_INTRO,
    phaseT: 0,
    round: 1,
    timer: MATCH.roundSeconds,
    time: 0,
    hitstop: 0,
    slowmo: 0,
    banner: { text: 'ROUND 1', sub: '', until: 1.15 },
    roundWinner: -1,
    matchWinner: -1,
  };
  return state;
}

function resetRound(state) {
  const [a, b] = state.fighters;
  for (const [fighter, x, facing] of [[a, 430, 1], [b, 850, -1]]) {
    fighter.x = x;
    fighter.y = FIELD.floorY;
    fighter.vx = 0;
    fighter.kx = 0;
    fighter.vy = 0;
    fighter.facing = facing;
    fighter.health = 100;
    fighter.state = 'idle';
    fighter.stateT = 0;
    fighter.attack = null;
  }
  state.projectiles.length = 0;
  state.timer = MATCH.roundSeconds;
  state.phase = PHASE_INTRO;
  state.phaseT = 0;
  state.roundWinner = -1;
  state.banner = { text: `ROUND ${state.round}`, sub: '', until: state.time + 1.15 };
}

function emit(state, event) {
  state.events.push(event);
}

function startAttack(state, fighter, foe, moveKey) {
  const move = MOVES[moveKey];
  if (move.meterCost && fighter.meter < move.meterCost) return false;
  if (move.meterCost) fighter.meter -= move.meterCost;
  fighter.state = 'attack';
  fighter.stateT = 0;
  fighter.attack = { move, hasHit: false, fired: false };
  fighter.vx = 0;
  if (moveKey === 'special') emit(state, { type: 'dash', x: fighter.x, y: fighter.y });
  return true;
}

function isBlocking(fighter, input) {
  if (fighter.y < FIELD.floorY || fighter.state === 'attack') return false;
  if (fighter.state !== 'idle' && fighter.state !== 'walk' && fighter.state !== 'crouch') return false;
  const back = fighter.facing === 1 ? input.left : input.right;
  return back;
}

function bodyBox(fighter) {
  const crouching = fighter.state === 'crouch';
  const height = crouching ? 96 : BODY.height;
  return { left: fighter.x - BODY.width / 2, right: fighter.x + BODY.width / 2, top: fighter.y - height, bottom: fighter.y };
}

function attackBox(fighter, move) {
  const reach = move.range * fighter.def.reachScale;
  const front = fighter.x + fighter.facing * (BODY.width / 2);
  const band = move.height === 'low' ? { top: fighter.y - 54, bottom: fighter.y } : { top: fighter.y - 132, bottom: fighter.y - 52 };
  return {
    left: fighter.facing === 1 ? front : front - reach,
    right: fighter.facing === 1 ? front + reach : front,
    top: band.top,
    bottom: band.bottom,
  };
}

function overlaps(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function applyPush(fighter, amount) {
  fighter.kx += amount;
  const limit = FIELD.wallPad + BODY.width / 2;
  if (fighter.x <= limit + 1 && amount < 0) return 'corner';
  if (fighter.x >= FIELD.width - limit - 1 && amount > 0) return 'corner';
  return '';
}

/** Resolve one landed blow (melee or projectile) from attacker onto defender. */
function landHit(state, attacker, defender, move, input, contactX) {
  const blocked = isBlocking(defender, input) && !(move.height === 'low' && defender.state !== 'crouch');
  const power = attacker.def.powerScale;
  if (blocked) {
    const chip = Math.max(1, Math.round(move.damage * power * BLOCK.chipRatio));
    defender.health = Math.max(0, defender.health - chip);
    defender.state = 'blockstun';
    defender.stateT = 0;
    defender.stunLeft = move.blockStun;
    const corner = applyPush(defender, attacker.facing * move.push * 0.7);
    if (corner) applyPush(attacker, -attacker.facing * move.push * 0.45);
    defender.meter = Math.min(METER.max, defender.meter + METER.onBlock);
    emit(state, { type: 'block', x: contactX, y: defender.y - 96, power: 0.6 });
    if (defender.health <= 0) return finishKO(state, attacker, defender);
    return;
  }
  const damage = Math.round(move.damage * power);
  defender.health = Math.max(0, defender.health - damage);
  attacker.meter = Math.min(METER.max, attacker.meter + METER.onDeal);
  defender.meter = Math.min(METER.max, defender.meter + METER.onTake);
  const corner = applyPush(defender, attacker.facing * move.push);
  if (corner) applyPush(attacker, -attacker.facing * move.push * 0.5);
  emit(state, { type: 'hit', x: contactX, y: defender.y - 100, power: Math.min(1.6, 0.5 + damage / 9) });
  state.hitstop = Math.min(0.11, 0.035 + damage * 0.005);
  if (defender.health <= 0) return finishKO(state, attacker, defender);
  if (move.launch && defender.y >= FIELD.floorY) {
    defender.vy = -move.launch;
    defender.y -= 2;
    defender.state = 'hitstun';
    defender.stateT = 0;
    defender.stunLeft = 0.5;
  } else if (move.knockdown) {
    defender.state = 'down';
    defender.stateT = 0;
  } else {
    defender.state = 'hitstun';
    defender.stateT = 0;
    defender.stunLeft = move.stun;
  }
}

function finishKO(state, winner, loser) {
  loser.health = 0;
  loser.state = 'ko';
  loser.stateT = 0;
  state.projectiles.length = 0;
  state.roundWinner = state.fighters.indexOf(winner);
  state.slowmo = 0.9;
  state.phase = PHASE_END;
  state.phaseT = 0;
  state.banner = { text: 'K.O.!', sub: '', until: state.time + 1.5 };
  emit(state, { type: 'ko', x: loser.x, y: loser.y - 90, power: 1.6 });
}

function endRoundByTime(state) {
  const [a, b] = state.fighters;
  state.projectiles.length = 0;
  const winner = a.health === b.health ? -1 : a.health > b.health ? 0 : 1;
  state.roundWinner = winner;
  state.phase = PHASE_END;
  state.phaseT = 0;
  state.banner = { text: 'TIME UP', sub: winner < 0 ? 'DRAW' : `${state.fighters[winner].def.name} TAKES THE ROUND`, until: state.time + 1.5 };
  for (const fighter of state.fighters) {
    if (fighter.state !== 'ko' && fighter.state !== 'down') {
      fighter.state = 'idle';
      fighter.attack = null;
    }
  }
}

function stepFighter(state, index, input, dt) {
  const fighter = state.fighters[index];
  const foe = state.fighters[1 - index];
  fighter.stateT += dt;

  // Knockback always decays and applies, whatever the state.
  fighter.x += fighter.kx * dt;
  fighter.kx -= Math.sign(fighter.kx) * Math.min(Math.abs(fighter.kx), 1500 * dt);

  switch (fighter.state) {
    case 'ko':
      return;
    case 'down': {
      fighter.x += fighter.vx * dt;
      fighter.vx *= 0.86;
      if (fighter.stateT >= DOWN_SECONDS && state.phase === PHASE_FIGHT) {
        fighter.state = 'getup';
        fighter.stateT = 0;
      }
      return;
    }
    case 'getup': {
      if (fighter.stateT >= GETUP_SECONDS) {
        fighter.state = 'idle';
        fighter.stateT = 0;
      }
      return;
    }
    case 'hitstun':
    case 'blockstun': {
      fighter.x += fighter.vx * dt;
      if (fighter.y < FIELD.floorY) {
        fighter.vy += BODY.gravity * dt;
        fighter.y += fighter.vy * dt;
        if (fighter.y >= FIELD.floorY) {
          fighter.y = FIELD.floorY;
          fighter.vy = 0;
          fighter.state = 'down';
          fighter.stateT = 0;
          emit(state, { type: 'land', x: fighter.x, y: fighter.y, power: 0.7 });
        }
      } else if (fighter.stateT >= (fighter.stunLeft ?? 0.2)) {
        fighter.state = 'idle';
        fighter.stateT = 0;
      }
      return;
    }
    case 'attack': {
      const attack = fighter.attack;
      const move = attack.move;
      const t = fighter.stateT;
      const total = move.startup + move.active + move.recovery;
      if (t < move.startup + move.active) {
        fighter.x += fighter.facing * move.lunge * fighter.def.speedScale * dt;
      }
      if (!attack.fired && t >= move.startup) {
        attack.fired = true;
        if (move.projectileSpeed) {
          state.projectiles.push({
            x: fighter.x + fighter.facing * (BODY.width / 2 + 14),
            y: fighter.y - 104,
            vx: fighter.facing * move.projectileSpeed,
            owner: index,
            move,
          });
          attack.hasHit = true;
          emit(state, { type: 'bolt', x: fighter.x, y: fighter.y - 104, power: 1 });
        } else {
          emit(state, { type: 'swing', x: fighter.x + fighter.facing * 60, y: fighter.y - 96, power: 0.8 });
        }
      }
      if (attack.fired && !attack.hasHit && t < move.startup + move.active) {
        if (overlaps(attackBox(fighter, move), bodyBox(foe))) {
          attack.hasHit = true;
          const contactX = fighter.x + fighter.facing * (BODY.width / 2 + move.range * fighter.def.reachScale * 0.6);
          landHit(state, fighter, foe, move, state.currentInputs[1 - index], contactX);
        }
      }
      if (t >= total) {
        fighter.state = 'idle';
        fighter.stateT = 0;
        fighter.attack = null;
      }
      return;
    }
    default:
      break;
  }

  // Neutral states: idle, walk, crouch, and airborne drift.
  if (fighter.y < FIELD.floorY) {
    fighter.vy += BODY.gravity * dt;
    fighter.y += fighter.vy * dt;
    const drift = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    fighter.x += drift * BODY.walkSpeed * 0.92 * fighter.def.speedScale * dt;
    if (fighter.y >= FIELD.floorY) {
      fighter.y = FIELD.floorY;
      fighter.vy = 0;
      fighter.state = 'idle';
      fighter.stateT = 0;
      emit(state, { type: 'land', x: fighter.x, y: fighter.y, power: 0.4 });
    }
    return;
  }

  if (state.phase !== PHASE_FIGHT) return;

  // Face the opponent whenever both fighters are free on the ground.
  if (foe.state !== 'ko') fighter.facing = foe.x >= fighter.x ? 1 : -1;

  const speed = BODY.walkSpeed * fighter.def.speedScale;
  const backSpeed = BODY.walkBackSpeed * fighter.def.speedScale;
  let moveX = 0;
  if (input.left) moveX = fighter.facing === -1 ? -speed : -backSpeed;
  if (input.right) moveX = fighter.facing === 1 ? speed : backSpeed;
  fighter.state = input.down ? 'crouch' : moveX !== 0 ? 'walk' : 'idle';
  fighter.x += moveX * dt;

  if (input.upPressed) {
    fighter.vy = -BODY.jumpSpeed;
    fighter.y -= 2;
    fighter.state = 'jump';
    emit(state, { type: 'jump', x: fighter.x, y: fighter.y, power: 0.5 });
    return;
  }

  // A pressed move fires if it can; a meter move the fighter cannot afford is dropped
  // and the cheaper pressed moves still get their chance this step.
  for (const moveKey of ['special', 'bolt', 'launcher', 'sweep', 'cross', 'jab']) {
    if (!input.buffered(moveKey)) continue;
    input.consume(moveKey);
    if (startAttack(state, fighter, foe, moveKey)) break;
  }
}

function stepProjectiles(state, dt) {
  const inputs = state.currentInputs;
  for (let i = state.projectiles.length - 1; i >= 0; i -= 1) {
    const bolt = state.projectiles[i];
    bolt.x += bolt.vx * dt;
    const foeIndex = 1 - bolt.owner;
    const foe = state.fighters[foeIndex];
    const box = { left: bolt.x - 14, right: bolt.x + 14, top: bolt.y - 14, bottom: bolt.y + 14 };
    if (foe.state !== 'ko' && overlaps(box, bodyBox(foe))) {
      landHit(state, state.fighters[bolt.owner], foe, bolt.move, inputs[foeIndex], bolt.x);
      state.projectiles.splice(i, 1);
      continue;
    }
    for (let j = state.projectiles.length - 1; j >= 0; j -= 1) {
      if (j !== i && state.projectiles[j].owner !== bolt.owner && Math.abs(state.projectiles[j].x - bolt.x) < 26) {
        emit(state, { type: 'hit', x: bolt.x, y: bolt.y, power: 1 });
        state.projectiles.splice(Math.max(i, j), 1);
        state.projectiles.splice(Math.min(i, j), 1);
        return;
      }
    }
    if (bolt.x < -40 || bolt.x > FIELD.width + 40) state.projectiles.splice(i, 1);
  }
}

function separateFighters(state) {
  const [a, b] = state.fighters;
  if (a.y >= FIELD.floorY && b.y >= FIELD.floorY && a.state !== 'ko' && b.state !== 'ko') {
    const overlap = BODY.width - Math.abs(a.x - b.x);
    if (overlap > 0) {
      const push = overlap / 2;
      const dir = a.x <= b.x ? 1 : -1;
      a.x -= dir * push;
      b.x += dir * push;
    }
  }
  const min = FIELD.wallPad + BODY.width / 2;
  const max = FIELD.width - min;
  for (const fighter of state.fighters) {
    fighter.x = Math.min(max, Math.max(min, fighter.x));
  }
}

/**
 * Advance the match one fixed step. inputs are the two players' control snapshots
 * (from input.js, or AI controllers with the same shape). Events land in state.events.
 */
export function stepMatch(state, inputs) {
  state.time += STEP;
  state.currentInputs = inputs;
  if (state.hitstop > 0) {
    state.hitstop -= STEP;
    return;
  }
  const dt = state.slowmo > 0 ? STEP * 0.35 : STEP;
  if (state.slowmo > 0) state.slowmo -= STEP;

  state.phaseT += STEP;
  if (state.phase === PHASE_INTRO && state.phaseT >= INTRO_SECONDS) {
    state.phase = PHASE_FIGHT;
    state.phaseT = 0;
    state.banner = { text: 'FIGHT!', sub: '', until: state.time + 0.6 };
    emit(state, { type: 'bell', x: 0, y: 0, power: 1 });
  } else if (state.phase === PHASE_FIGHT) {
    state.timer -= STEP;
    if (state.timer <= 0) {
      state.timer = 0;
      endRoundByTime(state);
    }
  } else if (state.phase === PHASE_END && state.phaseT >= END_SECONDS) {
    if (state.roundWinner >= 0) state.fighters[state.roundWinner].roundsWon += 1;
    const [a, b] = state.fighters;
    // Drawn rounds can push a match past its last scheduled round; settle it on rounds.
    const settled = a.roundsWon >= MATCH.roundsToWin || b.roundsWon >= MATCH.roundsToWin
      || (state.round >= MATCH.maxRounds && a.roundsWon !== b.roundsWon);
    if (settled) {
      state.matchWinner = a.roundsWon > b.roundsWon ? 0 : 1;
      state.fighters[state.matchWinner].wins += 1;
      const winner = state.fighters[state.matchWinner];
      if (winner.state !== 'ko') winner.state = 'win';
      state.phase = PHASE_OVER;
      state.banner = { text: `${winner.def.name} WINS`, sub: winner.def.title, until: state.time + 999 };
    } else {
      state.round += 1;
      resetRound(state);
    }
    return;
  }

  if (state.phase === PHASE_INTRO || state.phase === PHASE_OVER) {
    // Fighters stand their ground; only knockback and gravity settle.
    for (const fighter of state.fighters) {
      fighter.x += fighter.kx * dt;
      fighter.kx -= Math.sign(fighter.kx) * Math.min(Math.abs(fighter.kx), 1500 * dt);
    }
    return;
  }

  stepFighter(state, 0, inputs[0], dt);
  stepFighter(state, 1, inputs[1], dt);
  stepProjectiles(state, dt);
  separateFighters(state);
}
