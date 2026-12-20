import { jobNeeds } from '../game/jobs';
import { QUALITY_LABEL, type Quality } from '../settings/quality';
import { useState } from 'react';
import { BAG_DEFS, ITEMS, QUESTS, AREAS, GATHERS, GEAR, JOBS, KEY_ITEMS, selectLevel, useGame } from '../store/gameStore';
import { gearBonus } from '../economy/smith';
import { playerStats } from '../combat/combat';
import { downloadCsv, loadLog } from '../game/log';
import { resetPlayer } from '../characters/playerState';
import { lookupSign } from '../reading/signs';
import { speak } from '../speech/tts';

const AREA_NOTE: Record<string, string> = {
  market: 'phố chợ 集市, quầy ăn, 王奶奶, bờ sông 河边 câu cá với 李师傅',
  farm: 'qua cầu ở xóm tây: 刘大叔, trồng rau/dưa, gà, bò',
  forest: 'qua cầu nhỏ rồi cầu đá phía nam: 老虎, 兔子, nấm, hoa phát sáng',
  deepforest: 'sau rừng phát sáng: 狼, 山洞 (hang có rương)',
  library: 'tháp sách, 书生 dạy kỹ năng',
  valley: 'vùng hoang dã 野外: 狼王, 古庙',
  nest: 'tổ chim 小云',
  skylake: 'chỉ bay tới bằng chim',
  skycity: '竞技场 đấu trường, 词语PK',
};

export function PauseMenu({ onResume, onVoiceTest }: { onResume: () => void; onVoiceTest: () => void }) {
  const settings = useGame((s) => s.settings);
  const setSettings = useGame((s) => s.setSettings);
  const inventory = useGame((s) => s.inventory);
  const coins = useGame((s) => s.stall.coins);
  const xp = useGame((s) => s.xp);
  const level = useGame(selectLevel);
  const done = useGame((s) => s.stall.completed.length);
  const setCinematic = useGame((s) => s.setCinematic);
  const [confirmReset, setConfirmReset] = useState(false);
  const words = Object.entries(useGame((s) => s.wordbook)).sort((a, b) => b[1].first - a[1].first);
  const inv = Object.entries(inventory).filter(([, n]) => n > 0);
  const hunger = useGame((s) => s.hunger);
  const gear = useGame((s) => s.gear);
  const keyItems = useGame((s) => s.keyItems);
  const equipGear = useGame((s) => s.equipGear);
  const drinkPotion = useGame((s) => s.drinkPotion);
  const bag = Object.entries(useGame((s) => s.bag)).filter(([, n]) => n > 0);
  const jobsDone = useGame((s) => s.jobs.done);
  const activeJob = JOBS.find((j) => j.id === useGame.getState().jobs.active);
  const [ate, setAte] = useState('');
  const eatNow = (id: string) => {
    const r = useGame.getState().eatItem(id);
    setAte(`${r.zh} ${r.vi}`);
    void speak(r.zh);
  };

  return (
    <div className="pause" onMouseDown={(e) => e.stopPropagation()}>
      <div className="pause-card">
        <h2>Tạm dừng</h2>
        <button className="primary" onClick={onResume}>Tiếp tục chơi</button>

        <section>
          <h3>Túi đồ và tiến độ</h3>
          <div className="stats-row">
            <span>🪙 {coins} xu</span><span>Cấp {level} · {xp} XP</span><span>Nhiệm vụ {done}/{QUESTS.length}</span><span>🍚 No {Math.round(hunger)}/100</span><span>Việc hái: {jobsDone}</span>
          </div>
          {inv.length === 0 ? <p className="muted">Túi đồ trống. Mua món ở quầy 王记早点 để có đồ.</p> : (
            <ul className="inv">
              {inv.map(([id, n]) => {
                const it = ITEMS.find((i) => i.id === id)!;
                return (
                  <li key={id}>
                    <b lang="zh-CN">{it.hanzi}</b> {it.vi} × {n}
                    {it.food ? <button className="small" onClick={() => eatNow(id)} title={`Hoặc giữ T và nói 我要吃${it.hanzi}`}>Ăn (+{it.food} no)</button> : null}
                  </li>
                );
              })}
            </ul>
          )}
          {ate && <p className="muted" lang="zh-CN">{ate}</p>}
          <h4>Giỏ (cây hái, nông sản, cá) {activeJob && <span className="muted">· việc đang làm: {jobNeeds(activeJob).map((n) => `${GATHERS.find((g) => g.id === n.item)!.hanzi} ×${n.count}`).join(', ')}</span>}</h4>
          {bag.length === 0 ? <p className="muted">Giỏ trống. Gặp 王奶奶 (sau quầy ăn sáng) để nhận việc hái cỏ, thảo dược.</p> : (
            <ul className="inv">
              {bag.map(([id, n]) => {
                const g = BAG_DEFS.find((x) => x.id === id);
                if (!g) return null;
                return <li key={id}><button className="small" onClick={() => speak(g.hanzi)}>🔊</button> <b lang="zh-CN">{g.hanzi}</b> <span className="py">{g.pinyin}</span> {g.vi} × {n} <span className="muted">({g.price} xu/{g.measure})</span></li>;
              })}
            </ul>
          )}
          <h4>Trang bị · công {playerStats(level).attack + gearBonus(gear, GEAR).atk} · thủ {playerStats(level).defense + gearBonus(gear, GEAR).def}</h4>
          {gear.owned.length === 0 ? <p className="muted">Chưa có trang bị. Gặp <b lang="zh-CN">铁匠</b> (thợ rèn, cạnh 客栈) nói 我要买一把木剑.</p> : (
            <ul className="inv">
              {gear.owned.map((id) => {
                const g = GEAR.find((x) => x.id === id)!;
                const on = gear.equip[g.slot] === id;
                return <li key={id}><button className="small" onClick={() => equipGear(id)}>{on ? '✅ Đang dùng' : 'Dùng'}</button> <b lang="zh-CN">{g.zh}</b> <span className="py">{g.pinyin}</span> {g.vi} <span className="muted">({g.atk ? `công +${g.atk}` : `thủ +${g.def}`})</span></li>;
              })}
            </ul>
          )}
          {Object.keys(keyItems).length > 0 && (
            <>
              <h4>Đồ nhiệm vụ, chiến lợi phẩm</h4>
              <ul className="inv">
                {Object.entries(keyItems).map(([id, n]) => <li key={id}>{id === 'yaoshui' && <button className="small" onClick={() => drinkPotion()}>Uống (X)</button>} <b lang="zh-CN">{KEY_ITEMS[id]?.hanzi ?? id}</b> <span className="py">{KEY_ITEMS[id]?.pinyin}</span> {KEY_ITEMS[id]?.vi} × {n}</li>)}
              </ul>
            </>
          )}
          <ul className="areas">
            {AREAS.map((a) => (
              <li key={a.id} className={level >= a.requiredLevel ? 'open' : ''}>
                {level >= a.requiredLevel ? '✅' : '🔒'} {a.name} <span lang="zh-CN">{a.zh}</span> · cấp {a.requiredLevel}
                {AREA_NOTE[a.id] && <span className="muted"> · {AREA_NOTE[a.id]}</span>}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h3>Sổ từ ({words.length})</h3>
          {words.length === 0 ? <p className="muted">Chưa có chữ nào. Nhìn vào biển hiệu hoặc tên nhân vật ở gần để tra.</p> : (
            <ul className="wordbook">
              {words.map(([zh, w]) => {
                const e = lookupSign(zh);
                return (
                  <li key={zh}>
                    <button className="small" onClick={() => speak(zh)} title="Nghe">🔊</button>
                    <b lang="zh-CN">{zh}</b> <span className="py">{e.pinyin}</span> {e.vi && <>· {e.vi}</>} <span className="muted">×{w.seen}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section>
          <h3>Cài đặt</h3>
          <label className="row">Đồ họa
            <select value={settings.quality} onChange={(e) => setSettings({ quality: e.target.value as Quality })}>
              {(['high', 'medium', 'low'] as Quality[]).map((k) => <option key={k} value={k}>{QUALITY_LABEL[k]}</option>)}
            </select>
          </label>
          <label className="row"><input type="checkbox" checked={settings.autoQuality !== false} onChange={(e) => setSettings({ autoQuality: e.target.checked })} /> Tự giữ game mượt (hạ độ phân giải, tầm cây cỏ, rồi mức đồ họa khi máy chậm)</label>
          <label className="row"><input type="checkbox" checked={!!settings.showFps} onChange={(e) => setSettings({ showFps: e.target.checked })} /> Hiện FPS và số liệu hiệu năng (<kbd>F3</kbd>)</label>
          <label className="row">Độ nhạy chuột
            <input type="range" min={0.3} max={2.5} step={0.1} value={settings.sensitivity} onChange={(e) => setSettings({ sensitivity: Number(e.target.value) })} />
            <span>{settings.sensitivity.toFixed(1)}</span>
          </label>
          <label className="row"><input type="checkbox" checked={settings.sound !== false} onChange={(e) => setSettings({ sound: e.target.checked })} /> Hiệu ứng âm thanh (đánh, nhặt xu, đúng/sai)</label>
          <label className="row"><input type="checkbox" checked={settings.alwaysReveal} onChange={(e) => setSettings({ alwaysReveal: e.target.checked })} /> Luôn hiện pinyin và nghĩa (mặc định tắt: chỉ hiện chữ Hán, giữ <kbd>Tab</kbd> để xem)</label>
          <label className="row"><input type="checkbox" checked={settings.invertY} onChange={(e) => setSettings({ invertY: e.target.checked })} /> Đảo trục dọc chuột</label>
        </section>

        <section className="buttons">
          <button onClick={() => setCinematic(true)}>🎬 Camera điện ảnh</button>
          <button onClick={onVoiceTest}>🎤 Thử giọng (chặng 0)</button>
          <button onClick={() => downloadCsv('cho-noi-utterances.csv', loadLog() as unknown as Record<string, unknown>[])}>⬇ Tải nhật ký CSV</button>
          {confirmReset ? (
            <span className="confirm">Xoá tiến độ?
              <button onClick={() => { useGame.getState().resetProgress(); resetPlayer(); setConfirmReset(false); }}>Xoá</button>
              <button onClick={() => setConfirmReset(false)}>Thôi</button>
            </span>
          ) : (
            <button onClick={() => setConfirmReset(true)}>↺ Chơi lại từ đầu</button>
          )}
        </section>
      </div>
    </div>
  );
}
