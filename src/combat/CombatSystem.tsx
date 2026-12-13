import { useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { keys, isTyping } from '../controls/keyboard';
import { player, resetPlayer } from '../characters/playerState';
import { cam } from '../camera/cameraState';
import { physics } from '../physics/current';
import { ISLANDS } from '../environments/layout';
import { bird } from '../mount/birdRuntime';
import { groundHeight, pushOut } from '../physics/world';
import { selectLevel, useGame } from '../store/gameStore';
import { stepMonster, damageMonster } from './ai';
import { ATTACKS, BLOCK_ARC, DODGE, STAMINA_REGEN, STAMINA_MAX, angleTo, calcDamage, inArc, playerStats, resolveHitOnPlayer, rollLoot } from './combat';
import { addDrop, addFloat, addProjectile, bolts, cancelDuel, clock, commands, drops, duel, fighter, monsters, projectiles, resetFighter, skillReady } from './runtime';
import { ARENA, ARENA_LEAVE } from '../arena/arena';
import { playSfx } from '../audio/sfx';
import skillsJson from '../data/skills.json';
import { canCast, type SkillDef } from './skills';
import { speak } from '../speech/tts';
import type { Monster } from './ai';
import { GEAR, KEY_ITEMS } from '../store/gameStore';
import { gearBonus } from '../economy/smith';

const RESPAWN_DELAY = 4;
export const SKILLS = skillsJson as SkillDef[];
const PROJ_SPEED = 14;
const PICK_R = 1.3;
let blockKey = false;
let blockMouse = false;

/** Có đang được phép đánh nhau không (không mở menu, hội thoại, mini-game…) */
function combatAllowed() {
  const g = useGame.getState();
  return g.started && !g.paused && !g.dialogueNpc && !g.minigame && !g.cinematic && bird.mode !== 'riding';
}

/** Phím: F đánh thường, G đánh mạnh, Q né, giữ V đỡ. Chuột (khi đã khoá chuột): trái đánh, phải đỡ. */
export function useCombatInput() {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.repeat || !combatAllowed()) return;
      if (e.code === 'KeyF') commands.push('light');
      else if (e.code === 'KeyG') commands.push('heavy');
      else if (e.code === 'KeyQ') commands.push('dodge');
      else if (e.code === 'KeyV') blockKey = true;
      else if (e.code === 'KeyX') useGame.getState().drinkPotion();
      else if (/^Digit[1-6]$/.test(e.code)) {
        const sk = SKILLS.find((x) => x.key === Number(e.code.slice(5)));
        if (sk) commands.push(`skill:${sk.id}`);
      }
    };
    const up = (e: KeyboardEvent) => { if (e.code === 'KeyV') blockKey = false; };
    const mdown = (e: MouseEvent) => {
      if (!document.pointerLockElement || !combatAllowed()) return;
      if (e.button === 0) commands.push('light');
      if (e.button === 2) blockMouse = true;
    };
    const mup = (e: MouseEvent) => { if (e.button === 2) blockMouse = false; };
    const ctx = (e: MouseEvent) => { if (document.pointerLockElement) e.preventDefault(); };
    const blur = () => { blockKey = false; blockMouse = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('mousedown', mdown);
    window.addEventListener('mouseup', mup);
    window.addEventListener('contextmenu', ctx);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('mousedown', mdown);
      window.removeEventListener('mouseup', mup);
      window.removeEventListener('contextmenu', ctx);
      window.removeEventListener('blur', blur);
    };
  }, []);
}

function monsterMove(x: number, z: number, nx: number, nz: number) {
  const w = physics.world;
  // Quái ở lại đảo của mình (không lên cầu sang đảo khác)
  const isl = ISLANDS.find((i) => Math.hypot(x - i.x, z - i.z) < i.r);
  if (isl && Math.hypot(nx - isl.x, nz - isl.z) > isl.r - 0.6) return null;
  const y = groundHeight(nx, nz, w);
  if (y === null) return null;
  // Quái không lên cầu hay sang đảo khác: chỉ đi trên đảo đang đứng
  const y0 = groundHeight(x, z, w);
  if (y0 !== null && Math.abs(y - y0) > 0.4) return null;
  return pushOut(nx, nz, 0.5, y, w);
}

/** Gây sát thương lên quái, hiện số, rơi đồ khi chết. */
function hitMonster(m: Monster, dmg: number, color: string, big: boolean) {
  const g = useGame.getState();
  const now = clock.now;
  const died = damageMonster(m, dmg, now);
  playSfx(died ? 'win' : 'hit');
  const y = (groundHeight(m.x, m.z, physics.world) ?? 0) + 1.2 * m.def.size + 0.6;
  addFloat({ x: m.x, y, z: m.z, text: `${dmg}`, color, big });
  if (died && m.def.training) {
    addFloat({ x: m.x, y: y + 0.4, z: m.z, text: `好！${m.def.zh}倒了！`, color: '#ffe066', big: true });
    g.meetWord(m.def.zh);
    g.recordKill(m.def.id);
  } else if (died) {
    const loot = rollLoot(m.def);
    const label = [m.def.zh, ...Object.keys(loot.items).map((k) => KEY_ITEMS[k]?.hanzi ?? k)].join(' · ');
    addDrop({ x: m.x, y: y - 1.1 * m.def.size - 0.4, z: m.z, loot, label: `${m.def.zh}|${label}` });
    addFloat({ x: m.x, y: y + 0.4, z: m.z, text: `打败了${m.def.zh}！`, color: '#ffe066', big: true });
    g.recordKill(m.def.id);
    if (m.def.arena) { duel.uid = null; g.arenaWin(m.def.id); }
  }
  return died;
}

/** Dùng kỹ năng; trả false nếu chưa dùng được. */
function castSkill(id: string, stats: { attack: number; maxHp: number }) {
  const s = SKILLS.find((x) => x.id === id);
  const g = useGame.getState();
  if (!s) return false;
  const now = clock.now;
  const py = player.pos.y + 2.2;
  const why = canCast(s, g.skills, skillReady, now, fighter.stamina);
  if (why !== 'ok') {
    const msg = why === 'unlearned' ? `Chưa học ${s.zh}` : why === 'cooldown' ? `${s.zh} ${Math.ceil(skillReady[s.id] - now)}s` : 'Hết sức!';
    addFloat({ x: player.pos.x, y: py, z: player.pos.z, text: msg, color: '#9fd3ff' });
    return false;
  }
  skillReady[s.id] = now + s.cooldown;
  playSfx('skill');
  fighter.stamina -= s.stamina;
  addFloat({ x: player.pos.x, y: py + 0.3, z: player.pos.z, text: s.zh, color: '#ffd9a0', big: true });
  void speak(s.zh, 1);
  const hx = Math.sin(player.heading); const hz = Math.cos(player.heading);
  switch (s.effect) {
    case 'projectile': {
      // Ngắm con quái gần nhất trước mặt nếu có
      let tx = hx; let tz = hz;
      let best = s.range;
      for (const m of monsters) {
        if (m.state === 'dead') continue;
        const d = Math.hypot(m.x - player.pos.x, m.z - player.pos.z);
        if (d < best && angleTo(player.pos.x, player.pos.z, player.heading, m.x, m.z) < 45) { best = d; tx = (m.x - player.pos.x) / d; tz = (m.z - player.pos.z) / d; }
      }
      player.heading = Math.atan2(tx, tz);
      addProjectile({ x: player.pos.x + tx * 0.6, y: player.pos.y + 1.1, z: player.pos.z + tz * 0.6, dx: tx, dz: tz, left: s.range, power: s.power });
      break;
    }
    case 'heal': {
      const n = Math.round(stats.maxHp * s.power);
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + n);
      fighter.healAt = now;
      addFloat({ x: player.pos.x, y: py, z: player.pos.z, text: `+${n}`, color: '#7dff8a' });
      break;
    }
    case 'haste': fighter.hasteUntil = now + s.range; break;
    case 'shield': fighter.shieldUntil = now + s.range; break;
    case 'freeze':
      for (const m of monsters) {
        if (m.state === 'dead' || Math.hypot(m.x - player.pos.x, m.z - player.pos.z) > s.range) continue;
        m.frozenUntil = now + s.power;
        m.provoked = now;
        addFloat({ x: m.x, y: py, z: m.z, text: '冻', color: '#9fe8ff' });
      }
      break;
    case 'lightning': {
      let target: Monster | null = null;
      let best = s.range;
      for (const m of monsters) {
        if (m.state === 'dead') continue;
        const d = Math.hypot(m.x - player.pos.x, m.z - player.pos.z);
        if (d < best) { best = d; target = m; }
      }
      if (!target) { addFloat({ x: player.pos.x, y: py, z: player.pos.z, text: 'Không có mục tiêu', color: '#9fd3ff' }); break; }
      bolts.push({ x: target.x, y: groundHeight(target.x, target.z, physics.world) ?? 0, z: target.z, born: now });
      hitMonster(target, calcDamage(stats.attack, target.def.defense, s.power, Math.random()), '#c9b8ff', true);
      break;
    }
  }
  return true;
}

/** Vòng lặp chiến đấu: lệnh người chơi, AI quái, sát thương, chết/hồi sinh, nhặt đồ. */
export function CombatSystem() {
  useCombatInput();
  useFrame((_, rawDt) => {
    if (!combatAllowed()) { commands.length = 0; return; }
    const dt = Math.min(rawDt, 0.05);
    clock.now += dt;
    const now = clock.now;
    const g = useGame.getState();
    const base = playerStats(selectLevel(g));
    const bonus = gearBonus(g.gear, GEAR);
    const stats = { ...base, attack: base.attack + bonus.atk, defense: base.defense + bonus.def };
    if (fighter.maxHp !== stats.maxHp) {
      fighter.hp = Math.round(fighter.hp * stats.maxHp / fighter.maxHp);
      fighter.maxHp = stats.maxHp;
    }

    // Chết rồi: chờ hồi sinh ở làng
    if (fighter.dead) {
      commands.length = 0;
      if (now >= fighter.respawnAt) {
        resetPlayer();
        resetFighter(stats.maxHp);
        g.showToast('Bạn tỉnh lại ở làng. 小心老虎！(Cẩn thận con hổ!)');
      }
    }

    const dodging = now < fighter.dodgeUntil;
    fighter.blocking = !fighter.dead && !dodging && !fighter.swing && (blockKey || blockMouse);
    fighter.attackCd = Math.max(0, fighter.attackCd - dt);
    fighter.dodgeCd = Math.max(0, fighter.dodgeCd - dt);
    if (!fighter.blocking && !fighter.swing) fighter.stamina = Math.min(STAMINA_MAX, fighter.stamina + STAMINA_REGEN * dt);
    // Hồi máu chậm khi không bị đánh 6 giây
    if (!fighter.dead && now - fighter.hurtAt > 6) fighter.hp = Math.min(fighter.maxHp, fighter.hp + 2 * dt);

    // Lệnh người chơi
    while (commands.length && !fighter.dead) {
      const c = commands.shift()!;
      if (c.startsWith('skill:')) { castSkill(c.slice(6), stats); continue; }
      if (c === 'dodge') {
        if (fighter.dodgeCd > 0 || fighter.stamina < DODGE.stamina || dodging) continue;
        let ix = 0; let iz = 0;
        if (keys.forward) iz += 1;
        if (keys.back) iz -= 1;
        if (keys.left) ix -= 1;
        if (keys.right) ix += 1;
        const fx = -Math.sin(cam.yaw); const fz = -Math.cos(cam.yaw);
        let dx = fx * iz - fz * ix; let dz = fz * iz + fx * ix;
        const l = Math.hypot(dx, dz);
        if (l < 0.01) { dx = -Math.sin(player.heading); dz = -Math.cos(player.heading); } else { dx /= l; dz /= l; }
        fighter.dodgeDir = { x: dx, z: dz };
        fighter.dodgeUntil = now + DODGE.time;
        fighter.dodgeCd = DODGE.cooldown;
        fighter.stamina -= DODGE.stamina;
        fighter.swing = null;
        continue;
      }
      const a = ATTACKS[c as 'light' | 'heavy'];
      if (fighter.attackCd > 0 || fighter.swing || dodging) continue;
      if (fighter.stamina < a.stamina) { addFloat({ x: player.pos.x, y: player.pos.y + 2.1, z: player.pos.z, text: 'Hết sức!', color: '#9fd3ff' }); continue; }
      fighter.stamina -= a.stamina;
      fighter.attackCd = a.cooldown;
      fighter.swing = { kind: c as 'light' | 'heavy', at: now + a.windup, started: now };
      // Tự quay về con quái gần nhất trước mặt
      let best: (typeof monsters)[number] | null = null;
      let bestD = 3.8;
      for (const m of monsters) {
        if (m.state === 'dead') continue;
        const d = Math.hypot(m.x - player.pos.x, m.z - player.pos.z);
        if (d < bestD && angleTo(player.pos.x, player.pos.z, player.heading, m.x, m.z) < 100) { best = m; bestD = d; }
      }
      if (best) player.heading = Math.atan2(best.x - player.pos.x, best.z - player.pos.z);
    }

    // Đòn vung trúng
    if (fighter.swing && now >= fighter.swing.at) {
      const a = ATTACKS[fighter.swing.kind];
      const heavy = fighter.swing.kind === 'heavy';
      fighter.swing = null;
      for (const m of monsters) {
        if (m.state === 'dead') continue;
        if (!inArc(player.pos.x, player.pos.z, player.heading, m.x, m.z, a.range, a.arc, m.def.size * 0.6)) continue;
        const dmg = calcDamage(stats.attack, m.def.defense, a.mult, Math.random());
        const died = hitMonster(m, dmg, heavy ? '#ffb02e' : '#ffffff', heavy);
        // Đẩy lùi nhẹ
        const kb = heavy ? 0.6 : 0.25;
        const dx = m.x - player.pos.x; const dz = m.z - player.pos.z; const l = Math.hypot(dx, dz) || 1;
        const p = died ? null : monsterMove(m.x, m.z, m.x + dx / l * kb, m.z + dz / l * kb);
        if (p) { m.x = p.x; m.z = p.z; }
      }
    }

    // Cầu lửa bay
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      const step = PROJ_SPEED * dt;
      pr.x += pr.dx * step; pr.z += pr.dz * step; pr.left -= step;
      let hit = false;
      for (const m of monsters) {
        if (m.state === 'dead' || Math.hypot(m.x - pr.x, m.z - pr.z) > 0.5 + m.def.size * 0.6) continue;
        hitMonster(m, calcDamage(stats.attack, m.def.defense, pr.power, Math.random()), '#ff8a3d', true);
        hit = true;
        break;
      }
      if (hit || pr.left <= 0) projectiles.splice(i, 1);
    }
    while (bolts.length && now - bolts[0].born > 0.5) bolts.shift();

    // Đấu trường: chạy khỏi sàn hoặc bị hạ là thua
    if (duel.uid) {
      const out = Math.hypot(player.pos.x - ARENA.x, player.pos.z - ARENA.z) > ARENA_LEAVE;
      if (out || fighter.dead) {
        const foe = monsters.find((x) => x.uid === duel.uid);
        cancelDuel();
        if (out && !fighter.dead) g.showToast(`Rời sàn đấu: thua ${foe?.def.zh ?? ''}. Nói với 擂主 để đấu lại.`);
      }
    }

    // AI quái
    for (const m of monsters) {
      const events = stepMonster(m, { dt, now, px: player.pos.x, pz: player.pos.z, playerAlive: !fighter.dead, rng: Math.random, move: monsterMove });
      for (const e of events) {
        if (e.kind !== 'attack' || fighter.dead) continue;
        const reach = Math.hypot(m.x - player.pos.x, m.z - player.pos.z);
        if (reach > m.def.attackRange + 0.6) continue; // người chơi đã tránh ra
        const shielded = now < fighter.shieldUntil;
        const raw = Math.max(1, Math.round(calcDamage(m.def.attack * (m.phase === 2 ? 1.3 : 1), stats.defense, 1, Math.random()) * (shielded ? 0.5 : 1)));
        const facingHit = angleTo(player.pos.x, player.pos.z, player.heading, m.x, m.z) <= BLOCK_ARC / 2;
        const r = resolveHitOnPlayer(raw, { dodging: now < fighter.dodgeUntil, blocking: fighter.blocking, facingHit, stamina: fighter.stamina });
        fighter.stamina = r.stamina;
        const py = player.pos.y + 2;
        if (r.dodged) { addFloat({ x: player.pos.x, y: py, z: player.pos.z, text: '闪开！', color: '#9fd3ff' }); continue; }
        fighter.hp = Math.max(0, fighter.hp - r.damage);
        playSfx('hurt');
        fighter.hurtAt = now;
        addFloat({ x: player.pos.x, y: py, z: player.pos.z, text: r.blocked ? `挡住 -${r.damage}` : `-${r.damage}`, color: r.blocked ? '#b8c4ff' : '#ff5a5a' });
        if (fighter.hp <= 0) {
          fighter.dead = true;
          fighter.respawnAt = now + RESPAWN_DELAY;
          fighter.swing = null;
          g.showToast(`${m.def.zh}打败了你！(${m.def.vi} đã hạ bạn) Mẹo: giữ V để đỡ, Q để né khi nó chồm lên.`);
        }
      }
    }

    // Nhặt đồ rơi
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      if (fighter.dead) break;
      if (Math.hypot(d.x - player.pos.x, d.z - player.pos.z) > PICK_R || now - d.born < 0.6) continue;
      drops.splice(i, 1);
      g.combatReward(d.loot, d.label.split('|')[0]);
      addFloat({ x: d.x, y: d.y + 1.4, z: d.z, text: `+${d.loot.gold} 块`, color: '#ffe066' });
    }
  });
  return null;
}
