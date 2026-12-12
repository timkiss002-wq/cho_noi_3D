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
  const low = useGame((s) => s.settings.quality === 'low');
  const level = useGame(selectLevel);
  useEffect(() => { rebuildPhysics(lockedBridges(level)); }, [level]);
  return (
    <>
      <Sky />
      <EnvironmentLighting shadows={!low} low={low} />
      <AtmosphericFog low={low} />
      <Mountains />
      <Clouds count={low ? 10 : 22} />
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
      <Grass count={low ? 700 : 2600} />
      <GlowingPlants count={low ? 60 : 160} />
      <FloatingLanterns count={low ? 14 : 36} />
      <Fireflies count={low ? 70 : 220} />
      {!low && <GlowParticles count={120} />}
    </>
  );
}
