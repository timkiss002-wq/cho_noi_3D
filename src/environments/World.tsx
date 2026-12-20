import { presetOf } from '../settings/quality';
import { Forest } from './Forest';
import { ForestFlora } from './ForestFlora';
import { Smithy } from './Smithy';
import { NpcAreas } from './NpcAreas';
import { Library } from './Library';
import { Arena } from './Arena';
import { TrainingGround } from './TrainingGround';
import { useEffect } from 'react';
import { FloatingIslands } from './FloatingIslands';
import { ChineseBuildings } from './ChineseBuildings';
import { StoneBridges } from './StoneBridges';
import { Market } from './Market';
import { River } from './River';
import { Waterfalls } from './Waterfalls';
import { GiantTrees } from './GiantTrees';
import { Bushes, Grass, GlowingPlants, MossRocks } from './Vegetation';
import { FloatingLanterns, Fireflies, GlowParticles } from './Particles';
import { Sky, EnvironmentLighting, AtmosphericFog, Clouds } from './Atmosphere';
import { KarstLandscape } from './Karst';
import { Rain } from './Weather';
import { Treasures } from './Treasures';
import { FarmLive, FarmStatic } from './Farm';
import { SkyIslands } from './SkyIslands';
import { AmbientBirds } from '../mount/AmbientBirds';
import { LightPool } from './LightPool';
import { CoilTorches, FanLeaves, GlowLilies, WakeSpores } from './Undergrowth';
import { CloudSea, DriftingRocks, FloatingIslets, MotherTree, StoneArches } from './Skyland';
import { SkyJellies } from './SkyJellies';
import { ForestShafts, LumenMoths, RootVeins, SkyRays, TreeVeils } from './WorldDetail';
import { DriftSpores, GlowMoss, GlowSteps, HangingVines, LumenBells, LumenFronds } from './Bioluminescence';
import { StaticMerge } from './StaticMerge';
import { rebuildPhysics } from '../physics/current';
import { lockedBridges, selectLevel, useGame } from '../store/gameStore';

/** Ghép toàn bộ tiểu cảnh; mỗi phần là một component riêng, số lượng hạt/cỏ theo mức đồ họa. */
export function World() {
  const q = presetOf(useGame((s) => s.settings.quality));
  const low = q.lite;
  const level = useGame(selectLevel);
  useEffect(() => { rebuildPhysics(lockedBridges(level)); }, [level]);
  return (
    <>
      <Sky />
      <EnvironmentLighting shadows={q.shadows} low={q.shadowMap < 1024} />
      <AtmosphericFog low={low} />
      <KarstLandscape detail={low ? 0.6 : 1} />
      <Clouds count={q.clouds} />
      <Rain count={q.rain} />
      <LightPool count={q.lights} />
      <StaticMerge>
        <FloatingIslands />
        <StoneBridges />
        <ChineseBuildings />
        <Market />
        <GiantTrees low={low} />
        <Forest />
        <ForestFlora ferns={q.ferns} mushrooms={q.mushrooms} low={low} />
        <Smithy />
        <NpcAreas low={low} />
        <Library />
        <Arena />
        <TrainingGround />
        <Treasures />
        <SkyIslands />
        <FarmStatic />
      </StaticMerge>
      <FarmLive low={low} />
      <River />
      <Waterfalls low={low} />
      <Grass count={q.grass} />
      <GlowingPlants count={q.glowPlants} />
      <Bushes count={q.bushes} />
      <MossRocks count={q.rocks} />
      <AmbientBirds count={q.birds} />
      <FloatingLanterns count={q.lanterns} />
      <Fireflies count={q.fireflies} />
      {q.sparkles > 0 && <GlowParticles count={q.sparkles} />}
      <LumenFronds count={q.fronds} />
      <LumenBells count={q.bells} />
      <GlowMoss count={q.moss} />
      <HangingVines perMeter={q.vines} />
      <DriftSpores count={q.spores} />
      {q.steps && <GlowSteps />}
      <TreeVeils perTree={q.veils} />
      <RootVeins />
      <SkyRays count={q.rays} />
      <LumenMoths count={q.moths} />
      <SkyJellies count={q.jellies} />
      <WakeSpores count={q.wake} />
      <GlowLilies on={!low} />
      <ForestShafts count={q.shafts} />
      <FloatingIslets count={q.islets} low={low} />
      <StoneArches low={low} />
      <DriftingRocks count={q.driftRocks} />
      <CloudSea />
      <MotherTree strands={q.motherStrands} />
      <FanLeaves count={q.fans} />
      <CoilTorches count={q.coils} />
    </>
  );
}
