import { describe, it, expect } from 'vitest';
import { decideVoice } from './command';
import type { ItemDef } from '../nlu/matcher';
import type { GatherDef } from '../nlu/gather';
import itemsJson from '../data/items.json';
import gathersJson from '../data/gatherables.json';

const items = itemsJson as ItemDef[];
const gathers = gathersJson as GatherDef[];
const at = (spotId: string | null) => ({ spotId, sign: null });

describe('giữ T ngoài hội thoại', () => {
  it('đứng cạnh cỏ, nói 草 → hái', () => {
    expect(decideVoice(['草'], at('cao'), items, gathers).action).toEqual({ kind: 'pick', id: 'cao' });
  });
  it('một phương án sau đúng vẫn hái', () => {
    expect(decideVoice(['花', '黄色的草药'], at('huangcaoyao'), items, gathers).action).toEqual({ kind: 'pick', id: 'huangcaoyao' });
  });
  it('nói thiếu → partial; nói nhầm cây → wrong', () => {
    expect(decideVoice(['草药'], at('huangcaoyao'), items, gathers).action).toEqual({ kind: 'partial', id: 'huangcaoyao' });
    expect(decideVoice(['草'], at('lanhua'), items, gathers).action).toEqual({ kind: 'wrong', said: 'cao', here: 'lanhua' });
  });
  it('ăn và hỏi nghĩa ở đâu cũng được', () => {
    expect(decideVoice(['我要吃包子'], at('cao'), items, gathers).action).toEqual({ kind: 'eat', itemId: 'baozi' });
    expect(decideVoice(['这个汉字是什么意思'], at(null), items, gathers).action).toEqual({ kind: 'meaning', itemId: null });
  });
  it('không có cây gần mà nói tên cây → help', () => {
    expect(decideVoice(['草'], at(null), items, gathers).action.kind).toBe('help');
  });
});
