import { presetOf } from '../settings/quality';
import { Forest } from './Forest';
import { Smithy } from './Smithy';
import { Library } from './Library';
import { Arena } from './Arena';
import { useEffect } from 'react';
import { FloatingIslands } from './FloatingIslands';
import { ChineseBuildings } from './ChineseBuildings';
import { StoneBridges } from './StoneBridges';
import { Market } from './Market';
import { River } from './River';
import { Waterfalls } from './Waterfalls';
import { GiantTrees } from './GiantTrees';
import { Grass, GlowingPlants } from './Vegetation';
import { FloatingLanterns, Fireflies, GlowParticles } from './Particles';
import { Sky, EnvironmentLighting, AtmosphericFog, Clouds, Mountains } from './Atmosphere';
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
      <Mountains />
      <Clouds count={q.clouds} />
      <FloatingIslands />
      <StoneBridges />
      <ChineseBuildings />
      <Market />
      <River />
      <Waterfalls low={low} />
      <GiantTrees low={low} />
      <Forest />
      <Smithy />
      <Library />
      <Arena />
      <Grass count={q.grass} />
      <GlowingPlants count={q.glowPlants} />
      <FloatingLanterns count={q.lanterns} />
      <Fireflies count={q.fireflies} />
      {q.sparkles > 0 && <GlowParticles count={q.sparkles} />}
    </>
  );
}
