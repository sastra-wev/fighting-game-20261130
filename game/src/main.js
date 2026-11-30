// Ember Ring's entry point: the screen flow (title, select, how-to, fight), the fixed
// step loop, pause, and the hand-off between the keyboard, the AI and the world. When
// the page is opened with ?shot=<scene>, it builds that scene from shots.js instead and
// freezes on its final frame — that is how the screenshots in the hand-in are taken.

import { FIGHTERS, FIELD, STEP } from './config.js';
import { AiController } from './ai.js';
import { SoundBank } from './audio.js';
import { Input, P1_KEYS, P2_KEYS } from './input.js';
import { createRandom } from './random.js';
import { StageFx, drawScene } from './render.js';
import { buildScene } from './shots.js';
import { createMatch, stepMatch, PHASE_OVER } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;

const input = new Input();
const soundBank = new SoundBank();
input.onFirstKey = () => soundBank.unlock();

const view = {
  screen: 'title',
  state: null,
  fx: new StageFx(createRandom(seed * 3 + 1)),
  time: 0,
  roster: FIGHTERS,
  mode: 'ai',
  p1: 0,
  p2: 2,
  p1Locked: false,
  p2Locked: false,
};

let ai = null;
let paused = false;

function startMatch() {
  const defA = FIGHTERS[view.p1];
  const defB = view.mode === 'ai' ? FIGHTERS[(view.p1 + 1 + Math.floor(Math.random() * 2)) % FIGHTERS.length] : FIGHTERS[view.p2];
  if (view.mode !== 'ai') view.p2 = FIGHTERS.indexOf(defB);
  view.state = createMatch(defA, defB);
  view.fx = new StageFx(createRandom(Date.now() % 100000));
  ai = view.mode === 'ai' ? new AiController(createRandom(Date.now() % 99991), 1) : null;
  view.screen = 'fight';
  paused = false;
  status.textContent = `${defA.name} versus ${defB.name}. Fight!`;
}

function handleMenuKeys() {
  const menu = input.menu();
  if (view.screen === 'title') {
    if (menu.confirm) {
      view.mode = 'ai';
      view.screen = 'select';
    } else if (input.edges.has('Digit1')) {
      view.mode = 'ai';
      view.screen = 'select';
    } else if (input.edges.has('Digit2')) {
      view.mode = '2p';
      view.screen = 'select';
    } else if (input.edges.has('KeyH')) {
      view.screen = 'howto';
    }
    return;
  }
  if (view.screen === 'howto') {
    if (menu.cancel || menu.confirm) view.screen = 'title';
    return;
  }
  if (view.screen === 'select') {
    if (menu.cancel) {
      view.screen = 'title';
      view.p1Locked = false;
      view.p2Locked = false;
      return;
    }
    if (!view.p1Locked) {
      if (input.edges.has('KeyA')) view.p1 = (view.p1 + FIGHTERS.length - 1) % FIGHTERS.length;
      if (input.edges.has('KeyD')) view.p1 = (view.p1 + 1) % FIGHTERS.length;
      if (input.edges.has('KeyF')) view.p1Locked = true;
    }
    if (view.mode !== 'ai' && !view.p2Locked) {
      if (input.edges.has('ArrowLeft')) view.p2 = (view.p2 + FIGHTERS.length - 1) % FIGHTERS.length;
      if (input.edges.has('ArrowRight')) view.p2 = (view.p2 + 1) % FIGHTERS.length;
      if (input.edges.has('Numpad1')) view.p2Locked = true;
    }
    const ready = view.mode === 'ai' ? view.p1Locked : view.p1Locked && view.p2Locked;
    if (ready && menu.confirm) startMatch();
    return;
  }
  if (view.screen === 'fight' && view.state) {
    if (menu.pause && view.state.phase !== PHASE_OVER) {
      paused = !paused;
      status.textContent = paused ? 'Paused.' : 'Fight!';
    }
    if (view.state.phase === PHASE_OVER) {
      if (menu.confirm) startMatch();
      else if (menu.cancel) {
        view.screen = 'title';
        view.state = null;
        view.p1Locked = false;
        view.p2Locked = false;
      }
    }
  }
}

function stepLive() {
  handleMenuKeys();
  if (view.screen === 'fight' && view.state && !paused) {
    const p1 = input.read(0, P1_KEYS);
    const p2 = view.mode === 'ai' ? ai.read(view.state, STEP) : input.read(1, P2_KEYS);
    stepMatch(view.state, [p1, p2]);
    for (const event of view.state.events) {
      view.fx.react(event);
      if (event.type === 'hit') soundBank.hit(event.power);
      else if (event.type === 'block') soundBank.block();
      else if (event.type === 'swing') soundBank.swing();
      else if (event.type === 'bolt') soundBank.bolt();
      else if (event.type === 'dash') soundBank.dash();
      else if (event.type === 'jump') soundBank.jump();
      else if (event.type === 'ko') soundBank.ko();
      else if (event.type === 'bell') soundBank.bell();
    }
    view.state.events.length = 0;
    view.fx.update(STEP);
  }
  input.endStep();
}

// The frozen-scene path: build the named scene once, then only ever draw it.
const scene = shotName ? buildScene(shotName, seed) : null;
if (scene) {
  view.screen = scene.screen;
  view.state = scene.state;
  view.fx = scene.fx;
  if (scene.select) Object.assign(view, scene.select);
  document.title = `Ember Ring — ${shotName}`;
}

// A small handle for the maker's own headless playtests and screenshot runs.
window.__ember = view;
window.__shotReady = false;

let last = performance.now();
let accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let elapsed = (now - last) / 1000;
  last = now;
  if (elapsed > 0.25) elapsed = 0.25;
  view.time += elapsed;
  if (!scene) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      input.beginStep(STEP);
      stepLive();
      accumulator -= STEP;
    }
  }
  // Letterbox the 1280x720 field into the window.
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b070d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
  drawScene(ctx, view);
  if (paused && view.screen === 'fight') {
    ctx.fillStyle = 'rgba(5,3,8,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#fff';
    ctx.font = '800 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
  }
  window.__shotReady = true;
}

function resize() {
  canvas.width = window.innerWidth * (window.devicePixelRatio || 1);
  canvas.height = window.innerHeight * (window.devicePixelRatio || 1);
}
window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
