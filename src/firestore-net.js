/**
 * Firestore（記録の保存先）との通信の方式（src/firebase.js で使う）。
 * 勉強ホーム（anki-cards の src/lib/firestoreNet.ts）と同じ中身。変えるときは両方そろえる。
 *
 * iOS・iPadOS・macOS の Safari 26.4〜27.2 には、Firestore からの返事が届いているのに画面に渡されず、
 * 読み込みが10〜30秒止まったり、更新が届かなかったりする不具合がある（fetch の流し読みの不具合。Safari 27.3 で修正。
 * https://github.com/firebase/firebase-js-sdk/issues/9789 ）。利用者の声「ずっと接続できないときがある」（2026-12-31）。
 * この画面では「記録の読み込みに時間がかかっています」として見えていた。
 * そこで Apple の WebKit のときだけ、fetch の流し読みを使わず、XMLHttpRequest で1回ずつ返事を受け取る方式（long polling）にする。
 * 読み取り・書き込みの回数（無料枠）は変わらない。ほかのブラウザ（Android・Windows・Mac の Chrome など）は今までどおり。
 */

/**
 * Apple の WebKit か（iPhone・iPad のブラウザはすべてと、Mac の Safari）。
 * iPad の Safari は既定でパソコン（Macintosh）を名乗るので、Mac の Safari と同じ判定で拾う（Mac の Safari にも同じ不具合がある）。
 */
export function appleWebKit(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent) {
  if (/iPhone|iPad|iPod/.test(ua)) return true;
  return /Macintosh/.test(ua) && /AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg\/|OPR\/|Firefox/.test(ua);
}

/** initializeFirestore の設定に足すもの（useFetchStreams は Firebase の説明には出ていないが、設定として読まれる） */
export function firestoreNet(ua) {
  return appleWebKit(ua) ? { experimentalForceLongPolling: true, useFetchStreams: false } : {};
}
