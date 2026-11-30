// The screenshot scenes behind ?shot=clash|bolt|ko|select&seed=n. Each scene runs the
// real simulation forward with scripted inputs (and the real AI where a scene calls for
// it), so the frame is what an actual match looks like, and the same seed always lands
// on the same frame. main.js freezes on the scene's last step and draws it.

import { FIGHTERS } from './config.js';
import { AiController } from './ai.js';
import { createRandom } from './random.js';
import { StageFx } from './render.js';
import { createMatch, stepMatch, PHASE_FIGHT } from './world.js';

function scriptedInput(script, t) {
  const held = script[Math.floor(t)] ?? {};
  // A move beat is a single press, live only in the first slice of its second —
  // otherwise a held beat would re-fire the move the moment the fighter recovers.
  const press = t - Math.floor(t) < 0.12 ? held.move : undefined;
  return {
    left: !!held.left,
    right: !!held.right,
    up: false,
    down: !!held.down,
    upPressed: !!held.jump,
    buffered: (move) => press === move,
    consume: () => {},
    anyAttackPressed: !!press,
  };
}

const IDLE = { buffered: () => false, consume: () => {}, left: false, right: false, up: false, down: false, upPressed: false, anyAttackPressed: false };

function runScripted(seed, scriptA, scriptB, seconds, defA, defB) {
  const state = createMatch(defA ?? FIGHTERS[0], defB ?? FIGHTERS[1]);
  const fx = new StageFx(createRandom(seed * 7 + 3));
  const steps = Math.floor(seconds * 60);
  for (let i = 0; i < steps; i += 1) {
    const t = i / 60;
    stepMatch(state, [scriptedInput(scriptA, t), scriptedInput(scriptB, t)]);
    for (const event of state.events) fx.react(event);
    state.events.length = 0;
    fx.update(1 / 60);
  }
  return { state, fx };
}

/** Choreographed trade: walk in after the bell, a cross, a blocked jab, then a launcher. */
function clashScene(seed) {
  const scriptA = [];
  const scriptB = [];
  // Beats are whole seconds; the first two are the round intro, when inputs rest.
  scriptA[2] = { right: true };
  scriptB[2] = { left: true };
  scriptA[3] = { right: true };
  scriptB[3] = { left: true };
  scriptA[4] = { move: 'cross' }; // Bruna walks into it — a clean hit
  scriptB[4] = { left: true };
  scriptA[5] = { left: true }; // Kael holds away and blocks the answering jab
  scriptB[5] = { move: 'jab' };
  scriptA[6] = { right: true }; // blockstun shoved him back — he steps in again
  scriptB[6] = { left: true };
  scriptA[7] = { move: 'launcher' }; // and launches her for the frozen frame
  return runScripted(seed, scriptA, scriptB, 7.38, FIGHTERS[0], FIGHTERS[1]);
}

/** Vex rushes Bruna, who answers with an Ember Bolt caught mid-flight. */
function boltScene(seed) {
  const state = createMatch(FIGHTERS[2], FIGHTERS[1]);
  state.fighters[0].x = 380;
  state.fighters[1].x = 900;
  const fx = new StageFx(createRandom(seed * 11 + 5));
  const ai = new AiController(createRandom(seed * 13 + 7), 0);
  let boltAt = -1;
  for (let i = 0; i < 60 * 8; i += 1) {
    const t = i / 60;
    let p2 = IDLE;
    if (state.phase === PHASE_FIGHT) {
      state.fighters[1].meter = 60;
      if (boltAt < 0 && state.fighters[0].x > 520 && state.fighters[1].state === 'idle') {
        p2 = { ...IDLE, buffered: (move) => move === 'bolt', anyAttackPressed: true };
        boltAt = t;
      }
    }
    stepMatch(state, [ai.read(state, 1 / 60), p2]);
    for (const event of state.events) fx.react(event);
    state.events.length = 0;
    fx.update(1 / 60);
    if (boltAt > 0 && t > boltAt + 0.36) break; // freeze with the bolt mid-flight
  }
  return { state, fx };
}

/** A full AI-vs-AI beating, frozen the moment the KO lands. */
function koScene(seed) {
  const state = createMatch(FIGHTERS[0], FIGHTERS[2]);
  const fx = new StageFx(createRandom(seed * 17 + 9));
  const aiA = new AiController(createRandom(seed * 19 + 1), 0);
  const aiB = new AiController(createRandom(seed * 23 + 2), 1);
  state.fighters[1].health = 10; // one clean launcher ends it
  for (let i = 0; i < 60 * 30; i += 1) {
    stepMatch(state, [aiA.read(state, 1 / 60), aiB.read(state, 1 / 60)]);
    let ko = false;
    for (const event of state.events) {
      fx.react(event);
      if (event.type === 'ko') ko = true;
    }
    state.events.length = 0;
    fx.update(1 / 60);
    if (ko) break;
  }
  return { state, fx };
}

/** Build the frozen scene named by ?shot=, or null for a live game. */
export function buildScene(name, seed) {
  if (name === 'clash') return { ...clashScene(seed), screen: 'fight' };
  if (name === 'bolt') return { ...boltScene(seed), screen: 'fight' };
  if (name === 'ko') return { ...koScene(seed), screen: 'fight' };
  if (name === 'select') {
    return {
      state: null,
      fx: new StageFx(createRandom(seed)),
      screen: 'select',
      select: { mode: '2p', p1: 0, p2: 2, p1Locked: true, p2Locked: false },
    };
  }
  return null;
}
