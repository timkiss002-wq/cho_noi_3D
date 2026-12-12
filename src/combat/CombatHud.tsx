import { useEffect, useState } from 'react';
import { clock, fighter } from './runtime';
import { STAMINA_MAX } from './combat';
import { selectReveal, useGame } from '../store/gameStore';

/** Thanh máu, thể lực và màn hình gục ngã (đọc trạng thái khung hình ~10 lần/giây). */
export function CombatHud() {
  const [, tick] = useState(0);
  const reveal = useGame(selectReveal);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 100);
    return () => window.clearInterval(id);
  }, []);
  const hp = Math.ceil(fighter.hp);
  const hurt = clock.now - fighter.hurtAt < 0.35;
  return (
    <>
      <div className={`combat-bars${hurt ? ' hurt' : ''}`}>
        <div className="bar hp" title="Máu"><i style={{ width: `${(fighter.hp / fighter.maxHp) * 100}%` }} /><span>♥ {hp}/{fighter.maxHp}</span></div>
        <div className="bar st" title="Thể lực: đánh mạnh, né, đỡ"><i style={{ width: `${(fighter.stamina / STAMINA_MAX) * 100}%` }} /></div>
        {fighter.blocking && <div className="stance">🛡 挡</div>}
      </div>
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
