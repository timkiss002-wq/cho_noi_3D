import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  assetsInclude: ['**/*.glb'],
  build: {
    // Tách thư viện và dữ liệu HSK thành các tệp riêng: tải song song, trình duyệt giữ cache khi chỉ mã game thay đổi.
    chunkSizeWarningLimit: 1500,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 30 },
            { name: 'r3f', test: /node_modules[\\/](@react-three|postprocessing|three-stdlib|camera-controls|maath|troika|@monogrid|meshline|stats)/, priority: 20 },
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler|zustand|use-sync-external-store|its-fine|react-reconciler)[\\/]/, priority: 20 },
            { name: 'pinyin', test: /node_modules[\\/]pinyin-pro/, priority: 20 },
            { name: 'hsk-data', test: /src[\\/]data[\\/](hsk|hsk2)[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
  test: { environment: 'node' },
});
