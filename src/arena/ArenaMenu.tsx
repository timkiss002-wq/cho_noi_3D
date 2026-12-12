import { speak } from '../speech/tts';
import { MONSTER_DEFS } from '../combat/runtime';
import { useGame } from '../store/gameStore';
import { arenaFoes, freshArena, PK_TIERS } from './arena';

/** Bảng của 擂主: đối thủ, bậc 词语PK, nút vào trận PK. */
export function ArenaMenu() {
  const arena = useGame((s) => s.arena) ?? freshArena();
  const pkTier = useGame((s) => s.pkTier);
  const foes = arenaFoes(MONSTER_DEFS);
  return (
    <div className="menu">
      {foes.map((f) => (
        <button key={f.id} className="menu-item" onClick={() => speak(`我要挑战${f.zh}`)} title="Nghe mẫu">
          <span className="mz" lang="zh-CN">{f.zh}</span>
          <span className="mp">{f.pinyin} · Lv {f.level}</span>
          <span className="mv">{f.vi} · nói 我要挑战{f.zh}{arena.duels.includes(f.id) ? ' · ✅ đã thắng' : ''}</span>
        </button>
      ))}
      {PK_TIERS.map((t) => (
        <button key={t.tier} className="menu-item" onClick={() => speak(`${t.zh}词语PK`)} title="Nghe mẫu">
          <span className="mz" lang="zh-CN">{t.zh}词语PK</span>
          <span className="mp">{t.seconds} giây/lượt · {t.coins} xu</span>
          <span className="mv">Đấu từ vựng {t.vi}{arena.pk.includes(t.tier) ? ' · ✅ đã thắng' : ''}</span>
        </button>
      ))}
      {pkTier && (
        <button className="primary mg-open" onClick={() => useGame.getState().openMinigame('pk')}>
          ⚔️ Vào trận 词语PK {PK_TIERS.find((t) => t.tier === pkTier)?.zh}
        </button>
      )}
    </div>
  );
}
