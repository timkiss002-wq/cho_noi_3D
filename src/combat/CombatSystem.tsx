import { useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { keys, isTyping } from '../controls/keyboard';
import { player, resetPlayer } from '../characters/playerState';
import { cam } from '../camera/cameraState';
import { physics } from '../physics/current';
import { groundHeight, pushOut } from '../physics/world';
import { selectLevel, useGame } from '../store/gameStore';
import { stepMonster, damageMonster } from './ai';
import { ATTACKS, BLOCK_ARC, DODGE, STAMINA_REGEN, STAMINA_MAX, angleTo, calcDamage, inArc, playerStats, resolveHitOnPlayer, rollLoot } from './combat';
import { addDrop, addFloat, clock, commands, drops, fighter, monsters, resetFighter } from './runtime';
import { GEAR, KEY_ITEMS } from '../store/gameStore';
import { gearBonus } from '../economy/smith';

const RESPAWN_DELAY = 4;
const PICK_R = 1.3;
let blockKey = false;
let blockMouse = false;

/** Có đang được phép đánh nhau không (không mở menu, hội thoại, mini-game…) */
function combatAllowed() {
  const g = useGame.getState();
  return g.started && !g.paused && !g.dialogueNpc && !g.minigame && !g.cinematic;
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
  const y = groundHeight(nx, nz, w);
  if (y === null) return null;
  // Quái không lên cầu hay sang đảo khác: chỉ đi trên đảo đang đứng
  const y0 = groundHeight(x, z, w);
  if (y0 !== null && Math.abs(y - y0) > 0.4) return null;
  return pushOut(nx, nz, 0.5, y, w);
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
      const a = ATTACKS[c];
      if (fighter.attackCd > 0 || fighter.swing || dodging) continue;
      if (fighter.stamina < a.stamina) { addFloat({ x: player.pos.x, y: player.pos.y + 2.1, z: player.pos.z, text: 'Hết sức!', color: '#9fd3ff' }); continue; }
      fighter.stamina -= a.stamina;
      fighter.attackCd = a.cooldown;
      fighter.swing = { kind: c, at: now + a.windup, started: now };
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
        const died = damageMonster(m, dmg, now);
        const y = (groundHeight(m.x, m.z, physics.world) ?? 0) + 1.2 * m.def.size + 0.6;
        addFloat({ x: m.x, y, z: m.z, text: `${dmg}`, color: heavy ? '#ffb02e' : '#ffffff', big: heavy });
        // Đẩy lùi nhẹ
        const kb = heavy ? 0.6 : 0.25;
        const dx = m.x - player.pos.x; const dz = m.z - player.pos.z; const l = Math.hypot(dx, dz) || 1;
        const p = monsterMove(m.x, m.z, m.x + dx / l * kb, m.z + dz / l * kb);
        if (p) { m.x = p.x; m.z = p.z; }
        if (died) {
          const loot = rollLoot(m.def);
          const label = [m.def.zh, ...Object.keys(loot.items).map((k) => KEY_ITEMS[k]?.hanzi ?? k)].join(' · ');
          addDrop({ x: m.x, y: y - 1.1 * m.def.size - 0.4, z: m.z, loot, label: `${m.def.zh}|${label}` });
          addFloat({ x: m.x, y: y + 0.4, z: m.z, text: `打败了${m.def.zh}！`, color: '#ffe066', big: true });
          g.recordKill(m.def.id);
        }
      }
    }

    // AI quái
    for (const m of monsters) {
      const events = stepMonster(m, { dt, now, px: player.pos.x, pz: player.pos.z, playerAlive: !fighter.dead, rng: Math.random, move: monsterMove });
      for (const e of events) {
        if (e.kind !== 'attack' || fighter.dead) continue;
        const reach = Math.hypot(m.x - player.pos.x, m.z - player.pos.z);
        if (reach > m.def.attackRange + 0.6) continue; // người chơi đã tránh ra
        const raw = calcDamage(m.def.attack * (m.phase === 2 ? 1.3 : 1), stats.defense, 1, Math.random());
        const facingHit = angleTo(player.pos.x, player.pos.z, player.heading, m.x, m.z) <= BLOCK_ARC / 2;
        const r = resolveHitOnPlayer(raw, { dodging: now < fighter.dodgeUntil, blocking: fighter.blocking, facingHit, stamina: fighter.stamina });
        fighter.stamina = r.stamina;
        const py = player.pos.y + 2;
        if (r.dodged) { addFloat({ x: player.pos.x, y: py, z: player.pos.z, text: '闪开！', color: '#9fd3ff' }); continue; }
        fighter.hp = Math.max(0, fighter.hp - r.damage);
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
