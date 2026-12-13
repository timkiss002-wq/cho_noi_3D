import { player } from '../characters/playerState';
import { physics } from '../physics/current';
import { groundHeight } from '../physics/world';
import { ISLANDS, NEST } from '../environments/layout';
import { useGame } from '../store/gameStore';
import { playSfx } from '../audio/sfx';
import type { Reply } from '../game/stall';
import { BIRD_NAME, canLand, type BirdCmd, type Flight } from './mount';
import { useMount, type BirdMode } from './mountStore';

const G = ISLANDS.find((i) => i.id === 'G')!;
export const NEST_SPOT = { x: NEST.x, y: G.y + 0.3, z: NEST.z };

/** Trạng thái chim theo khung hình (không qua React). */
export const bird = {
  mode: 'nest' as BirdMode,
  pos: { ...NEST_SPOT },
  heading: -2.2,
  flight: null as Flight | null,
  /** lệnh 快/慢 */
  gear: 1,
  /** lệnh 上/下: nâng tạm thời, hết hạn ở liftUntil (giây, performance.now()/1000) */
  lift: 0,
  liftUntil: 0,
  /** đang tự bay về tổ cùng người cưỡi (lệnh 回家) */
  autopilot: false,
  /** điểm đến khi bay tới người chơi */
  target: { ...NEST_SPOT },
};

const now = () => performance.now() / 1000;
const ground = (x: number, z: number) => groundHeight(x, z, physics.world);

export function setBirdMode(m: BirdMode) {
  bird.mode = m;
  useMount.getState().setMode(m);
}

/** Chỗ chim đáp cạnh người chơi: bên phải 2,4 m, nếu là vực thì thử bên trái/sau lưng. */
function spotBesidePlayer() {
  const h = player.heading;
  const tries = [[Math.cos(h) * -2.4, Math.sin(h) * 2.4], [Math.cos(h) * 2.4, -Math.sin(h) * 2.4], [-Math.sin(h) * 2.6, -Math.cos(h) * 2.6]];
  for (const [dx, dz] of tries) {
    const g = ground(player.pos.x + dx, player.pos.z + dz);
    if (g !== null) return { x: player.pos.x + dx, y: g, z: player.pos.z + dz };
  }
  return { x: player.pos.x, y: player.pos.y, z: player.pos.z };
}

export const nearNest = () => Math.hypot(player.pos.x - NEST.x, player.pos.z - NEST.z) < NEST.r + 3.5;
export const nearBird = () => Math.hypot(player.pos.x - bird.pos.x, player.pos.z - bird.pos.z) < 3.4 && Math.abs(player.pos.y - bird.pos.y) < 2;

export function mountBird(): boolean {
  if (bird.mode !== 'waiting' || !nearBird()) return false;
  bird.flight = { pos: { ...bird.pos }, heading: bird.heading, speed: 0, vy: 0, bank: 0, gear: bird.gear };
  bird.lift = 1; bird.liftUntil = now() + 1.1; // nhún cánh cất lên
  bird.autopilot = false;
  setBirdMode('riding');
  playSfx('flap');
  useGame.getState().meetWord('飞');
  return true;
}

/** Đáp xuống và cho người chơi xuống lưng chim. Trả false nếu bên dưới là vực/quá cao. */
export function dismount(): boolean {
  if (bird.mode !== 'riding' || !bird.flight) return false;
  const g = canLand(bird.flight.pos, ground, 4.5);
  if (g === null) return false;
  bird.pos = { x: bird.flight.pos.x, y: g, z: bird.flight.pos.z };
  bird.heading = bird.flight.heading;
  bird.flight = null;
  bird.autopilot = false;
  setBirdMode('waiting');
  // người chơi bước xuống bên cạnh
  const side = { x: bird.pos.x + Math.cos(bird.heading) * 1.6, z: bird.pos.z - Math.sin(bird.heading) * 1.6 };
  const gs = ground(side.x, side.z);
  if (gs !== null) player.pos.set(side.x, gs, side.z); else player.pos.set(bird.pos.x, g, bird.pos.z);
  player.vy = 0;
  player.grounded = true;
  playSfx('flap');
  return true;
}

/** Thực hiện lệnh nói. Trả lời của chim (chữ Hán + nghĩa) để hiện ở bảng giọng nói. */
export function birdCommand(cmd: BirdCmd): Reply {
  const m = useMount.getState();
  const g = useGame.getState();
  const riding = bird.mode === 'riding';
  if (cmd === 'call' || (cmd === 'fly' && !riding)) {
    if (!m.met && !nearNest()) {
      return { zh: `${BIRD_NAME}不认识你。`, vi: `Tiểu Vân chưa quen bạn. Hãy qua cầu phía đông nam làng tới tổ chim 云巢, đứng cạnh tổ rồi gọi: ${BIRD_NAME}，过来！`, mood: 'confused' };
    }
    if (riding) return { zh: '我们在飞呢！', vi: 'Hai ta đang bay mà! Giữ T nói 下来 để đáp, hoặc nhấn E.', mood: 'happy' };
    const first = !m.met;
    m.meet();
    g.meetWord('过来');
    g.meetWord('鸟');
    playSfx('chirp');
    if (bird.mode === 'waiting' && nearBird()) return { zh: '我在这儿！', vi: 'Tiểu Vân ở ngay đây! Nhấn E để cưỡi.', mood: 'happy' };
    bird.target = spotBesidePlayer();
    setBirdMode('coming');
    return first
      ? { zh: '啾——你好！我是小云。', vi: 'Chíp! Xin chào, mình là Tiểu Vân (小云 Xiǎo Yún). Từ nay ở đâu bạn cũng gọi được: 小云，过来！ Đứng cạnh mình rồi nhấn E để cưỡi.', mood: 'happy' }
      : { zh: '我来了！', vi: 'Mình tới đây! (我来了 wǒ lái le). Đứng cạnh rồi nhấn E để cưỡi.', mood: 'happy' };
  }
  if (cmd === 'home') {
    if (riding) {
      bird.autopilot = true;
      g.meetWord('回家');
      return { zh: '好，我们回家！', vi: 'Được, mình về tổ! (回家 huí jiā). Tới nơi sẽ tự đáp.', mood: 'happy' };
    }
    if (bird.mode === 'nest') return { zh: '我在家呢。', vi: 'Tiểu Vân đang ở tổ rồi.', mood: 'asking' };
    setBirdMode('home');
    g.meetWord('回家');
    return { zh: '再见！', vi: 'Tạm biệt! Tiểu Vân bay về tổ.', mood: 'happy' };
  }
  if (!riding) return { zh: '先骑上来吧！', vi: 'Hãy cưỡi lên trước đã (đứng cạnh Tiểu Vân, nhấn E).', mood: 'asking' };
  switch (cmd) {
    case 'fly': bird.lift = 1; bird.liftUntil = now() + 1.2; return { zh: '飞！', vi: 'Bay! (飞 fēi)', mood: 'happy' };
    case 'fast': bird.gear = Math.min(1.6, bird.gear + 0.3); return { zh: '好，快一点！', vi: `Nhanh hơn! (快 kuài) · tốc độ ×${bird.gear.toFixed(1)}`, mood: 'happy' };
    case 'slow': bird.gear = Math.max(0.5, bird.gear - 0.3); return { zh: '好，慢一点。', vi: `Chậm lại. (慢 màn) · tốc độ ×${bird.gear.toFixed(1)}`, mood: 'happy' };
    case 'up': bird.lift = 1; bird.liftUntil = now() + 1.8; return { zh: '上去！', vi: 'Bay lên! (上 shàng)', mood: 'happy' };
    case 'down': bird.lift = -1; bird.liftUntil = now() + 1.8; return { zh: '下去！', vi: 'Hạ thấp! (下 xià)', mood: 'happy' };
    case 'land':
      if (dismount()) return { zh: '到了！', vi: 'Tới nơi rồi! (到了 dào le)', mood: 'happy' };
      bird.lift = -1; bird.liftUntil = now() + 2.5;
      return { zh: '下面没有地方。', vi: 'Bên dưới không có chỗ đáp. Tiểu Vân hạ thấp dần — bay tới trên một hòn đảo rồi nói lại 下来.', mood: 'confused' };
    default: return { zh: '啾？', vi: 'Tiểu Vân không hiểu.', mood: 'confused' };
  }
}
