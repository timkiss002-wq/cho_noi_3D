import { useState } from 'react';
import { GameView } from './scenes/GameView';
import { VoiceTest } from './pages/VoiceTest';
import { useGame } from './store/gameStore';

type Page = 'world' | 'voice';

export default function App() {
  const [page, setPage] = useState<Page>(() => (location.hash === '#thu-giong' ? 'voice' : 'world'));
  const go = (p: Page) => { setPage(p); history.replaceState(null, '', p === 'voice' ? '#thu-giong' : '#lang'); };
  return (
    <>
      {/* Giữ thế giới 3D luôn gắn (chỉ ẩn) để không phải tải lại khi quay về */}
      <div style={{ display: page === 'world' ? 'block' : 'none' }}>
        <GameView onVoiceTest={() => go('voice')} hidden={page !== 'world'} />
      </div>
      {page === 'voice' && (
        <div className="app">
          <header>
            <h1>Chợ Nói <span lang="zh-CN">说话市场</span></h1>
            <nav><button onClick={() => { go('world'); useGame.getState().setPaused(true); }}>← Về làng</button></nav>
          </header>
          <main><VoiceTest /></main>
        </div>
      )}
    </>
  );
}
