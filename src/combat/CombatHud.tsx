import { useEffect, useState } from 'react';
import { clock, commands, fighter, skillReady } from './runtime';
import { SKILL_DEFS } from '../store/gameStore';
import { hourZh, worldHour } from '../npc/schedule';
import { dayLight, weatherAt, WEATHER_ZH } from '../world/dayCycle';
import { STAMINA_MAX } from './combat';
import { selectReveal, useGame } from '../store/gameStore';
import { useMount } from '../mount/mountStore';

/** Thanh máu, thể lực và màn hình gục ngã (đọc trạng thái khung hình ~10 lần/giây). */
export function CombatHud() {
  const [, tick] = useState(0);
  const reveal = useGame(selectReveal);
  const learned = useGame((s) => s.skills);
  const riding = useMount((s) => s.riding);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 100);
    return () => window.clearInterval(id);
  }, []);
  const hp = Math.ceil(fighter.hp);
  const hurt = clock.now - fighter.hurtAt < 0.35;
  const wNow = weatherAt(clock.now);
  const wz = WEATHER_ZH[wNow.kind];
  const wIcon = wNow.kind === 'yu' ? '🌧' : wNow.kind === 'yin' ? '☁️' : dayLight(worldHour(clock.now)).day < 0.5 ? '🌙' : '☀️';
  return (
    <>
      {!riding && <div className={`combat-bars${hurt ? ' hurt' : ''}`}>
        <div className="bar hp" title="Máu"><i style={{ width: `${(fighter.hp / fighter.maxHp) * 100}%` }} /><span>♥ {hp}/{fighter.maxHp}</span></div>
        <div className="bar st" title="Thể lực: đánh mạnh, né, đỡ"><i style={{ width: `${(fighter.stamina / STAMINA_MAX) * 100}%` }} /></div>
        {fighter.blocking && <div className="stance">🛡 挡</div>}
      </div>}
      {learned.length > 0 && !riding && (
        <div className="skillbar">
          {SKILL_DEFS.map((sk) => {
            const has = learned.includes(sk.id);
            const left = Math.max(0, (skillReady[sk.id] ?? 0) - clock.now);
            return (
              <button key={sk.id} className={`skill${has ? '' : ' locked'}${left > 0 ? ' cd' : ''}`} disabled={!has} onMouseDown={(e) => { e.stopPropagation(); commands.push(`skill:${sk.id}`); }} title={`${sk.vi}: ${sk.desc}`}>
                <kbd>{sk.key}</kbd>
                <span lang="zh-CN">{has ? sk.zh : '？'}</span>
                {reveal && has && <small>{sk.pinyin}</small>}
                {left > 0 && <i style={{ height: `${(left / sk.cooldown) * 100}%` }}><b>{Math.ceil(left)}</b></i>}
              </button>
            );
          })}
        </div>
      )}
      <div className="world-clock" lang="zh-CN" title="Giờ trong game: 1 phút = 1 giờ. NPC đi lại theo giờ. Hỏi dân làng: 现在几点？ 今天天气怎么样？">{wIcon} {hourZh(worldHour(clock.now))} · {wz.zh}{reveal && <small> · {Math.floor(worldHour(clock.now))} giờ · {wz.pinyin} = {wz.vi}</small>}</div>
      {hurt && <div className="hurt-flash" />}
      {fighter.dead && (
        <div className="dead-screen">
          <div className="big" lang="zh-CN">你倒下了</div>
          {reveal && <div className="py">nǐ dǎo xià le · Bạn đã gục ngã</div>}
          <div className="small">Hồi sinh ở làng sau {Math.max(0, Math.ceil(fighter.respawnAt - clock.now))} giây…</div>
        </div>
      )}
    </>
  );
}
