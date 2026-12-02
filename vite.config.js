import { defineConfig } from 'vite';

// GitHub Pages ではリポジトリ名のサブパス（/kyotsu-kakomon/）で配信されるため、相対パスで出力する
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1500 },
});
