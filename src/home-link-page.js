// 「ホームへ戻る」（a.home）に、両サイト共通の動きを付ける（src/home-link.ts。勉強ホームの src/lib/homeLink.ts と一字一句同じ。2026-12-31）。
// 1つ前の履歴が勉強ホームなら「戻る」（ブラウザが残しておいたホームが出るので速い）、そうでなければ勉強ホームを開く
import { wireHomeLinks } from './home-link.ts';

wireHomeLinks();
