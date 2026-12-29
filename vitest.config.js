import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.js';

// テストは日本時間で動かす（学習日は、端末の時間帯にかかわらず日本時間の朝4時区切り。src/dates.ts。勉強ホームの vitest.config.ts と同じ）。
// テストの中の new Date(年, 月, 日, 時) は日本時間の時刻として書いている。ほかの時間帯でも同じ結果になることは tests/jst-day.test.js が確かめる
export default mergeConfig(viteConfig, defineConfig({ test: { env: { TZ: 'Asia/Tokyo' } } }));
