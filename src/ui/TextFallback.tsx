import { useState } from 'react';

export function TextFallback({ onSubmit, placeholder }: { onSubmit: (t: string) => void; placeholder?: string }) {
  const [v, setV] = useState('');
  return (
    <form
      className="typebox"
      onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onSubmit(v.trim()); setV(''); } }}
    >
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder ?? 'Gõ chữ Hán, ví dụ 我要两个包子'} lang="zh-CN" />
      <button type="submit">Gửi</button>
    </form>
  );
}
