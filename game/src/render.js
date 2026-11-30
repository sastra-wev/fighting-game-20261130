// Everything drawn: the ember-ring stage, the three champions as posed canvas figures
// (silhouette and weapon differ per fighter), the HUD, banners and the menu screens.
// The simulation never touches the canvas; this file only reads state. StageFx owns the
// particles, screen shake and hit flash that game feel lives in.

import { BODY, FIELD, MATCH, STAGE } from './config.js';
import { PHASE_FIGHT, PHASE_OVER } from './world.js';

/** Particles, shake and flash, advanced by the main loop and fed by world events. */
export class StageFx {
  constructor(random) {
    this.random = random;
    this.particles = [];
    this.shake = 0;
    this.flash = 0;
  }

  burst(x, y, color, count, speed, life, size) {
    for (let i = 0; i < count; i += 1) {
      const angle = this.random() * Math.PI * 2;
      const v = speed * (0.3 + this.random() * 0.7);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 60,
        life: life * (0.5 + this.random() * 0.5),
        age: 0,
        size: size * (0.6 + this.random() * 0.8),
        color,
      });
    }
  }

  /** Turn one world event into sparks, shake and sound-sized feedback. */
  react(event) {
    if (event.type === 'hit') {
      this.burst(event.x, event.y, '#ffd94d', 16, 340, 0.4, 4);
      this.burst(event.x, event.y, '#ff7847', 8, 200, 0.3, 3);
      this.shake = Math.max(this.shake, 5 + event.power * 5);
    } else if (event.type === 'block') {
      this.burst(event.x, event.y, '#bfe3ff', 9, 240, 0.28, 3);
      this.shake = Math.max(this.shake, 3);
    } else if (event.type === 'ko') {
      this.burst(event.x, event.y, '#ffd94d', 42, 520, 0.8, 5);
      this.burst(event.x, event.y, '#ff5e47', 24, 380, 0.6, 4);
      this.shake = 16;
      this.flash = 0.55;
    } else if (event.type === 'land') {
      this.burst(event.x, FIELD.floorY, '#8a7a66', 6, 120, 0.3, 3);
    } else if (event.type === 'bolt') {
      this.burst(event.x, event.y, '#ffb347', 10, 160, 0.3, 3);
    }
  }

  update(step) {
    this.shake = Math.max(0, this.shake - step * 26);
    this.flash = Math.max(0, this.flash - step * 1.4);
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.age += step;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += 620 * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
    }
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawStage(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  sky.addColorStop(0, STAGE.skyTop);
  sky.addColorStop(0.55, STAGE.skyMid);
  sky.addColorStop(1, STAGE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // Distant forge chimneys and a low sun disc, silhouetted against the sky.
  ctx.fillStyle = 'rgba(23,10,20,0.85)';
  ctx.beginPath();
  ctx.arc(1010, 210, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = STAGE.ember;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.arc(1010, 210, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#1d0f1c';
  for (const [x, w, h] of [[60, 90, 300], [170, 54, 210], [1080, 70, 260], [1170, 110, 330]]) {
    ctx.fillRect(x, FIELD.floorY - h, w, h);
    ctx.fillRect(x + w * 0.3, FIELD.floorY - h - 26, w * 0.4, 26);
  }

  // The stone floor and the ring platform.
  ctx.fillStyle = STAGE.stone;
  ctx.fillRect(0, FIELD.floorY, FIELD.width, FIELD.height - FIELD.floorY);
  ctx.fillStyle = STAGE.stoneLight;
  for (let x = 0; x < FIELD.width; x += 128) ctx.fillRect(x, FIELD.floorY + 34, 84, 5);
  ctx.fillStyle = STAGE.ring;
  roundRect(ctx, 108, FIELD.floorY - 14, FIELD.width - 216, 22, 8);
  ctx.fill();

  // Ring posts and rope.
  ctx.fillStyle = '#0f0a12';
  ctx.fillRect(116, FIELD.floorY - 118, 12, 118);
  ctx.fillRect(FIELD.width - 128, FIELD.floorY - 118, 12, 118);
  ctx.strokeStyle = STAGE.rope;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(122, FIELD.floorY - 104);
  ctx.lineTo(FIELD.width - 122, FIELD.floorY - 104);
  ctx.stroke();

  // Drifting embers.
  ctx.fillStyle = STAGE.ember;
  for (let i = 0; i < 26; i += 1) {
    const x = (i * 197 + time * (12 + (i % 5) * 6)) % FIELD.width;
    const y = FIELD.floorY - ((i * 89 + time * 22) % 430) - 12;
    ctx.globalAlpha = 0.25 + (i % 4) * 0.14;
    ctx.fillRect(x, y, 3, 3);
  }
  ctx.globalAlpha = 1;
}

function weaponPose(fighter) {
  // Returns [handX, handY, tipX, tipY, gripAngle] for the main weapon in local space.
  const t = fighter.stateT;
  if (fighter.state === 'attack' && fighter.attack) {
    const move = fighter.attack.move;
    const total = move.startup + move.active + move.recovery;
    const p = Math.min(1, t / total);
    const strike = p < (move.startup + move.active) / total
      ? Math.min(1, t / Math.max(0.01, move.startup))
      : 1 - (t - move.startup - move.active) / Math.max(0.01, move.recovery);
    const reach = (30 + move.range * fighter.def.reachScale) * strike;
    const low = move.height === 'low';
    return [22, low ? -52 : -112, 22 + reach, low ? -30 : -118 - strike * 8];
  }
  if (fighter.state === 'blockstun') return [16, -104, 20, -150];
  if (fighter.state === 'win') return [20, -128, 24, -196];
  if (fighter.state === 'crouch') return [20, -66, 44, -58];
  return [22, -100, 46, -92];
}

function drawFighter(ctx, fighter, time) {
  const def = fighter.def;
  ctx.save();
  ctx.translate(fighter.x, fighter.y);
  // Shadow, shrinking as the fighter leaves the ground.
  const air = Math.max(0, FIELD.floorY - fighter.y);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 10 + air, 40 - Math.min(16, air * 0.05), 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(fighter.facing, 1);
  // The art is drawn larger than the simulation's body box so the fighters read
  // clearly at thumbnail size; the box itself never changes.
  ctx.scale(1.3, 1.3);
  if (fighter.state === 'hitstun' && air > 30) ctx.rotate(-0.5); // launched: tumbling

  const down = fighter.state === 'down' || fighter.state === 'ko';
  if (down) {
    ctx.translate(0, -16);
    ctx.rotate(-0.22);
    ctx.translate(0, 16);
  }
  const crouch = fighter.state === 'crouch' || fighter.state === 'getup';
  const hipY = down ? -26 : crouch ? -58 : -86;
  const shoulderY = hipY - 62;
  const walkSwing = fighter.state === 'walk' ? Math.sin(time * 11 + fighter.x * 0.02) * 13 : 0;
  const lean = fighter.state === 'hitstun' ? -12 : fighter.state === 'attack' ? 8 : 0;

  // Legs.
  const footSpread = down ? 30 : crouch ? 16 : 11;
  limb(ctx, 0, hipY, -footSpread + walkSwing, 0, 11, def.clothDark);
  limb(ctx, 0, hipY, footSpread - walkSwing, 0, 11, def.clothDark);
  // Torso.
  ctx.fillStyle = def.cloth;
  roundRect(ctx, -17 + lean, shoulderY, 34, hipY - shoulderY + 8, 9);
  ctx.fill();
  ctx.fillStyle = def.accent;
  ctx.fillRect(-17 + lean, hipY - 8, 34, 6);
  // Head.
  ctx.fillStyle = def.skin;
  ctx.beginPath();
  ctx.arc(3 + lean, shoulderY - 16, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = def.hair;
  ctx.beginPath();
  ctx.arc(2 + lean, shoulderY - 21, 13, Math.PI, Math.PI * 2);
  ctx.fill();
  if (fighter.state === 'ko') {
    ctx.strokeStyle = '#14100f';
    ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(3 + lean + s * 5 - 3, shoulderY - 19);
      ctx.lineTo(3 + lean + s * 5 + 3, shoulderY - 13);
      ctx.moveTo(3 + lean + s * 5 + 3, shoulderY - 19);
      ctx.lineTo(3 + lean + s * 5 - 3, shoulderY - 13);
      ctx.stroke();
    }
  }

  // Weapon arm and weapon, shaped by the champion.
  const [hx, hy, tx, ty] = weaponPose(fighter);
  const handX = hx + lean;
  const handY = hy - (crouch ? 26 : 0) - (down ? 40 : 0);
  limb(ctx, 8 + lean, shoulderY + 12, handX, handY, 9, def.skin);
  const tipX = tx + lean;
  const tipY = ty - (crouch ? 26 : 0) - (down ? 40 : 0);
  if (def.id === 'kael') {
    ctx.strokeStyle = '#dfe6ee';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = def.accent;
    ctx.fillRect(handX - 2, handY - 8, 4, 16);
  } else if (def.id === 'bruna') {
    limb(ctx, -6 + lean, shoulderY + 14, handX - 8, handY + 6, 9, def.skin);
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = '#8d97a5';
    roundRect(ctx, tipX - 8, tipY - 15, 30, 30, 5);
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.fillRect(tipX - 8, tipY - 3, 30, 5);
  } else {
    ctx.strokeStyle = '#cfd8dc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    limb(ctx, -4 + lean, shoulderY + 16, -14 + lean, -64 - (crouch ? 20 : 0), 9, def.skin);
    ctx.beginPath();
    ctx.moveTo(-14 + lean, -64 - (crouch ? 20 : 0));
    ctx.lineTo(-30 + lean, -58 - (crouch ? 20 : 0));
    ctx.stroke();
  }

  // Off arm, raised as a guard while blocking reads clearly.
  if (fighter.state === 'blockstun') {
    limb(ctx, -6 + lean, shoulderY + 12, 18 + lean, shoulderY + 26, 9, def.skin);
    ctx.strokeStyle = 'rgba(160,210,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(26 + lean, shoulderY + 34, 30, -1.1, 1.1);
    ctx.stroke();
  }
  ctx.restore();
}

function drawProjectile(ctx, bolt, time) {
  ctx.save();
  ctx.translate(bolt.x, bolt.y);
  const flicker = 1 + Math.sin(time * 40) * 0.15;
  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 30 * flicker);
  grad.addColorStop(0, '#fff3c4');
  grad.addColorStop(0.4, STAGE.ember);
  grad.addColorStop(1, 'rgba(255,94,47,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 30 * flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff8e1';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function bar(ctx, x, y, w, h, ratio, color, mirror) {
  ctx.fillStyle = 'rgba(8,6,10,0.72)';
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 7);
  ctx.fill();
  ctx.fillStyle = '#3d1420';
  ctx.fillRect(x, y, w, h);
  const fill = Math.max(0, Math.min(1, ratio)) * w;
  ctx.fillStyle = color;
  if (mirror) ctx.fillRect(x + w - fill, y, fill, h);
  else ctx.fillRect(x, y, fill, h);
}

function drawHud(ctx, state) {
  const [a, b] = state.fighters;
  if (!state.hud) state.hud = { ghost: [100, 100] };
  for (let i = 0; i < 2; i += 1) {
    const target = state.fighters[i].health;
    state.hud.ghost[i] = Math.max(target, state.hud.ghost[i] - 0.35);
  }
  const y = 26;
  const w = 470;
  bar(ctx, 42, y, w, 22, state.hud.ghost[0] / 100, '#e8e3d8', false);
  bar(ctx, 42, y, w, 22, a.health / 100, '#ffc63d', false);
  bar(ctx, FIELD.width - 42 - w, y, w, 22, state.hud.ghost[1] / 100, '#e8e3d8', true);
  bar(ctx, FIELD.width - 42 - w, y, w, 22, b.health / 100, '#ffc63d', true);
  ctx.fillStyle = '#fff';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(a.def.name, 42, y + 46);
  ctx.textAlign = 'right';
  ctx.fillText(b.def.name, FIELD.width - 42, y + 46);
  ctx.font = '400 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText(a.def.title, 42, y + 64);
  ctx.textAlign = 'right';
  ctx.fillText(b.def.title, FIELD.width - 42, y + 64);
  // Round pips.
  for (let i = 0; i < 2; i += 1) {
    for (let r = 0; r < MATCH.roundsToWin; r += 1) {
      const cx = i === 0 ? 58 + r * 24 : FIELD.width - 58 - r * 24;
      ctx.beginPath();
      ctx.arc(cx, y + 84, 7, 0, Math.PI * 2);
      ctx.fillStyle = state.fighters[i].roundsWon > r ? '#ffd94d' : 'rgba(255,255,255,0.22)';
      ctx.fill();
    }
  }
  // Timer.
  ctx.fillStyle = 'rgba(8,6,10,0.8)';
  roundRect(ctx, FIELD.width / 2 - 42, y - 6, 84, 52, 10);
  ctx.fill();
  ctx.fillStyle = state.timer <= 10 && state.phase === PHASE_FIGHT ? '#ff6b57' : '#fff';
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(state.timer))), FIELD.width / 2, y + 32);
  ctx.font = '400 12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(`ROUND ${state.round}`, FIELD.width / 2, y + 62);
  // Meter bars, bottom corners.
  for (let i = 0; i < 2; i += 1) {
    const fighter = state.fighters[i];
    const x = i === 0 ? 42 : FIELD.width - 42 - 300;
    bar(ctx, x, FIELD.height - 34, 300, 12, fighter.meter / 100, fighter.meter >= 50 ? '#ff7847' : '#ffb347', i === 1);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '400 11px system-ui, sans-serif';
    ctx.textAlign = i === 0 ? 'left' : 'right';
    ctx.fillText(fighter.meter >= 50 ? 'EMBER RUSH READY' : fighter.meter >= 25 ? 'EMBER BOLT READY' : 'EMBER', i === 0 ? x : x + 300, FIELD.height - 40);
  }
}

function drawBanner(ctx, state) {
  if (state.phase !== PHASE_OVER && state.time > state.banner.until) return;
  const { text, sub } = state.banner;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = text === 'FIGHT!' ? '#ffd94d' : '#ffffff';
  ctx.font = '800 84px system-ui, sans-serif';
  ctx.fillText(text, FIELD.width / 2, 300);
  if (sub) {
    ctx.font = '400 26px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(sub, FIELD.width / 2, 342);
  }
  if (state.phase === PHASE_OVER) {
    ctx.font = '400 22px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText('ENTER — rematch      ESC — menu', FIELD.width / 2, 396);
  }
  ctx.restore();
}

function panel(ctx, w, h) {
  ctx.fillStyle = 'rgba(10,7,14,0.82)';
  roundRect(ctx, (FIELD.width - w) / 2, (FIELD.height - h) / 2, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, (FIELD.width - w) / 2, (FIELD.height - h) / 2, w, h, 18);
  ctx.stroke();
}

function drawTitle(ctx, time) {
  panel(ctx, 760, 430);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '800 76px system-ui, sans-serif';
  ctx.fillText('EMBER RING', FIELD.width / 2, 268);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '400 22px system-ui, sans-serif';
  ctx.fillText('Two champions. One ring of fire. Best of three rounds.', FIELD.width / 2, 312);
  const blink = Math.sin(time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#fff';
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER', FIELD.width / 2, 420);
  }
  ctx.font = '400 18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText('1 — vs AI        2 — two players, one keyboard        H — how to play', FIELD.width / 2, 478);
}

function drawSelect(ctx, view) {
  panel(ctx, 1060, 520);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '800 38px system-ui, sans-serif';
  ctx.fillText(view.mode === 'ai' ? 'CHOOSE YOUR CHAMPION' : 'CHOOSE YOUR CHAMPIONS', FIELD.width / 2, 158);
  ctx.font = '400 17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(
    view.mode === 'ai' ? 'A / D to browse, F to lock in — the AI picks its own fighter' : 'P1: A / D + F to lock      P2: arrow keys + Numpad 1 to lock',
    FIELD.width / 2, 188,
  );
  view.roster.forEach((def, i) => {
    const cx = FIELD.width / 2 + (i - 1) * 300;
    const picked1 = view.p1 === i;
    const picked2 = view.mode !== 'ai' && view.p2 === i;
    ctx.fillStyle = picked1 || picked2 ? 'rgba(255,179,71,0.16)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, cx - 128, 218, 256, 300, 14);
    ctx.fill();
    ctx.strokeStyle = picked1 ? '#ffd94d' : picked2 ? '#7fd4ff' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = picked1 || picked2 ? 4 : 2;
    roundRect(ctx, cx - 128, 218, 256, 300, 14);
    ctx.stroke();
    const standIn = { def, x: cx, y: 428, facing: i === 2 ? -1 : 1, state: 'idle', stateT: 0, attack: null };
    drawFighter(ctx, standIn, view.time);
    ctx.fillStyle = '#fff';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText(def.name, cx, 470);
    ctx.font = '400 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(def.title, cx, 492);
    const stats = `SPD ${Math.round(def.speedScale * 10)} · POW ${Math.round(def.powerScale * 10)} · RCH ${Math.round(def.reachScale * 10)}`;
    ctx.fillText(stats, cx, 512);
    if (picked1) { ctx.fillStyle = '#ffd94d'; ctx.font = '700 16px system-ui, sans-serif'; ctx.fillText('P1', cx - 96, 246); }
    if (picked2) { ctx.fillStyle = '#7fd4ff'; ctx.font = '700 16px system-ui, sans-serif'; ctx.fillText('P2', cx + 96, 246); }
  });
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '400 16px system-ui, sans-serif';
  const both = view.mode === 'ai' ? view.p1Locked : view.p1Locked && view.p2Locked;
  ctx.fillText(both ? 'ENTER — step into the ring' : 'Lock in, then ENTER', FIELD.width / 2, 566);
}

function drawHowTo(ctx) {
  panel(ctx, 920, 540);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '800 36px system-ui, sans-serif';
  ctx.fillText('HOW TO PLAY', FIELD.width / 2, 148);
  ctx.textAlign = 'left';
  ctx.font = '400 19px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  const lines = [
    'Goal: empty the other health bar before the 60-second bell. Best of 3 rounds.',
    '',
    'PLAYER 1          A / D move · W jump · S crouch · hold away to block',
    '                  F jab · G cross · H sweep (low) · J launcher',
    '                  K ember bolt (25 meter) · L ember rush (50 meter)',
    'PLAYER 2          Arrow keys move / jump / crouch · hold away to block',
    '                  Numpad 1 jab · 2 cross · 3 sweep · 0 launcher',
    '                  Numpad Enter bolt · Numpad + rush',
    '',
    'Blocking: hold AWAY from your opponent. Low sweeps must be blocked crouching.',
    'Hits build ember meter. A launcher pops your rival into the air — juggle them!',
    'P pauses. In vs AI, you are Player 1.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 236, 196 + i * 27));
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '400 16px system-ui, sans-serif';
  ctx.fillText('ESC — back', FIELD.width / 2, 592);
}

/** Draw one frame. view: {screen, state, fx, time, roster, mode, p1, p2, p1Locked, p2Locked}. */
export function drawScene(ctx, view) {
  const { state, fx } = view;
  ctx.save();
  if (fx && fx.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake);
  }
  drawStage(ctx, view.time);
  if (state) {
    for (const bolt of state.projectiles) drawProjectile(ctx, bolt, view.time);
    const sorted = [...state.fighters].sort((a, b) => a.y - b.y);
    for (const fighter of sorted) drawFighter(ctx, fighter, view.time);
  }
  if (fx) {
    for (const p of fx.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
  if (view.screen === 'fight' && state) {
    drawHud(ctx, state);
    drawBanner(ctx, state);
  } else if (view.screen === 'title') {
    drawTitle(ctx, view.time);
  } else if (view.screen === 'select') {
    drawSelect(ctx, view);
  } else if (view.screen === 'howto') {
    drawHowTo(ctx);
  }
  if (fx && fx.flash > 0) {
    ctx.fillStyle = `rgba(255,240,220,${fx.flash.toFixed(3)})`;
    ctx.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
  }
  ctx.restore();
}
