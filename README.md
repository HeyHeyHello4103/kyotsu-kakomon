# 共通テスト過去問演習

共通テスト・センター試験の過去問を、問題冊子の画面とマークの欄で解くサイトです。登録した人だけが使えます。
もとは Claude のアーティファクト「共通テスト過去問演習」で、それをサイトにしたものです。

- 物理・化学・生物・国語・英語。2022〜2026年は時間を測って通しで、2021年以前は設問別（国語・英語は大問別）に解く（生物は2015年から）
- 地理（地理B・地理総合，地理探究）。共通テスト2021〜2026年の12回をすべて設問別で解く
- 冊子にペンで書き込める。書き込みも記録も、どの端末からでも続きから
- 答え合わせのあと、判断の根拠ごとに ○× を付ける。間違えた問は解き直しの予定に入り、似た問を「類題で復習」で出す（答えが違った問を、根拠だけ怪しかった問より優先）
- 表示はライト（はじめ）・ダーク・端末に合わせる から選べる（アカウントの窓）
- ログインと利用者の名簿は [暗記カード](https://github.com/HeyHeyHello4103/anki-cards) と共通（同じ Firebase プロジェクト）。友人は招待コードで自分で登録できる

公開までの準備は [docs/SETUP.md](docs/SETUP.md) を見てください。

## 問題データの守り方

リポジトリは公開（Public）ですが、問題冊子の画像と問題データ（`public/enc/`）は **暗号化** してあり、そのままでは開けません（別のサイトに置いた音声も同じ鍵で暗号化してあります）。

- 暗号は AES-256-GCM。開くための鍵は Firestore の `catalog/kakomon` にあり、**利用者として登録した人だけ** が読めます
- ログインして登録が確かめられたら鍵を読み、ブラウザの中で復号して表示します
- 鍵は、管理者がサイトにはじめてログインしたときに1回だけ入れます。あとから「アカウント → 問題データの鍵」で確認できます
- 暗号化する前のファイル（`raw/`）と鍵のファイル（`.kakomon-key`）は `.gitignore` に入れてあり、リポジトリには入りません

## 構成

| 役割 | 使っているもの |
|---|---|
| 画面 | HTML・CSS・JavaScript（アーティファクトの作りのまま）を Vite でまとめる |
| 公開 | GitHub Pages（`main` に push すると GitHub Actions で自動公開） |
| ログイン | Firebase Authentication（Google・メール/パスワード）。暗記カードと同じプロジェクト |
| 記録 | Cloud Firestore。アクセス制御は暗記カードの `firestore.rules` |

| ファイル | 中身 |
|---|---|
| `src/app.js` | 本体（アーティファクトから移したもの）。冒頭にデータの形の説明 |
| `src/main.js` | 起動：ログイン → 利用登録の確認 → 鍵 → 本体 |
| `src/gate.js` | ログイン・メールの確認・招待コードでの登録・鍵の登録の画面 |
| `src/invite.js` | 招待コード（作る・止める・使って登録する） |
| `src/store.js` | 記録の保存先（Firestore）。記録の書き出し・取り込み |
| `src/account.js` | 右上の「アカウント」の窓 |
| `src/crypto.js` | 暗号化した問題データを読み込んで復号する |
| `src/data-sites.js` | 別のサイトに置いた重いデータ（今は英語リスニングの音声）の置き場 |
| `tools/encrypt.mjs` | 問題データを暗号化して `public/enc/` に置く（別のサイトに置くものは、そのリポジトリへ） |

## 重いデータは別のサイトに置く

GitHub Pages は1つのサイトが 1GB までです。そこで、大きなデータは別のリポジトリ（別のサイト）に置き、本体の画面からそのサイトのファイルを読みます。見た目と使い方は1つのサイトのままです。

| データ | 置き場 | サイトでの場所 |
|---|---|---|
| 英語リスニングの音声（`audio/`） | [kyotsu-kakomon-data](https://github.com/HeyHeyHello4103/kyotsu-kakomon-data) | `/kyotsu-kakomon-data/enc/audio/<回>.mp3.bin` |

- どのサイトも `heyheyhello4103.github.io` の下（本体と同じオリジン）なので、ログイン・端末に残る記録・書き込みはそのまま共通です
- どれをどのサイトから読むかは `src/data-sites.js` に書きます。`npm run dev`・`npm run preview` では、`vite.config.js` が同じパス（`/kyotsu-kakomon-data/…`）を本体の隣のフォルダのクローンから出します（場所は環境変数 `KAKOMON_DATA_ROOT` でも変えられる）
- 置き場のリポジトリは、`enc/` を GitHub Actions で公開するだけです（Settings → Pages の Source は GitHub Actions）
- 置き場を足すときは、リポジトリを作って同じように公開し、`src/data-sites.js` に1行足します。**置き場のサイトが公開されてから**、本体の変更をマージします（先にマージすると、その間そのデータが読めません）

Firestore のデータの置き方（`users/{uid}` の下は本人だけが読み書きでき、管理者は読むだけ）：

| パス | 中身 |
|---|---|
| `catalog/kakomon` | 問題データの鍵（利用者は読むだけ、書くのは管理者） |
| `invites/{コード}` | 招待コード（管理者だけ）。持っている人は `members/{自分}` を利用者として作れる |
| `users/{uid}/kakomon_q/{回}` | 設問ごとの記録を回ごとに1つにまとめたもの |
| `users/{uid}/kakomon_t/{回}` | 通し演習の結果 |
| `users/{uid}/kakomon_dr/{回}` | 通し演習の途中 |
| `users/{uid}/kakomon_ink/{キー}` | 冊子への書き込み |

記録を回ごとにまとめているのは、開くたびの読み取りを「解いた問の数」ではなく「回の数（最大170）」で済ませるためです（無料の Spark プランは読み取りが1日5万回まで）。

## 問題を足す・直すとき

問題データ（`data/q.json`・`data/rev*.json`・`data/kk/*.json`）と冊子の画像（`img/`）は、アーティファクトと同じ並びのフォルダから暗号化します。

化学の旧課程（2024年以前）の熱化学は、`data/dh.json` に「新課程の書き方での読み替え」（設問id → 冊子の式と ΔH の式・用語の読み替え・答えの対応・旧課程の形式の印）を入れて、問の見出しの下に出します。冊子の画像と正解は旧課程のままです。

```bash
# 1. 鍵を用意する（サイトの「アカウント → 問題データの鍵」に出る44文字）
echo '鍵' > .kakomon-key        # .gitignore 済み。または環境変数 KAKOMON_KEY

# 2. raw/ にアーティファクトと同じ並びでファイルを置く（raw/data/q.json、raw/img/c2024m.webp …）

# 3. 暗号化（変わったファイルだけが書き換わる。消したファイルも反映するなら --prune）
npm run encrypt -- raw --prune

# 4. public/enc/ をコミットして push
```

音声（`raw/audio/`）は本体ではなく置き場のリポジトリに書きます。本体の隣のフォルダに `kyotsu-kakomon-data` をクローンしておくと、`npm run encrypt` がその `enc/audio/` に書きます（別の場所なら環境変数 `KAKOMON_DATA_ROOT` に、クローンを入れたフォルダを書く）。そちらもコミットして push します。`--prune` は本体の `public/enc/` だけを片付け、置き場のファイルは消しません。

同じ中身なら何度暗号化しても同じ結果になるので、変わったファイルだけが Git の差分に出ます。
科目を足すときは、`index.html` の科目のボタンと `src/app.js` の科目の扱いも直します。

## 開発

```bash
npm ci
npm test          # 暗号化・記録の置き方のテスト
npm run build     # 本番ビルド
```

Firebase のエミュレーターで動かす場合（ルールは暗記カードの `firestore.rules`）：

```bash
npx firebase-tools emulators:start --only auth,firestore --project demo-anki
VITE_USE_EMULATOR=1 npm run dev
```
