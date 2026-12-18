import { describe, expect, it } from 'vitest';
import { assistFor } from './assist';

describe('giảm dần tiếng Việt', () => {
  it('theo cấp HSK đang học', () => {
    expect(assistFor(1)).toMatchObject({ vi: true, pinyin: true });
    expect(assistFor(3)).toMatchObject({ vi: false, pinyin: true });
    expect(assistFor(4)).toMatchObject({ vi: false, pinyin: false });
    expect(assistFor(5, true)).toMatchObject({ vi: true, pinyin: true });
  });
});
