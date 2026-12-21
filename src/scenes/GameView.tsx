import { cam } from '../camera/cameraState';
import { presetOf } from '../settings/quality';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { loadRobot } from '../characters/robotModel';
import { PCFShadowMap } from 'three';
import { World } from '../environments/World';
import { Player } from '../characters/Player';
import { NpcLayer, NPCS } from '../npc/NpcLayer';
import { InteractionSystem } from '../npc/InteractionSystem';
import { ReadingSystem } from '../reading/ReadingSystem';
import { Gatherables, GatherSystem } from '../gather/Gatherables';
import { VoiceCommand } from '../gather/VoiceCommand';
import { FarmSystem } from '../farm/FarmSystem';
import { Beacon } from '../story/Beacon';
import { NoticeBoard } from '../review/NoticeBoard';
import { ShopGame } from '../minigames/ShopGame';
import { RiddleGame } from '../minigames/RiddleGame';
import { PkGame } from '../arena/PkGame';
import { freeCam, ThirdPersonCamera } from '../camera/ThirdPersonCamera';
import { CinematicCamera } from '../camera/CinematicCamera';
import { PostFX } from '../components/PostFX';
import { PerfSystem } from '../components/PerfSystem';
import { FpsMeter } from '../ui/FpsMeter';
import { Hud } from '../ui/Hud';
import { ReadCard } from '../ui/ReadCard';
import { PauseMenu } from '../ui/PauseMenu';
import { HskPanel } from '../ui/HskPanel';
import { StartOverlay } from '../ui/StartOverlay';
import { DialoguePanel } from '../dialogue/DialoguePanel';
import { clearKeys, installKeyboard } from '../controls/keyboard';
import { useGame } from '../store/gameStore';
import { player } from '../characters/playerState';
import { CombatSystem } from '../combat/CombatSystem';
import { MonsterLayer } from '../combat/MonsterLayer';
import { CombatHud } from '../combat/CombatHud';
import * as combatRuntime from '../combat/runtime';
import { npcPositions } from '../npc/registry';
import { SkyBird } from '../mount/SkyBird';
import { bird, birdCommand, mountBird } from '../mount/birdRuntime';
import { useAmbience } from '../audio/ambience';

// Móc kiểm thử tự động: chỉ bật khi URL có ?debug
if (typeof location !== 'undefined' && location.search.includes('debug')) {
  (window as unknown as Record<string, unknown>).__cn = { player, useGame, combat: combatRuntime, npcPos: npcPositions, cam, bird, birdCommand, mountBird, freeCam };
}

export function GameView({ onVoiceTest, hidden = false }: { onVoiceTest: () => void; hidden?: boolean }) {
  const canvasHost = useRef<HTMLDivElement>(null);
  const started = useGame((s) => s.started);
  useAmbience(started);
  const paused = useGame((s) => s.paused);
  const dialogueNpc = useGame((s) => s.dialogueNpc);
  const minigame = useGame((s) => s.minigame);
  const hskOpen = useGame((s) => s.hskOpen);
  const nearSign = useGame((s) => s.nearSign);
  const cinematic = useGame((s) => s.cinematic);
  const quality = useGame((s) => s.settings.quality);
  const q = presetOf(quality);
  const showFps = useGame((s) => !!s.settings.showFps) || (typeof location !== 'undefined' && location.search.includes('fps'));
  const [active, setActive] = useState(true);
  useEffect(() => { loadRobot().then(() => setActive(false), () => setActive(false)); }, []);
  const lastUnlock = useRef(0);

  const lock = useCallback(() => {
    const c = canvasHost.current?.querySelector('canvas');
    if (!c || document.pointerLockElement === c) return;
    try {
      const p = c.requestPointerLock() as unknown as Promise<void> | undefined;
      p?.catch?.(() => { /* khung sandbox có thể từ chối: vẫn xoay được bằng kéo chuột */ });
    } catch { /* như trên */ }
  }, []);
  const unlock = useCallback(() => {
    lastUnlock.current = performance.now() + 400; // tự mở khóa: không coi là bấm Esc
    if (document.pointerLockElement) document.exitPointerLock();
  }, []);

  useEffect(() => {
    installKeyboard();
    const onTab = (e: KeyboardEvent) => {
      if (e.code !== 'Tab') return;
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if (typing) return;
      e.preventDefault();
      const down = e.type === 'keydown';
      if (useGame.getState().reveal !== down) useGame.setState({ reveal: down });
    };
    const onBlur = () => { if (useGame.getState().reveal) useGame.setState({ reveal: false }); };
    window.addEventListener('keydown', onTab);
    window.addEventListener('keyup', onTab);
    window.addEventListener('blur', onBlur);
    const onKey = (e: KeyboardEvent) => {
      const g = useGame.getState();
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if (e.code === 'Escape') {
        if (performance.now() - lastUnlock.current < 250) return; // Esc vừa dùng để nhả chuột
        if (g.minigame) { useGame.setState({ minigame: null }); return; }
        if (g.dialogueNpc) { g.closeDialogue(); return; }
        if (g.cinematic) { g.setCinematic(false); return; }
        if (g.started) g.setPaused(!g.paused);
        return;
      }
      if (e.code === 'F3') { e.preventDefault(); g.setSettings({ showFps: !g.settings.showFps }); return; }
      if (typing || !g.started || g.paused || g.minigame) return;
      if (e.code === 'KeyE' && !g.dialogueNpc && g.nearNpc && !g.cinematic && !combatRuntime.fighter.dead) {
        clearKeys();
        unlock();
        g.openDialogue(g.nearNpc);
      } else if (e.code === 'KeyC' && !g.dialogueNpc) {
        g.setCinematic(!g.cinematic);
      }
    };
    const onLockChange = () => {
      const g = useGame.getState();
      if (document.pointerLockElement) return;
      if (performance.now() < lastUnlock.current) return;
      lastUnlock.current = performance.now();
      if (g.started && !g.dialogueNpc && !g.minigame && !g.cinematic && !g.paused) g.setPaused(true);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerlockchange', onLockChange);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keydown', onTab);
      window.removeEventListener('keyup', onTab);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('pointerlockchange', onLockChange);
    };
  }, [unlock]);

  // Tạm dừng hoặc mở hội thoại thì nhả chuột.
  useEffect(() => { if (paused || dialogueNpc || minigame || hskOpen) { clearKeys(); unlock(); } }, [paused, dialogueNpc, minigame, hskOpen, unlock]);

  const npc = NPCS.find((n) => n.id === dialogueNpc);

  return (
    <div className="gameview" ref={canvasHost} onMouseDown={() => { const g = useGame.getState(); if (g.started && !g.paused && !g.dialogueNpc && !g.minigame && !g.hskOpen) lock(); }}>
      <Canvas
        key={quality}
        frameloop={hidden ? 'never' : 'always'}
        shadows={q.shadows ? { type: PCFShadowMap } : false}
        dpr={q.dpr}
        gl={{ antialias: q.antialias, powerPreference: 'high-performance' }}
        camera={{ fov: 55, near: 0.1, far: 900, position: [0, 4, 12] }}
        onCreated={(st) => { const w = window as unknown as Record<string, Record<string, unknown> | undefined>; if (w.__cn) w.__cn.three = st; }}
      >
        <Suspense fallback={null}>
          <World />
          <Player />
          <SkyBird />
          <NpcLayer />
          <InteractionSystem />
          <ReadingSystem />
          <Gatherables />
          <GatherSystem />
          <FarmSystem />
          <Beacon />
          <NoticeBoard />
          <MonsterLayer />
          <CombatSystem />
          <ThirdPersonCamera />
          <CinematicCamera />
          <PerfSystem />
          {q.postfx !== 'none' && <PostFX light={q.postfx === 'light'} ao={q.ao} />}
        </Suspense>
      </Canvas>
      {started && <Hud />}
      {showFps && <FpsMeter />}
      {started && <HskPanel />}
      {started && !cinematic && !dialogueNpc && !minigame && !paused && <CombatHud />}
      {started && !paused && !dialogueNpc && !minigame && !cinematic && nearSign && <ReadCard key={nearSign} zh={nearSign} />}
      {started && !paused && !dialogueNpc && !minigame && !cinematic && <VoiceCommand />}
      {started && minigame === 'shop' && <ShopGame />}
      {started && minigame === 'riddle' && <RiddleGame />}
      {started && minigame === 'pk' && <PkGame />}
      {npc && <DialoguePanel key={npc.id} npc={npc} />}
      {started && paused && <PauseMenu onResume={() => { useGame.getState().setPaused(false); lock(); }} onVoiceTest={onVoiceTest} />}
      {!started && <StartOverlay loading={active} onStart={() => { useGame.getState().start(); lock(); }} />}
    </div>
  );
}
