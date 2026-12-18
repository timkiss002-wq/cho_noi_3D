import { CROPS, plotGrowth, plotStage } from '../farm/farm';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { pinyinMarks } from '../nlu/display';
import { levelProgress } from '../economy/level';
import { levelProgress as hskProgress, studyLevel } from '../curriculum/curriculum';
import { hskLevel } from '../language/hsk';
import { AREAS, GATHERS, JOBS, KEY_ITEMS, MISSIONS, QUESTS, STORY, selectLevel, selectReveal, thingName, useGame } from '../store/gameStore';
import { missionFor, progressOf as missionProgress } from '../quest/missions';
import { currentStep } from '../story/story';
import { HUNGER_LOW } from '../game/hunger';
import { NPCS } from '../npc/NpcLayer';
import { useMount } from '../mount/mountStore';
import { BIRD_NAME } from '../mount/mount';
import { IconBowl, IconChevron, IconCoin, IconFeather, IconGift, IconKeyboard, IconLeaf, IconLock, IconScroll, IconStar, IconTarget } from './icons';

type Tab = 'main' | 'story' | 'mission' | 'board' | 'job';
const TABS: { id: Tab; label: string }[] = [
  { id: 'main', label: 'Chợ sáng' },
  { id: 'story', label: 'Câu chuyện' },
  { id: 'mission', label: 'Nhiệm vụ' },
  { id: 'board', label: 'Bảng tin' },
  { id: 'job', label: 'Việc làm' },
];

interface Objective { tab: Tab; kicker: ReactNode; title: ReactNode; lines: { text: ReactNode; done?: boolean }[] }

const zh = (t: string) => <b lang="zh-CN">{t}</b>;

/**
 * HUD gọn: góc trái là thẻ "mục tiêu đang theo" (1 việc quan trọng nhất), J mở rộng thành sổ nhiệm vụ có tab;
 * góc phải là cụm chỉ số nhỏ; giữa dưới là gợi ý tương tác. Chữ Hán luôn hiện, pinyin/nghĩa khi giữ Tab.
 */
export function Hud() {
  const coins = useGame((s) => s.stall.coins);
  const xp = useGame((s) => s.xp);
  const level = useGame(selectLevel);
  const learning = useGame((s) => s.learning);
  const hsk = useGame((s) => s.hsk);
  const lang = useMemo(() => hskProgress(learning, hsk, studyLevel(hsk), Date.now()), [learning, hsk]);
  const questIndex = useGame((s) => s.stall.questIndex);
  const nearNpc = useGame((s) => s.nearNpc);
  const nearGate = useGame((s) => s.nearGate);
  const toast = useGame((s) => s.toast);
  const cinematic = useGame((s) => s.cinematic);
  const dialogue = useGame((s) => s.dialogueNpc || s.minigame);
  const reveal = useGame(selectReveal);
  const trackerOn = useGame((s) => s.settings.hudQuestOpen);
  const helpOpen = useGame((s) => s.settings.hudHelpOpen);
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<Tab | null>(null);
  const toggle = (k: 'hudQuestOpen' | 'hudHelpOpen') => { const g = useGame.getState(); g.setSettings({ [k]: !g.settings[k] }); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.target instanceof HTMLInputElement) return;
      if (e.code === 'KeyJ') {
        const g = useGame.getState();
        if (!g.settings.hudQuestOpen) { g.setSettings({ hudQuestOpen: true }); setExpanded(true); }
        else setExpanded((x) => !x);
      }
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
  const nearFarm = useGame((s) => s.nearFarm);
  const nearWater = useGame((s) => s.nearWater);
  const fishing = useGame((s) => s.fishing.phase);
  const farmPlot = useGame((s) => (s.nearFarm?.startsWith('plot:') ? s.farm.plots[Number(s.nearFarm.slice(5))] : null));
  const hasRod = useGame((s) => (s.bag.yugan ?? 0) > 0);
  const [, setTick] = useState(0);
  useEffect(() => { if (!farmPlot?.wateredAt) return; const t = setInterval(() => setTick((n) => n + 1), 1000); return () => clearInterval(t); }, [farmPlot?.wateredAt]);
  const job = JOBS.find((j) => j.id === jobId);
  const storyAt = useGame((s) => s.story);
  const jobsDone = useGame((s) => s.jobs.done);
  const keyItems = useGame((s) => s.keyItems);
  const missions = useGame((s) => s.missions);
  const kills = useGame((s) => s.kills);
  const step = currentStep(storyAt, STORY, jobsDone);
  const board = useGame((s) => s.board);
  useEffect(() => { useGame.getState().ensureBoard(); }, []);
  const bird = useMount();
  const stepNpc = step ? NPCS.find((n) => n.id === step.npc) : undefined;
  const jobG = job ? GATHERS.find((g) => g.id === job.item)! : null;
  const spotG = nearSpot ? GATHERS.find((g) => g.id === nearSpot.split(':')[0]) : undefined;
  const npc = NPCS.find((n) => n.id === nearNpc);
  const gateArea = nearGate ? AREAS.find((a) => a.bridge === nearGate) : undefined;

  // ---- Dựng danh sách mục tiêu theo tab ----
  const activeMissions = MISSIONS.filter((d) => missions[d.id]?.status === 'active');
  const nextMission = !activeMissions.length ? missionFor(MISSIONS, missions, 'cunzhang') : null;
  const objectives: Objective[] = [];
  if (quest) objectives.push({
    tab: 'main', kicker: 'Chợ sáng', title: quest.title,
    lines: [
      { text: <>Đến quầy {zh('王记早点')}, gặp {zh('老板')}</>, done: dialogue === 'boss' },
      { text: <>Nói {zh(quest.hint)} {reveal && <span className="py">{pinyinMarks(quest.hint)}</span>}</> },
      { text: <>Nói {zh('就这些')} để tính tiền · +{quest.reward} xu</> },
    ],
  });
  if (step && stepNpc) objectives.push({
    tab: 'story', kicker: `Câu chuyện ${storyAt + 1}/${STORY.length}`, title: step.title,
    lines: [
      { text: <>Gặp {zh(stepNpc.name)}{reveal && <> ({stepNpc.nameVi})</>} · <kbd>E</kbd></> },
      { text: step.hint },
      ...Object.entries(keyItems).map(([id, n]) => ({ text: <>Đang cầm {zh(KEY_ITEMS[id]?.hanzi ?? id)} ×{n}</> })),
    ],
  });
  for (const d of activeMissions) objectives.push({
    tab: 'mission', kicker: 'Nhiệm vụ 任务', title: <>{zh(d.titleZh)} · {d.title}</>,
    lines: [
      ...missionProgress(d, missions[d.id], kills, { ...bag, ...keyItems }, thingName).map((p) => ({ text: <>{p.label}: {p.have}/{p.need}</>, done: p.ok })),
      { text: d.turnInHint },
    ],
  });
  if (nextMission && !nextMission.active) objectives.push({
    tab: 'mission', kicker: 'Nhiệm vụ 任务', title: <>Gặp {zh('村长')} (trưởng làng)</>,
    lines: [{ text: <>Trước {zh('村长家')}, cuối phố phía tây · <kbd>E</kbd></> }],
  });
  if (job && jobG) objectives.push({
    tab: 'job', kicker: <>Việc làm · {zh('王奶奶')}</>, title: <>Hái {zh(jobG.hanzi)} {Math.min(bag[job.item] ?? 0, job.count)}/{job.count}</>,
    lines: [
      { text: <>Đứng cạnh cây có vòng sáng, giữ <kbd>T</kbd>, nói {zh(jobG.hanzi)}{reveal && <span className="py"> {jobG.pinyin}</span>}</>, done: (bag[job.item] ?? 0) >= job.count },
      { text: <>Về gặp {zh('王奶奶')}, nói {zh('给你')} · +{job.reward} xu</> },
    ],
  });
  else objectives.push({
    tab: 'job', kicker: 'Việc làm', title: <>Nhận việc ở {zh('王奶奶')}</>,
    lines: [{ text: <>Sau quầy ăn sáng · <kbd>E</kbd>, nói {zh('你好')} rồi {zh('好的')}</> }],
  });
  const focus = objectives[0];
  const boardDone = board ? board.tasks.filter((t) => t.done).length : 0;
  const counts: Record<Tab, number> = {
    main: quest ? 1 : 0, story: step ? 1 : 0, mission: activeMissions.length + (nextMission && !nextMission.active ? 1 : 0),
    board: board ? board.tasks.length - boardDone : 0, job: 1,
  };
  const curTab: Tab = tab ?? focus?.tab ?? 'main';

  if (cinematic) {
    return (
      <div className="hud">
        <div className="letterbox top" /><div className="letterbox bottom" />
        <div className="cine-note">Chế độ điện ảnh · nhấn C hoặc Esc để quay lại</div>
      </div>
    );
  }

  const renderObjective = (o: Objective, i: number) => (
    <div className="obj" key={i}>
      <div className="obj-kicker">{o.kicker}</div>
      <div className="obj-title">{o.title}</div>
      <ul>{o.lines.map((l, j) => <li key={j} className={l.done ? 'done' : ''}>{l.text}</li>)}</ul>
    </div>
  );

  return (
    <div className="hud">
      {/* ---------- Mục tiêu / sổ nhiệm vụ ---------- */}
      {trackerOn ? (
        <section className={`tracker panel-glass${expanded ? ' open' : ''}`} aria-label="Nhiệm vụ">
          <div className="tracker-head">
            <IconTarget size={14} className="accent" />
            <span>{expanded ? 'Sổ nhiệm vụ' : 'Mục tiêu'}</span>
            <button className="icon-btn" onClick={() => setExpanded((x) => !x)} aria-label={expanded ? 'Thu gọn sổ nhiệm vụ' : 'Mở sổ nhiệm vụ'} title={expanded ? 'Thu gọn (J)' : 'Mở sổ nhiệm vụ (J)'}>
              <IconChevron size={16} up={expanded} />
            </button>
            <button className="icon-btn" onClick={() => { toggle('hudQuestOpen'); setExpanded(false); }} aria-label="Ẩn bảng nhiệm vụ" title="Ẩn">×</button>
          </div>
          {!expanded && focus && (
            <>
              {renderObjective(focus, 0)}
              {objectives.length + (board ? 1 : 0) > 1 && (
                <button className="tracker-more" onClick={() => setExpanded(true)}>
                  +{objectives.length - 1 + (board && board.tasks.length - boardDone > 0 ? 1 : 0)} việc khác · <kbd>J</kbd>
                </button>
              )}
            </>
          )}
          {expanded && (
            <>
              <nav className="tabs" role="tablist">
                {TABS.map((t) => (
                  <button key={t.id} role="tab" aria-selected={curTab === t.id} className={curTab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
                    {t.label}{counts[t.id] > 0 && <span className="badge">{counts[t.id]}</span>}
                  </button>
                ))}
              </nav>
              <div className="tab-body">
                {curTab === 'board' ? (
                  board ? (
                    <div className="obj">
                      <div className="obj-kicker">Bảng tin hôm nay {zh('公告栏')} · {boardDone}/{board.tasks.length}</div>
                      <ul className="board">
                        {board.tasks.map((t) => (
                          <li key={t.id} className={t.done ? 'done' : ''}>
                            {t.kind === 'say' && <>Nói {zh(t.word.zh)} {reveal && <span className="py">{t.word.pinyin} ({t.word.vi})</span>} với {zh(t.npcName)}{hskLevel(t.word.zh) ? <span className="hsk-tag">HSK {hskLevel(t.word.zh)}</span> : null}</>}
                            {t.kind === 'pick' && <>Hái {t.need} {zh(t.itemZh)} ({Math.min(t.have, t.need)}/{t.need})</>}
                            {t.kind === 'hunt' && <>Hạ {t.need} {zh(t.monsterZh)} ở rừng ({Math.min(t.have, t.need)}/{t.need})</>}
                            {t.kind === 'count' && <>Nói với ai đó: {zh(t.phrase)} {reveal && <>({t.vi})</>}</>}
                            {t.kind === 'ask' && <>Hỏi nghĩa một biển: {zh('这个汉字是什么意思？')}</>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : <p className="empty">Chưa có bảng tin.</p>
                ) : (
                  objectives.filter((o) => o.tab === curTab).map(renderObjective).concat(
                    curTab === 'main' && !quest ? [<p key="e" className="empty">Đã xong mọi nhiệm vụ ở chợ ăn sáng.</p>] :
                    curTab === 'story' && !step ? [<p key="e" className="empty">{storyAt >= STORY.length ? 'Đã xong phần truyện hiện có.' : 'Làm việc cho 王奶奶 để mở bước truyện tiếp.'}</p>] :
                    curTab === 'mission' && counts.mission === 0 ? [<p key="e" className="empty">Không có nhiệm vụ đang làm.</p>] : [],
                  )
                )}
              </div>
            </>
          )}
        </section>
      ) : (
        <button className="chip-btn tracker-closed panel-glass" onClick={() => { toggle('hudQuestOpen'); }} title="Hiện mục tiêu (J)">
          <IconScroll size={15} /> Nhiệm vụ <kbd>J</kbd>
        </button>
      )}

      {/* ---------- Chỉ số ---------- */}
      <div className="stats panel-glass" role="group" aria-label="Chỉ số">
        <div className="stat coin" title="Xu">
          <IconCoin size={16} /><b>{coins}</b>
        </div>
        <div className={`stat hunger${hunger < HUNGER_LOW ? ' low' : ''}`} title={`Độ no ${hunger}/100 · ăn đồ mua ở quầy để hồi`}>
          <IconBowl size={16} />
          <div className="meter"><i style={{ width: `${hunger}%` }} /></div>
          {hunger < HUNGER_LOW && <small>Đói!</small>}
        </div>
        <div className="stat lv" title={`${xp} XP`}>
          <IconStar size={16} /><span>Cấp {level}</span>
          <div className="meter xp"><i style={{ width: `${Math.round(levelProgress(xp) * 100)}%` }} /></div>
        </div>
        <button className="stat hsk" title={`Tiến độ HSK 2.0 (K): ${lang.mastered}/${lang.total} thuộc · ${lang.introduced} đã học${lang.review ? ` · ${lang.review} cần ôn` : ''}`} onClick={() => useGame.getState().setHskOpen(true)}>
          <span className="hanzi-badge" lang="zh-CN">汉</span><span>HSK {lang.level}</span>
          <div className="meter hskm"><i style={{ width: `${Math.round(lang.percent * 100)}%` }} /></div>
          {lang.review > 0 && <span className="dot-badge" aria-label={`${lang.review} từ cần ôn`}>{lang.review}</span>}
        </button>
      </div>

      {!dialogue && !bird.riding && <div className="crosshair" />}

      {/* ---------- Gợi ý tương tác (chỉ 1 cái, theo thứ tự ưu tiên) ---------- */}
      {!dialogue && (() => {
        if (bird.riding) return (
          <div className="prompt bird flying"><IconFeather size={14} /> {zh(BIRD_NAME)}
            <span className="pkeys"><kbd>W</kbd> bay theo hướng nhìn · <kbd>A</kbd><kbd>D</kbd> rẽ · <kbd>Space</kbd> lên · <kbd>Shift</kbd> nhanh · <kbd>E</kbd> đáp</span>
            <span className="pkeys">giữ <kbd>T</kbd> nói {zh('快')} {zh('慢')} {zh('上去')} {zh('下来')} {zh('回家')}{reveal && <span className="py"> kuài · màn · shàngqu · xiàlai · huí jiā</span>}</span>
          </div>
        );
        if (npc) return <div className="prompt"><kbd>E</kbd> {zh(npc.name)}{reveal && <span className="py"> {npc.nameVi}</span>}</div>;
        if (bird.near === 'ready') return (
          <div className="prompt bird"><IconFeather size={16} /> <kbd>E</kbd> cưỡi {zh(BIRD_NAME)}{reveal && <span className="py"> Xiǎo Yún</span>}</div>
        );
        if (bird.near === 'nest') return (
          <div className="prompt bird"><IconFeather size={16} /> <kbd>T</kbd> {zh(`${BIRD_NAME}，过来！`)}{reveal && <span className="py"> Xiǎo Yún, guòlái! (Tiểu Vân, lại đây!)</span>}</div>
        );
        if (nearChest) return <div className="prompt pick"><IconGift size={16} /> <kbd>T</kbd> {zh('打开宝箱')}{reveal && <span className="py"> dǎkāi bǎoxiāng · nói 打开</span>}</div>;
        if (fishing === 'bite') return <div className="prompt pick bite"><kbd>T</kbd> {zh('拉！')}{reveal && <span className="py"> lā! (kéo!)</span>} · 鱼上钩了！</div>;
        if (fishing === 'wait') return <div className="prompt"><kbd>T</kbd> chờ cá cắn câu… {zh('等一等')}</div>;
        if (nearFarm === 'coop') return <div className="prompt pick"><IconLeaf size={16} /> <kbd>T</kbd> {zh('喂鸡')}{reveal && <span className="py"> wèi jī (cho gà ăn → 鸡蛋)</span>}</div>;
        if (nearFarm === 'cow') return <div className="prompt pick"><IconLeaf size={16} /> <kbd>T</kbd> {zh('牛奶')}{reveal && <span className="py"> niúnǎi (lấy sữa bò)</span>}</div>;
        if (farmPlot !== null && nearFarm) {
          const st = plotStage(farmPlot, Date.now());
          const crop = CROPS.find((c) => c.id === farmPlot.crop);
          if (st === 'empty') return <div className="prompt pick"><IconLeaf size={16} /> <kbd>T</kbd> {zh('种菜')} / {zh('种西瓜')}{reveal && <span className="py"> zhòng cài / zhòng xīguā (cần hạt giống)</span>}</div>;
          if (st === 'seed') return <div className="prompt pick"><IconLeaf size={16} /> <kbd>T</kbd> {zh('浇水')}{reveal && <span className="py"> jiāo shuǐ (tưới nước)</span>}</div>;
          if (st === 'growing') return <div className="prompt"><IconLeaf size={16} /> {zh(crop!.zh)} {Math.round(plotGrowth(farmPlot, Date.now()) * 100)}%</div>;
          return <div className="prompt pick"><IconLeaf size={16} /> <kbd>T</kbd> {zh(`收${crop!.zh}`)}{reveal && <span className="py"> shōu {crop!.pinyin} (thu hoạch)</span>}</div>;
        }
        if (nearWater && !spotG) return <div className="prompt pick"><kbd>T</kbd> {zh('钓鱼')}{reveal && <span className="py"> diào yú (câu cá)</span>}{!hasRod && <> · cần {zh('鱼竿')} (李师傅)</>}</div>;
        if (spotG) return <div className="prompt pick"><IconLeaf size={16} /> <kbd>T</kbd> {zh(spotG.hanzi)}{reveal && <span className="py"> {spotG.pinyin} ({spotG.vi})</span>}</div>;
        if (gateArea) return <div className="prompt locked"><IconLock size={16} /> {gateArea.name} {zh(gateArea.zh)} · cần cấp {gateArea.requiredLevel}</div>;
        return null;
      })()}
      {toast && <div className="toast" key={toast.id}>{toast.text}</div>}

      {/* ---------- Phím ---------- */}
      {!dialogue && (
        helpOpen ? (
          <div className="controls-help panel-glass">
            <div className="tracker-head"><IconKeyboard size={14} className="accent" /><span>Phím</span>
              <button className="icon-btn" onClick={() => toggle('hudHelpOpen')} aria-label="Đóng hướng dẫn phím" title="Đóng (H)">×</button>
            </div>
            <dl>
              <dt>Đi lại</dt><dd><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> · <kbd>Shift</kbd> chạy · <kbd>Space</kbd> nhảy · chuột xoay, lăn gần/xa</dd>
              <dt>Nói</dt><dd><kbd>E</kbd> trò chuyện · giữ <kbd>T</kbd> nói (hái cây, câu cá, trồng rau, ăn, hỏi đường, gọi chim) · <kbd>Enter</kbd> gõ lệnh thay micro · <kbd>R</kbd> nghe biển</dd>
              <dt>Học</dt><dd>giữ <kbd>Tab</kbd> xem pinyin + nghĩa · <kbd>K</kbd> tiến độ HSK · <kbd>J</kbd> sổ nhiệm vụ</dd>
              <dt>Đánh</dt><dd><kbd>F</kbd> đánh · <kbd>G</kbd> mạnh · <kbd>Q</kbd> né · <kbd>V</kbd> đỡ · <kbd>1</kbd>–<kbd>6</kbd> kỹ năng · <kbd>X</kbd> 药水</dd>
              <dt>Bay</dt><dd>gần chim: giữ <kbd>T</kbd> nói {zh('小云，过来')} rồi <kbd>E</kbd> cưỡi · <kbd>W</kbd> bay theo hướng nhìn</dd>
              <dt>Khác</dt><dd><kbd>C</kbd> camera điện ảnh · <kbd>Esc</kbd> menu</dd>
            </dl>
          </div>
        ) : (
          <button className="chip-btn help-closed panel-glass" onClick={() => toggle('hudHelpOpen')} title="Hướng dẫn phím (H)">
            <IconKeyboard size={15} /> <kbd>H</kbd> phím · giữ <kbd>Tab</kbd> xem nghĩa
          </button>
        )
      )}
    </div>
  );
}
