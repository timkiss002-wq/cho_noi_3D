import { useEffect, useMemo } from 'react';
import { pinyinMarks } from '../nlu/display';
import { levelProgress } from '../economy/level';
import { languageLevel } from '../language/level';
import { hskLevel } from '../language/hsk';
import { AREAS, CURRICULUM, GATHERS, JOBS, KEY_ITEMS, MISSIONS, QUESTS, STORY, selectLevel, selectReveal, thingName, useGame } from '../store/gameStore';
import { missionFor, progressOf as missionProgress } from '../quest/missions';
import { currentStep } from '../story/story';
import { NPCS as ALL_NPCS } from '../npc/NpcLayer';
import { HUNGER_LOW } from '../game/hunger';
import { NPCS } from '../npc/NpcLayer';

export function Hud() {
  const coins = useGame((s) => s.stall.coins);
  const xp = useGame((s) => s.xp);
  const level = useGame(selectLevel);
  const wordbook = useGame((s) => s.wordbook);
  const lang = useMemo(() => languageLevel(wordbook, CURRICULUM), [wordbook]);
  const questIndex = useGame((s) => s.stall.questIndex);
  const nearNpc = useGame((s) => s.nearNpc);
  const nearGate = useGame((s) => s.nearGate);
  const toast = useGame((s) => s.toast);
  const cinematic = useGame((s) => s.cinematic);
  const dialogue = useGame((s) => s.dialogueNpc || s.minigame);
  const reveal = useGame(selectReveal);
  const questOpen = useGame((s) => s.settings.hudQuestOpen);
  const helpOpen = useGame((s) => s.settings.hudHelpOpen);
  const toggle = (k: 'hudQuestOpen' | 'hudHelpOpen') => { const g = useGame.getState(); g.setSettings({ [k]: !g.settings[k] }); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.target instanceof HTMLInputElement) return;
      if (e.code === 'KeyJ') toggle('hudQuestOpen');
      if (e.code === 'KeyH') toggle('hudHelpOpen');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const quest = QUESTS[questIndex];
  const hunger = useGame((s) => Math.round(s.hunger));
  const jobId = useGame((s) => s.jobs.active);
  const bag = useGame((s) => s.bag);
  const nearSpot = useGame((s) => s.nearSpot);
  const nearChest = useGame((s) => s.nearChest);
  const job = JOBS.find((j) => j.id === jobId);
  const storyAt = useGame((s) => s.story);
  const jobsDone = useGame((s) => s.jobs.done);
  const keyItems = useGame((s) => s.keyItems);
  const missions = useGame((s) => s.missions);
  const kills = useGame((s) => s.kills);
  const step = currentStep(storyAt, STORY, jobsDone);
  const board = useGame((s) => s.board);
  useEffect(() => { useGame.getState().ensureBoard(); }, []);
  const stepNpc = step ? ALL_NPCS.find((n) => n.id === step.npc) : undefined;
  const jobG = job ? GATHERS.find((g) => g.id === job.item)! : null;
  const spotG = nearSpot ? GATHERS.find((g) => g.id === nearSpot.split(':')[0]) : undefined;
  const npc = NPCS.find((n) => n.id === nearNpc);
  const gateArea = nearGate ? AREAS.find((a) => a.bridge === nearGate) : undefined;

  if (cinematic) {
    return (
      <div className="hud">
        <div className="letterbox top" /><div className="letterbox bottom" />
        <div className="cine-note">Chế độ điện ảnh · nhấn C hoặc Esc để quay lại</div>
      </div>
    );
  }

  return (
    <div className="hud">
      {questOpen ? (
        <div className="hud-quest">
          <button className="hud-burger" onClick={() => toggle('hudQuestOpen')} title="Thu gọn (J)">☰</button>
        <div className="hq-label">Nhiệm vụ</div>
        {quest ? (
          <>
            <div className="hq-title">{quest.title}</div>
            <ul>
              <li className={dialogue === 'boss' ? 'done' : ''}>Đến quầy <b lang="zh-CN">王记早点</b>, gặp <b lang="zh-CN">老板</b> (dấu vàng)</li>
              <li>Nói: <b lang="zh-CN">{quest.hint}</b> <span className="py">{pinyinMarks(quest.hint)}</span></li>
              <li>Nói <b lang="zh-CN">就这些</b> để tính tiền · thưởng {quest.reward} xu</li>
            </ul>
          </>
        ) : (
          <div className="hq-title">Đã xong mọi nhiệm vụ ở chợ ăn sáng 🎉</div>
        )}
        {step && stepNpc && (
          <>
            <div className="hq-label job">Câu chuyện · {storyAt + 1}/{STORY.length}</div>
            <div className="hq-title small">{step.title}</div>
            <ul>
              <li>Gặp <b lang="zh-CN">{stepNpc.name}</b> ({stepNpc.nameVi}) · nhấn <kbd>E</kbd></li>
              <li>{step.hint}</li>
              {Object.entries(keyItems).map(([id, n]) => <li key={id}>Đang cầm: <b lang="zh-CN">{KEY_ITEMS[id]?.hanzi ?? id}</b> ×{n}</li>)}
            </ul>
          </>
        )}
        {(() => {
          const ms = MISSIONS.filter((d) => missions[d.id]?.status === 'active');
          const next = !ms.length ? missionFor(MISSIONS, missions, 'cunzhang') : null;
          if (!ms.length && !next) return null;
          return (
            <>
              <div className="hq-label job">⚔ Nhiệm vụ <span lang="zh-CN">任务</span></div>
              {ms.map((d) => (
                <ul key={d.id}>
                  <li><b lang="zh-CN">{d.titleZh}</b> · {d.title}</li>
                  {missionProgress(d, missions[d.id], kills, { ...bag, ...keyItems }, thingName).map((p) => (
                    <li key={p.label} className={p.ok ? 'done' : ''}>{p.label}: {p.have}/{p.need}</li>
                  ))}
                  <li>{d.turnInHint}</li>
                </ul>
              ))}
              {next && !next.active && <ul><li>Gặp <b lang="zh-CN">村长</b> (trưởng làng) trước 村长家, cuối phố về phía tây · nhấn <kbd>E</kbd></li></ul>}
            </>
          );
        })()}
        {!step && storyAt >= STORY.length && <div className="hq-label job">Câu chuyện: đã xong phần hiện có ✔ (còn tiếp)</div>}
        {board && (
          <>
            <div className="hq-label job">📜 Bảng tin hôm nay <span lang="zh-CN">公告栏</span> · {board.tasks.filter((t) => t.done).length}/{board.tasks.length}</div>
            <ul className="board">
              {board.tasks.map((t) => (
                <li key={t.id} className={t.done ? 'done' : ''}>
                  {t.kind === 'say' && <>Nói <b lang="zh-CN">{t.word.zh}</b> <span className="py">{t.word.pinyin}</span> ({t.word.vi}) với <b lang="zh-CN">{t.npcName}</b>{hskLevel(t.word.zh) ? <span className="hsk-tag">HSK {hskLevel(t.word.zh)}</span> : null}</>}
                  {t.kind === 'pick' && <>Hái {t.need} <b lang="zh-CN">{t.itemZh}</b> ({Math.min(t.have, t.need)}/{t.need})</>}
                  {t.kind === 'hunt' && <>Hạ {t.need} <b lang="zh-CN">{t.monsterZh}</b> ở rừng 森林 ({Math.min(t.have, t.need)}/{t.need})</>}
                  {t.kind === 'count' && <>Nói với ai đó: <b lang="zh-CN">{t.phrase}</b> ({t.vi}) · nhớ lượng từ</>}
                  {t.kind === 'ask' && <>Hỏi nghĩa một biển: <b lang="zh-CN">这个汉字是什么意思？</b></>}
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="hq-label job">Việc kiếm xu · <span lang="zh-CN">王奶奶</span></div>
        {job && jobG ? (
          <ul>
            <li className={(bag[job.item] ?? 0) >= job.count ? 'done' : ''}>
              Hái <b lang="zh-CN">{jobG.hanzi}</b> <span className="py">{jobG.pinyin}</span>: {Math.min(bag[job.item] ?? 0, job.count)}/{job.count}
            </li>
            <li>Đến gần cây có vòng sáng, giữ <kbd>T</kbd>, nói <b lang="zh-CN">{jobG.hanzi}</b></li>
            <li>Về gặp <b lang="zh-CN">王奶奶</b>, nói <b lang="zh-CN">给你</b> · thưởng {job.reward} xu</li>
          </ul>
        ) : (
          <ul><li>Gặp <b lang="zh-CN">王奶奶</b> sau quầy ăn sáng, nhấn <kbd>E</kbd>, nói <b lang="zh-CN">你好</b> rồi <b lang="zh-CN">好的</b> để nhận việc</li></ul>
        )}
              </div>
      ) : (
        <button className="hud-burger closed quest" onClick={() => toggle('hudQuestOpen')} title="Mở bảng nhiệm vụ (J)">☰ Nhiệm vụ <kbd>J</kbd></button>
      )}

      <div className="hud-stats">
        <div className="coins">🪙 {coins}</div>
        <div className={`hunger ${hunger < HUNGER_LOW ? 'low' : ''}`} title="Thanh no: giảm dần theo thời gian. Ăn đồ mua ở quầy để hồi.">
          <span>🍚</span>
          <div className="hbar"><div style={{ width: `${hunger}%` }} /></div>
          <small>{hunger < HUNGER_LOW ? 'Đói!' : 'No'} {hunger}</small>
        </div>
        <div className="level">
          <span>Cấp {level}</span>
          <div className="xpbar"><div style={{ width: `${Math.round(levelProgress(xp) * 100)}%` }} /></div>
          <small>{xp} XP</small>
        </div>
        <div className="level lang" title={lang.per.filter((p) => p.total).map((p) => `HSK ${p.level}: ${p.known}/${p.total} từ`).join(' · ')}>
          <span>汉语 {lang.level ? `HSK ${lang.level}` : 'HSK 1…'}</span>
          {(() => { const p = lang.per.find((x) => x.level === lang.level + 1 && x.total) ?? lang.per[lang.level - 1]; return p ? <>
            <div className="xpbar"><div style={{ width: `${Math.round((p.known / p.total) * 100)}%` }} /></div>
            <small>HSK {p.level}: {p.known}/{p.total} từ</small>
          </> : null; })()}
        </div>
      </div>

      {!dialogue && <div className="crosshair" />}

      {!dialogue && npc && (
        <div className="prompt"><kbd>E</kbd> <b lang="zh-CN">{npc.name}</b>{reveal && <> · {npc.nameVi}</>}</div>
      )}
      {!dialogue && !npc && nearChest && (
        <div className="prompt pick">🎁 <kbd>T</kbd> <b lang="zh-CN">打开宝箱</b>{reveal && <> <span className="py">dǎkāi bǎoxiāng</span> (mở rương báu: nói 打开)</>}</div>
      )}
      {!dialogue && !npc && !nearChest && spotG && (
        <div className="prompt pick">🌿 <kbd>T</kbd> <b lang="zh-CN">{spotG.hanzi}</b>{reveal && <> <span className="py">{spotG.pinyin}</span> ({spotG.vi})</>}</div>
      )}
      {!dialogue && !npc && !spotG && gateArea && (
        <div className="prompt locked">🔒 {gateArea.name} ({gateArea.zh}) chưa mở · cần cấp {gateArea.requiredLevel} (hiện tại cấp {level})</div>
      )}
      {toast && <div className="toast" key={toast.id}>{toast.text}</div>}

      {!dialogue && (
        helpOpen ? (
          <div className="controls-help">
            <button className="hud-burger" onClick={() => toggle('hudHelpOpen')} title="Thu gọn (H)">☰</button>
            <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> đi</span>
            <span><kbd>Shift</kbd> chạy</span>
            <span><kbd>Space</kbd> nhảy</span>
            <span>🖱 xoay camera · lăn: gần/xa</span>
            <span><kbd>E</kbd> tương tác</span>
            <span><kbd>F</kbd>/chuột trái đánh · <kbd>G</kbd> đánh mạnh · <kbd>Q</kbd> né · giữ <kbd>V</kbd>/chuột phải đỡ · <kbd>1</kbd>–<kbd>6</kbd> kỹ năng · <kbd>X</kbd> uống 药水</span>
            <span>Giữ <kbd>Tab</kbd> xem pinyin, nghĩa, thẻ đọc</span>
            <span>Giữ <kbd>T</kbd> nói: hái cây · ăn (我要吃包子) · hỏi nghĩa biển · hỏi đường (药店在哪儿？)</span>
            <span><kbd>R</kbd> nghe biển đang nhìn</span>
            <span><kbd>C</kbd> camera điện ảnh</span>
            <span><kbd>J</kbd> bảng nhiệm vụ · <kbd>H</kbd> dòng này</span>
            <span><kbd>Esc</kbd> menu</span>
          </div>
        ) : (
          <button className="hud-burger closed help" onClick={() => toggle('hudHelpOpen')} title="Mở hướng dẫn phím (H)">☰ Phím <kbd>H</kbd> · giữ <kbd>Tab</kbd> xem nghĩa</button>
        )
      )}
    </div>
  );
}
