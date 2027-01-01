/*
  共通テスト過去問演習の本体（もとは Claude のアーティファクト）。
  startApp(env) で動き出す。env は src/main.js が用意する：
    env.fetchPlain(パス, 設定) … 暗号化した問題データを復号して返す（fetch と同じ使い方）
    env.db                     … 記録の保存先（collection/doc/get/set/delete/onSnapshot）
    env.lsPrefix               … この端末に保存するときのキーの頭

  共通テスト過去問演習（物理・化学）
  ・通し演習：2022〜2026年の共通テスト（本試・追試）は、60分で1回分を通して解く。得点表には大問ごとの得点を出す。
  ・設問別：2021年以前（共通テスト第1・第2日程、センター試験 2002〜2020年）を1問ずつ解く。分野と種類（知識・計算・考察。理科・社会だけ）で絞り込める（どちらも「すべて ▾」の窓で複数選べる）。
  ・通しの回も設問別・大問別で解ける（2026-12-09 から。ユーザーの希望）：1問ずつ解く科目（物理・化学・生物・日本史・公共，倫理）の通しの回には qd:1（isD）、
    大問ずつ解く科目（国語・英語・リスニング・数学・情報・公共，政治・経済）の通しの回には bd:1（isB）。通し演習はそのまま残り、記録も別
    （通しは t・dr、設問別・大問別は q。書き込みのキーも t-… と q-…・b-… で分かれる）。問ごとの最新の結果は、通しと設問別・大問別の新しい方（latestOf）。
    一覧の設問別・大問別の表も、通しで解いた結果を入れて数える（2026-12-22 から。友人の声「進捗統合してもよくないすか」。）。
    逆に、通しの表でまだ通しで解いていない大問は、設問別・大問別で解き終えていればその点を「大問別 12/29」と付けて出し、合計にも入れる
    （2026-12-29 から。友人の声「国語2026設問別でやったんやけど通しの方に反映されてない」、尾田さんがカードで案Aを選んだ。drillSc。表に出すだけで通しの結果 t は作らない）。
    通しを採点すると、各問の結果を設問別・大問別の記録（q）にも写す（2026-12-22 から。友人の声「通しって解きなおし演習に入らなくないすか」。copyAtt、決まりは src/redo.js の applyTimed）。
    点を落とした問は設問別と同じく解き直しに入り、合っていた問も設問別で開いて「前回の結果を見る」から根拠の○×を付けられる。通しの得点（t）は変えない。
    公開より前に採点した通しも、開いたときに一度だけ写す（backfillAtt。尾田さんがカードで選んだ）。写した通しには cp を付ける。
    通しの結果を消すと、その通しから写した分も外して写す前に戻す（2026-12-28 から。undoAtt、決まりは src/redo.js の undoTimed。写す前の控えは通しの結果の bk）。
    通しの回の判断の根拠は data/kk にある回だけ（情報・公共，政治・経済・地理、2026-12-11 から化学・物理・生物、2026-12-17 から日本史、2026-12-18 から国語の漢文も、2026-12-21 から公共，倫理の倫理（第3〜6問）と英語（リーディング）と国語の現代文と数学ⅠA・数学ⅡB／ⅡBC（どちらも2022〜2026年の本試・追試と試作問題）と旧課程の倫理（2012〜2025年の本試・追試）も（国語は古文・漢文とあわせて全大問）。ほかの科目は順に足す。ないと「準備中」と出る）。
  問題：data/q.json（サイトでは public/enc/data/q.json.bin に暗号化して置き、env.fetchPlain で復号して読む）（exams：回・大問・ページ・正解と配点、qs：設問ごとの位置・解答番号・分野）。
        問題冊子のページ画像は img/<回>.webp に1回分をつなげて入れ、pages の [位置, 長さ, 縦横比] で切り出す。
        pages の4つ目に文字があるページは img/<回>_<文字>.webp から切り出す（国語の現代文は "g"。開いた冊子に要るファイルだけ読む）。
        回に ext（{文字: 拡張子}、文字なしは ""）があればその形式のファイル（国語の現代文・英語は avif）。
  種類：data/ty.json（設問id → ["k","c","t"] のどれか。k 知識・c 計算・t 考察、先頭が主。理科・社会の全問。2026-12-26 尾田さんの希望）。
        根拠（data/kk）と目安のメモ（data/tm.json）から付けた。絞り込みの選んだ種類は ktx:tyf:<科目> に覚える（分野の ktx:filt:<科目> と同じ）。
  保存：env.db のコレクション q（設問ごとのマーク・結果・解き直し予定・メモ）、t（通し演習の結果）、dr（通し演習の途中）、ink（書き込み）。
        env.db は src/store.js（Firestore。q・t・dr は回ごとに1ドキュメントにまとめる）。
        db が使えないときはこの端末（localStorage、ログインした人ごとに env.lsPrefix で分ける）に保存し、使えるようになったらアカウントへ移す。
  AIに渡す学習記録：記録の画面のボタンで、全科目の記録（通しの得点・設問別で解いた回・分野ごとの正答率・根拠の○×・解き直しの残り）を
        ほかのAIに貼れる Markdown にする（集めるのは reportModel、文章にするのは src/report.js。2026-12-09 ユーザーの希望）。
  データの取り込み：答え合わせ（通しは採点）のあとのボタンで、冊子のページに書き込みを重ねた画像と、答え・根拠の○×などの文をほかのAIに渡す
        （文と画像に出すページは src/ai-pack.js、画像は aiPage、窓は aiPkOpen。端末の中で作るだけで送らない。2026-12-29 尾田さんの希望）。
  採点：計算は src/score.js（通し・設問別・大問別・色分けで同じ関数）。大学入試センター公表の正解・配点。部分点・順不同・全部正解の場合のみの注も反映。
        配点の注（noteOf。「③なら2点」「〜の組合せも正解」など）と、設問別・大問別の「これまで」の得点は、答え合わせ（通しは採点）が済むまで出さない
        （部分点の決まりや前回の部分点が答えのヒントになるため。2026-12-10 ユーザーの希望）。
  類題で復習（物理・化学）：data/rev.json（化学）と data/rev_p.json（物理）。設問id → 同じテーマ・同じ考え方の類題の設問id、近い順に最大6つ。類題は2021年以前の設問別の回だけ。
        2つは読み込んだあと1つにまとめる（id の頭の c・p で科目が分かれる）。印を付けるのは今選んでいる科目の間違いだけ。
        間違えた設問（通し・設問別を合わせた最新の結果。latestOf）ごとに、類題がある大問へ近い順に 3・2・2・1・1・1 点を足す。
        答えが違った問（×）は1問として、根拠だけが怪しかった問（△）は半分（点も半分、問の数も 0.5）として数える。
        間違いの数が 2 以上・4 点以上になった大問で、間違いと似ている設問に「復習」の印を付ける。点数は画面に出さない。
        （△だけなら4問以上つながらないと印が付かない。×が先に復習に上がるようにするため）
        類題で復習の並びは、つながる×の数 → 間違いの数 → 問の順。どの間違いの類題かの表示も×を先に、△には「（△）」を付ける。
        印の付いた設問を、つながる間違いのうちいちばん新しい日以降に解くと、その設問の印は消える。
  判断の根拠（物理・化学の設問別）：data/kk/<回のid>.json（設問id → { g:[根拠…], p:要点 }）。答え合わせのあと根拠ごとに ○（同じ根拠で判断できた）・×（できなかった・怪しかった）をつける。
        記録は q の各問の ox（根拠の番号 → "o"/"x"。以前の "t"＝△ は読み込み時に "x" とみなす）。×がある問（△）も解き直しに入れ（2026-12-09 から）、類題で復習の点数では半分の間違いとして数える。
  解き直しの予定（q の各問の rs）：答えが違うか、根拠に×が1つでもあれば3日後から。答えも根拠も全部○になると外れる（根拠の○×を押すたびに決め直す）。決まりは src/redo.js（2026-12-09 から△も残すようにした）。
        復習の続き：復習の画面の「今日の解き直し」「類題で復習」から開いた問は、前・次の問で復習の問だけを回をまたいで順に出す（S.run）。
        大問別の解き直しは解き直しの問だけ（2026-12-23 尾田さんの希望）：大問の一部の問が解き直しに入っていれば、白紙で開いたときにその問だけを出し、
        回数を進めて解き直すのも答え合わせもその問だけ（ほかの問の記録はそのまま）。「大問ぜんぶ解く」で全部にも切り替えられる。決まりは src/redo.js の redoOnly・redoLeft・lastTry。
        答え合わせ済みの問・大問を開いたとき：どこから開いても、前回のマーク・結果・書き込みを隠した白紙で出す（s.fresh。2026-12-12 から。ユーザーの希望。
        それまでは「白紙から解き直す／前回の結果を見る」を毎回選ぶ画面だった）。開いただけでは記録は変えない。最初にマークするか書き込んだとき（freshStart）に
        解き直しを始め（回数を進め、前回の書き込みは「今のキー~前回の回数」へしまう）、それまでは欄の上の「前回の結果を見る」で前回を出せる。
        解き直して正解した問：一度解き直しに入り、解き直して答えも根拠も全部○になって外れた問を、復習の画面のいちばん下に新しく正解した順で出す
        （2026-12-10 ユーザーの希望）。解き直しに入ったことは q の各問の wr に残す（決まりは src/redo.js の clearedRedo）。ここから開いた問は、この一覧の中で前・次に進む。
        初回の結果：q の各問の f（はじめて答え合わせしたときの { d, got, max }。解き直しでは変えない）。記録の画面の「初回で正解」と、
        分野ごとの正答率・回ごとの進み具合に使う（firstOf。はじめは初回の結果で数え、「正答率の数え方」で最新の結果に切り替えられる。2026-12-14 利用者の声）。
        設問全体の印：○＝正解で根拠も全部○、△＝正解だが根拠が怪しい（×あり）、×＝答えが違う。
        開いた問の上に、その回の問を大問ごとに色で並べる：緑（○）＝正解で根拠も全部○、黄（△）＝正解だが根拠が怪しい、藍（×）＝答えが違う、点線＝途中。
  英語（科目 eigo、回の id は e<年><m|s>。センター試験は筆記、共通テストはリーディング）：国語と同じく 2021年以前は大問別（mode "b"）、2022〜2026年は大問ごとに時間を測る（mode "t"・per:1）。
        冊子は横書きなので物理・化学と同じく縦に並べる。一覧の列は 第1問〜第8問（dcol）。設問の見出しは q.lab（A 問1 など）・q.sl（短い形）があればそれを使う。類題は data/rev_e.json。
  国語（現代文・古文・漢文。科目 koku、回の id は k<年><m|s>）：
        大問の名前 dai[].nm は 評論・小説・実用文（2025年から第3問）・古文・漢文。一覧の列は nm ごと（その回に無い列は空き）。
        冊子の画像は古文・漢文のページの後ろに現代文のページを足した並び（ページ番号＝書き込みのキーを変えないため）。表示の順は dai[].pages の順。
        2021年以前（mode "b"）は大問別。大問を開いて全設問をマーク→「答え合わせ」で大問ごとまとめて採点→設問ごとに判断の根拠の○×。
        記録は物理・化学の設問別と同じ形で、設問ごとに q に入れる（問1(ア)(イ)(ウ)などは別々の設問。q.s が (ア) などの小見出し）。書き込みのキーは b-<回>-<大問>。
        2022〜2026年（mode "t"、per:1）は時間配分の練習用。大問を1つずつ時間を測って解く（大問ごとの目安 dai[].min 分）。通しには根拠なし（大問別で解くと data/kk の根拠が出る。2026-12-18 時点は漢文だけ）。
        結果は t、途中は dr に大問1つ分の範囲（dais）で入れる。書き込みのキーは t-<回>-<大問>。
        類題は data/rev_k.json（設問id → 類題の設問id）。冊子は縦書きなので、設問の印はページの上端、その列の位置（q.x）に出す。
  生物（科目 bio、回の id は b<年><m|s>。2015〜2026年の「生物」）：化学と同じく 2021年以前は設問別（mode "d"、判断の根拠つき）、2022〜2026年は通し演習（mode "t"）。
        センター試験（2015〜2020年）は大問ごとに解答番号が1から（restart）、第6問・第7問はどちらか1問を選ぶ（sel）。
        共通テストのマークシートの a〜d を使う回は ab:1（マークの欄に a〜d も出す）。類題は data/rev_b.json。分野の id は b- で始まる。
        冊子の画像はほかの科目と同じく img/<回>.webp（暗号化して public/enc/img/）。もとは「表示テスト（共通テスト過去問演習・生物）」のアセット。
  地理（科目 chiri、回の id は g<年><m|s>。2015〜2024年は地理B（2020年まではセンター試験）、2025年から地理総合，地理探究）：24回をすべて設問別で解ける。
        2022〜2026年の10回はほかの科目と同じく通し（mode "t"、60分）もあり、qd:1 で設問別でも解ける（2026-12-09 ユーザーの希望。通しは過去5年分）。
        資料の小窓は設問別のときだけ出す（通しは本番と同じく冊子だけ）。
        センター試験の回（2015〜2020年）は解答番号が1回分で通し（restart なし）。2015年の「各2点で順序を問わない」2つの解答番号は groups の set。
        形は物理・化学の設問別と同じ（記録・判断の根拠・類題）。
        判断の根拠は data/kk/g*.json（g：根拠、p：要点＝必要な知識）。類題は data/rev_g.json（地理の24回の中で、別の回の問）。
        資料：いくつかの問で使う図・表を、動かせる小窓（たためる）に切り出して出す。位置は src/shiryo.js（2021〜2026年）。
              ほかの図・表やセンター試験の回は「切り取る」で各自が足せる（この端末だけに ktx:sz:<回>-<大問> で保存）。
              小窓の「拡大」か図を押すと、画面いっぱいに出して2本指・ホイールで部分的に拡大できる（src/zoom.js）。
        数表：数学の冊子についている正規分布表・三角比の表・常用対数表・平方根の表を、原子量と同じく道具の列の下に出す。
              数学はどの回にも4つすべて出す（冊子についている表が先。値と記録は src/suhyo.js）。表示のオン・オフは ktx:nt、選んだ表は ktx:ntk（ⅠA・ⅡBC ごと）、大きさは ktx:ntz。
  日本史（科目 nihon、回の id は h<年><m|s>。2015〜2024年は日本史B、2025年から歴史総合，日本史探究）：物理・化学と同じく、2021年以前は設問別（mode "d"、判断の根拠つき）、
        2022〜2026年は通し演習（mode "t"、60分）。解答番号は1回分で通し（restart なし）。分野の id は h- で始まる（時代ごと＋歴史総合・資料の読み取り）。
        判断の根拠は data/kk/h*.json。類題は data/rev_h.json（2021年以前の設問別の回の問）。
  倫理（科目 rinri）・政治・経済（科目 seikei）：回の id は 倫理 r<年><m|s>・政治・経済 s<年><m|s>（2012〜2025年。2020年まではセンター試験、2025年は旧課程）、
        公共，倫理 u<年><m|s>・公共，政治・経済 v<年><m|s>（2025〜2026年）。旧「倫理，政治・経済」は単独の倫理・政経の大問の抜き出しなので入れていない。
        通し（mode "t"、60分）は現行課程の「公共，倫理」「公共，政治・経済」（u・v、2025〜2026年）だけ。旧課程の倫理・政治・経済（r・s、2012〜2025年）はすべて設問別（mode "d"）。
        （r・s の 2022〜2025年は最初は通しだったが、ユーザーの希望で 2026-12-09 に設問別にした。そのとき付けた通しの記録は消さず、通しの履歴から開ける。）
        解答番号は1回分で通し。分野・類題はまだない（fields は空）。
        判断の根拠は data/kk/<回>.json。いまあるのは政治・経済の設問別 2012〜2025年（2026-12-18 から全回）と倫理の設問別 2012〜2025年（2026-12-21 から全回）と、公共，政治・経済・公共，倫理の通し 2025〜2026年（本試・追試）。
        根拠のある通しの回（v）には情報と同じく bd:1 を付け、大問別（根拠つき）でも解けるようにしている（isB）。
        「両方正解で3点」は groups（p:3）。「1なら4、2なら3」のような組合せの正解は groups の alts（全部満点）。2つ正解のある解答番号は a に "1|2"。
  英語リスニング（科目 listen、回の id は l<年><m|s>）：音声は audio/<回>.mp3（暗号化して、本体ではなく別のリポジトリ kyotsu-kakomon-data の enc/audio/ に置き、そのサイトから読む。src/data-sites.js）。回の au:1 で音声あり。
    2021年以前は大問別（mode "b"）で、大問の at:[始め, 終わり]（秒）の部分だけ流す。2022年以降は通し（mode "t"）で最初から流す。判断の根拠はまだない（放送文がないため）。
    2022年以降の通しの回も bd:1 で大問別に解ける。その at は音声の無音の並び（大問の終わりの長い間 → 約5秒の案内 → 約1.6秒の間）から出した（2021年の at と0.05秒以内で一致することを確かめた）。
  数学（科目 math1＝数学ⅠA、回の id は x<年><m|s|p>／math2＝数学ⅡB・ⅡBC、y…）と情報（科目 joho、回の id は j<年><m|s|p>）：
        p は 2025年の試作問題（ses "試作問題"）。回に kana:1 があり、解答番号は空欄の片仮名（rows の k は「大問-何番目の空欄」、ア＝1。keyLabel で片仮名にする）。
        マークの記号は回の mk（数学は −・±・0〜9、ⅡBなどは a〜d も。情報は 0〜9・a〜f）。記録の "-" はマイナス。
        設問（qs）は正解表の1行＝点の単位（アイ・ウエオ…。q.s が空欄、q.lab・q.sl が見出し）。いくつかの空欄で1つの点は groups（全部正解で p 点）。
        「順序を問わない」は order、「各n点で順序を問わない」は set、「＊の空欄が全部正解のときのみ」は req（解答番号の並び）、別解は alts、
        「一方だけ正解なら1点」は one。選択問題は sel（大問の番号）と seln（数える問の数。数学は 3問から2問・4問から3問）。
        数学は2021年以前が大問別（mode "b"、判断の根拠つき）、2022〜2026年と試作問題は通し（mode "t"。数学ⅠA 70分（センター試験は60分）、ⅡB 60分、ⅡBC 70分）。
        情報は通し（mode "t"）で、bd:1 があるので大問別（判断の根拠つき）でも解ける（isB）。冊子に空欄の枠があるので、設問の印は冊子に重ねない。
        分野の id は数学ⅠAが ma-、ⅡBCが mb-、情報が jo-。類題は data/rev_x.json・rev_y.json・rev_j.json。
*/
import { itemsOf, okv, keyState, grade, scoreOf, linked, liftRec } from "./score.js";
import { nextRedo, effRedo, wasRedo, didRedo, clearedRedo, firstResult, noteFirst, RS_DAYS, busyRec, applyTimed, markTimedMiss, drillHist, redoOnly, redoLeft, lastTry, snapTimed, timedLive, undoTimed } from "./redo.js";
import { SHIRYO } from "./shiryo.js";
import { openZoom, cropBox } from "./zoom.js";
import { NORM, TRIG, LOG, SQRT, SUHYO_NAME, SUHYO_SHORT, suhyoFor } from "./suhyo.js";
import { openTeisei, setupTeisei } from "./teisei.js";
import { mcBtnHtml } from "./mcard.js";
import { spectating } from "./spectate.js";
import { splitRec, splitPlan, histText } from "./split.js";
import { PENCIL_KEY, FINGER_KEY, fingerScrolls, canDraw, penStillDown, readFlag, saveFlag } from "./pen.js";
import { PEN_COLOR, strokePath } from "./ink-core.ts";
import { buildReport } from "./report.js";
import { packText, pickPages, fileStem } from "./ai-pack.js";
import { buildHomeSum } from "./home-sum.js";
import { kvSplit, kvShow, inkRight } from "./kv.js";
import { inkFits } from "./ink-size.js";
import { BASE_NONE, joinInk, joinVer, mergeInk, minusInk } from "./ink-keep.js";
import { addDays } from "./dates.ts";
import { studyDay, readTodayKy, todayRows, fmtMins, pickSum, kyotsuBrowse, kyotsuEntry, kyYearGroups, kyCatGroups, yearState, pickText, minsDigits, minsOk, todayAdd, todaySetMins, todayRemove, readOffer, kyOfferRows, kyOfferQuota, todayDecide, kyOwnRows, todayDecideKy, readKyOffer, kyOwnState } from "./today.js";

export function startApp(env){
  "use strict";
  var $ = function(id){ return document.getElementById(id); };
  var PEN = PEN_COLOR;          /* ペンの色は勉強ホームの過去問セットと同じ（src/ink-core.ts） */
  var WIDTH = { k:5, r:5, b:5, y:40 };
  var PW = 2000;                 /* 書き込みの座標は、ページの幅を 2000 とした値 */
  var DIG = ["1","2","3","4","5","6","7","8","9","0"];
  var DIGX = DIG.concat(["a","b","c","d"]);   /* 共通テストのマークシートの a〜d（回に ab:1 があるときだけ出す） */
  var DIGV = DIGX.concat(["-", "±", "e", "f"]);   /* 記録として受け付ける記号（数学の −・±、情報の a〜f も） */
  var KANA = "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン";

  var S = {
    data:null, EX:{}, Q:{}, QORD:[], SPL:{}, dv:{}, F:{}, FBIG:{}, subj:"koku", view:"t",
    sess:null, rec:{}, att:{}, dr:{}, db:null, mode:"local", pending:{},
    pmode:"read", pencil:readFlag(PENCIL_KEY), finger:readFlag(FINGER_KEY), tool:"k", zoom:"fit", custom:1, scale:1,
    ink:{}, inkKey:null, undo:[], redo:[], inkDirty:false, inkOk:false, inkB:BASE_NONE, inkV:null,
    drOpen:false, filt:[], tyf:[], TY:{}, list:[]
  };

  /* ---------- 小道具 ---------- */
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]; }); }
  var LSP = env.lsPrefix || "";
  function lsGet(k, d){ try { var v = JSON.parse(localStorage.getItem(LSP + k) || "null"); return v == null ? d : v; } catch (_) { return d; } }
  function lsSet(k, v){ try { localStorage.setItem(LSP + k, JSON.stringify(v)); return true; } catch (_) { return false; } }
  function lsDel(k){ try { localStorage.removeItem(LSP + k); } catch (_) {} }
  function pad2(n){ return (n < 10 ? "0" : "") + n; }
  /* 今日の日付は学習日（日本時間・朝4時区切り。勉強ホームと同じ src/dates.ts の dayKey）。解いた記録の日付（hist の d・通しの at）、
     解き直しの予定日、勉強ホームに渡すまとめの day もこれ。前は端末の時刻の夜0時区切りで、0〜4時に解くと勉強ホームの今日やることの済みが外れ、
     日本時間でない端末では日付がずれていた（2026-12-29）。保存済みの日付は書き換えない */
  function today(){ return studyDay(Date.now()); }
  /* 日付（YYYY-MM-DD）に n 日足す addDays も、勉強ホームと同じ src/dates.ts のもの（2026-12-29 コードの共通化。前はここに同じ計算を書いていた） */
  function md(s){ if (!s) return ""; var p = s.split("-"); return (+p[1]) + "/" + (+p[2]); }
  /* 得点表の凡例。過去問セット（勉強ホーム）の得点表と同じ並び・言葉（薄い→濃い＝低い→高い。docs/DESIGN.md） */
  var LEGEND = '<span>得点率 50%<span class="grad" aria-hidden="true"><i class="sc0"></i><i class="sc1"></i><i class="sc2"></i><i class="sc3"></i><i class="sc4"></i><i class="sc5"></i></span>100%</span><span><i class="scpk" aria-hidden="true"></i>50%未満</span><span><i class="mid" aria-hidden="true"></i>途中</span>';
  function fmtT(ms){ var s = Math.max(0, Math.floor(ms / 1000)), m = Math.floor(s / 60); return m + ":" + pad2(s % 60); }
  function fmtMin(ms){ return Math.round(ms / 60000) + "分"; }
  var toastT = null;
  function toast(t){ var el = $("toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(function(){ el.classList.remove("on"); }, 2200); }
  /* 確かめの窓（共通の部品の .win）。ボタンは「やめる｜（する動き）」の順に同じ幅で並べる（勉強ホームの窓と同じ。sub の付いたものが「やめる」側）。
     3つ以上のときは縦に並べ、「やめる」をいちばん下に。Esc・窓の外を押したときは「やめる」と同じ（2026-12-26 ボタンと部品の統一） */
  function confirmBox(text, btns){
    var m = $("modal"), acts = $("mdActs"), col = btns.length > 2; $("mdText").textContent = text;
    var idx = btns.map(function(b, i){ return i; }), sub = idx.filter(function(i){ return btns[i].sub; }), act = idx.filter(function(i){ return !btns[i].sub; });
    var order = col ? act.concat(sub) : sub.concat(act);
    acts.className = "win-acts" + (col ? " col" : "");
    acts.innerHTML = order.map(function(i){ var b = btns[i]; return '<button type="button" class="btn' + (b.sub ? "" : b.ng ? " danger armed" : " primary") + '" data-i="' + i + '">' + esc(b.t) + "</button>"; }).join("");
    m.hidden = false;
    var first = acts.querySelector("button"); if (first) first.focus();
    var close = function(){ m.hidden = true; m.onclick = null; document.removeEventListener("keydown", onKey); };
    var onKey = function(e){ if (e.key === "Escape" && !m.hidden) close(); };
    document.addEventListener("keydown", onKey);
    m.onclick = function(e){ if (e.target === m) close(); };
    acts.onclick = function(e){ var b = e.target.closest("button"); if (!b) return; close(); var f = btns[+b.dataset.i].f; if (f) f(); };
  }
  function exLabel(e){ return e.y + " " + e.ses; }
  function exFull(e){ return e.y + "年 " + e.ses + "　" + e.course + (e.kind === "センター試験" ? "（センター）" : ""); }
  function keyLabel(e, k){ var n = k.split("-")[1]; return e.kana ? KANA.charAt(+n - 1) : n; }   /* センター試験の古い回は大問ごとに 1 から振り直し。どの画面でも大問が見えているので番号だけ出す。数学・情報（kana）は空欄の片仮名 */
  function bSubj(s){ return s === "koku" || s === "eigo" || s === "listen" || s === "math1" || s === "math2" || s === "joho"; }   /* 大問別で解く科目（国語・英語・リスニング・数学・情報） */
  function perSubj(s){ return s === "koku" || s === "eigo"; }   /* 2022〜2026年を大問ごとに時間を測る科目（国語・英語） */
  function marksOf(e){ return e.mk ? e.mk.split("") : e.ab ? DIGX : DIG; }   /* マークの欄の記号。数学は −・±・0〜9（ⅡBなどは a〜d も）、情報は 0〜9・a〜f */
  function symLab(c){ return c === "-" ? "−" : c; }
  function symName(c){ return c === "-" ? "マイナス" : c === "±" ? "プラスマイナス" : c; }
  function qLab(q){ return q.lab || ("問" + q.q + (q.s ? "(" + q.s + ")" : "")); }   /* 国語の問1(ア) など。物理・化学は s が空 */
  function qShort(q){ return q.sl || (q.q + (q.s || "")); }
  /* 1問ずつ解く画面（設問別）の見出し。冊子の a・b／(1)(2) を分けた小問（src/split.js）は「問2(a)」「2a」、ほかは今までどおり「問1」「1」 */
  function dLab(q){ return q.pa ? qLab(q) : "問" + q.q; }
  function dShort(q){ return q.pa ? qShort(q) : String(q.q); }
  function daiName(e, n){ var d = e.dai.filter(function(x){ return x.n === n; })[0]; return "第" + n + "問" + (d && d.nm ? " " + d.nm : ""); }
  function qRef(q){ var e = S.EX[q.e]; return exLabel(e) + (e.course.length > 2 ? " " + e.course : "") + "　第" + q.d + "問 " + qLab(q); }
  function fname(id){ var f = S.F[id]; return f ? f.name : id; }

  /* ---------- 採点（計算は src/score.js だけ） ---------- */
  function qScore(q, P){ return scoreOf(S.EX[q.e], q, P); }
  /* 設問別・大問別で採点するときのマーク：同じ大問の、答え合わせが済んだ問のマークも合わせる（ほかの問の答えで点が変わる決まりがあるため）。
     now は今から答え合わせする問（まだ done ではない） */
  function daiPicks(eid, n, now){
    var P = {};
    daiOf(eid, n).qs.forEach(function(id){ var r = S.rec[id]; if (r && (r.done || (now && now.indexOf(id) >= 0))) Object.assign(P, r.pick); });
    return P;
  }

  /* 2026-12-29 より前に、ほかの問のマークを見ずに採点して点が低く付いた記録（数学の大問別など）を、残っているマークから計算し直す
     （尾田さん「全部いいよ」）。画面で使う記録 S.rec の、最後の回の点だけを上げる（決まりは src/score.js の liftRec）。
     ここでは保存しない：次にその問を解いたり根拠の○×を付けたりしたときに、いっしょに保存される。その前でも、開くたびに同じ結果になる */
  function liftRecs(m){
    if (!S.data) return;
    if (!S.linked) S.linked = S.QORD.filter(function(id){ return linked(S.EX[S.Q[id].e], S.Q[id]); });
    S.linked.forEach(function(id){
      var r = m[id], q = S.Q[id], P = {}; if (!r || !r.done || !r.sc) return;
      daiOf(q.e, q.d).qs.forEach(function(x){ if (m[x] && m[x].done) Object.assign(P, m[x].pick); });
      liftRec(r, scoreOf(S.EX[q.e], q, P), function(h){ return nextRedo(r.sc.got, r.sc.max, h.d || today(), addDays, oxCount(r).x); });
    });
  }

  /* ---------- 冊子の a・b／(1)(2) を分けた小問の記録（2027-01-01。決まりは src/split.js） ----------
     元の問の記録（S.rec に残る。data に無い問なので画面には出ない）から小問の記録を作る。開いたとき・保存先から記録が届いたときに
     記録の一覧 m に作り（splitRecs。まだ保存しない。作った問は S.dv）、保存先で確かめた記録と通しの結果が届いてから保存して、
     元の問の記録に sx を付ける（splitSave・spFix）。見るだけモードでは保存しない。元の問の記録は消さない */
  function splitParts(pa){ return S.SPL[pa].map(function(id){ var q = S.Q[id]; return { id:id, k:q.k, gi:q.gi || [], max:qScore(q, {}).max }; }); }
  function splitOf(pa, m, R){
    var ids = S.SPL[pa], q0 = S.Q[ids[0]], e = S.EX[q0.e], keys = [], P = {};
    ids.forEach(function(id){ keys = keys.concat(S.Q[id].k); });
    daiOf(q0.e, q0.d).qs.forEach(function(x){ if (ids.indexOf(x) < 0 && m[x] && m[x].done) Object.assign(P, m[x].pick); });
    if (R.done) Object.assign(P, R.pick);
    return splitRec(R, splitParts(pa), {
      score:function(p){ return scoreOf(e, p, P); },
      scoreWith:function(p, Q){ return scoreOf(e, p, Q); },
      att:function(h){   /* 通しから写した回：その日の通しで、元の問の点が同じもの */
        var a = attemptsOf(e.id).filter(function(x){ var t = scoreOf(e, { k:keys }, x.picks); return x.at === h.d && attHas(e, x, q0.d) && t.got === h.got && t.max === h.max; })[0];
        return a ? a.picks : null;
      },
      today:today(), addDays:addDays
    });
  }
  function splitRecs(m){
    if (!S.data) return;
    var dv = {}; Object.keys(S.dv).forEach(function(id){ if (m[id] && m[id] === S.rec[id]) dv[id] = 1; });   /* まだ保存していない作った記録で、手元の方が新しいので残したもの */
    S.dv = dv;
    Object.keys(S.SPL).forEach(function(pa){
      var ids = splitPlan(m, pa, S.SPL[pa]); if (!ids.length) return;
      var recs = splitOf(pa, m, m[pa]);
      ids.forEach(function(id){ if (S.pending[id]) return; m[id] = recs[id]; S.dv[id] = 1; });
    });
  }
  var spBusy = {}, spT = null;
  function spLater(){ if (!spT) spT = setTimeout(function(){ spT = null; splitSave(); }, 3000); }
  function splitSave(){
    if (spectating() || !S.data) return;
    if (S.mode === "db" ? !(S.srv && S.srv.q && S.srv.t) : S.mode !== "local") return;
    var pas = {}; Object.keys(S.dv).forEach(function(id){ var q = S.Q[id]; if (q && q.pa) pas[q.pa] = 1; });
    Object.keys(pas).forEach(spFix);
  }
  /* 元の問 pa の小問の記録を保存し、全部書けたら元の問の記録に sx を付ける（分け終えた。このあと無い小問は、消した問なので作らない） */
  function spFix(pa){
    var R = S.rec[pa]; if (!R || spBusy[pa] || spectating() || (R.sx && (R.upd || 0) <= R.sx)) return;
    var fresh = splitOf(pa, S.rec, R), ids = S.SPL[pa].filter(function(id){ return S.dv[id] && S.rec[id]; });
    ids.forEach(function(id){ var r = S.rec[id]; if (!S.pending[id] && r.sp && r.upd === r.sp) S.rec[id] = fresh[id]; });   /* 通しの結果が届いたあとの形で作り直してから */
    spBusy[pa] = 1;
    Promise.all(ids.map(function(id){ return dbSet("q", id, S.rec[id]); })).then(function(ws){
      delete spBusy[pa];
      var ok = ws.every(function(w){ return w === (S.mode === "db" ? "db" : "local"); }), R2 = S.rec[pa];
      if (!ok || !R2) return;
      ids.forEach(function(id){ delete S.dv[id]; });
      R2.sx = R2.upd || 0; dbSet("q", pa, R2);
    });
  }
  /* 小問の記録を消したとき：元の問をまだ分け終えていなければ、ほかの小問を保存して分け終える（消した小問がまた作られないように） */
  function spGone(ids){
    var pas = {}; ids.forEach(function(id){ var q = S.Q[id]; if (q && q.pa) { delete S.dv[id]; pas[q.pa] = 1; } });
    Object.keys(pas).forEach(spFix);
  }
  /* 通しの結果の控え（bk）にある元の問の控えを、小問の控えにする（通しの結果を消すときに戻す分） */
  function splitBk(out, src, pa, v){
    var own = function(id){ return Object.prototype.hasOwnProperty.call(src, id); };
    if (v === 0) { S.SPL[pa].forEach(function(id){ if (!own(id)) out[id] = 0; }); return; }
    if (!v || typeof v !== "object") return;
    var r = cleanRec({ a:v.a, pick:v.pick, done:v.done, sc:v.sc, ox:v.ox, rs:v.rs, rsm:v.rsm, wr:v.wr, f:v.f }), e = S.EX[S.Q[S.SPL[pa][0]].e];
    var recs = splitRec(r, splitParts(pa), { score:function(p){ return scoreOf(e, p, r.pick); }, scoreWith:function(p, Q){ return scoreOf(e, p, Q); }, att:function(){ return null; }, today:today(), addDays:addDays });
    S.SPL[pa].forEach(function(id){ if (!own(id)) out[id] = snapTimed(recs[id]); });
  }

  /* ---------- 記録 ---------- */
  /* 大問別の記録（キーは「回-大問」）。lp は最後に採点したときのマーク（分野ごとの正答率に使う）。
     f は初回の答え合わせの結果 { d, got, max }（記録の画面の「初回で正解」。src/redo.js の noteFirst。2026-12-14） */
  function newRec(){ return { a:1, pick:{}, lp:null, done:false, sc:null, hist:[], f:null, rs:null, rsm:false, wr:false, memo:"", ox:{}, el:0, upd:0 }; }
  function cleanRec(d){
    if (!d || typeof d !== "object") return null;
    var r = newRec();
    r.a = +d.a > 0 ? Math.floor(+d.a) : 1;
    if (d.pick && typeof d.pick === "object") Object.keys(d.pick).forEach(function(k){ var v = String(d.pick[k]); if (DIGV.indexOf(v) >= 0) r.pick[k] = v; });
    if (d.lp && typeof d.lp === "object") { r.lp = {}; Object.keys(d.lp).forEach(function(k){ var v = String(d.lp[k]); if (DIGV.indexOf(v) >= 0) r.lp[k] = v; }); }
    r.done = !!d.done;
    r.sc = (d.sc && typeof d.sc === "object") ? { got:+d.sc.got || 0, max:+d.sc.max || 0 } : null;
    if (Array.isArray(d.hist)) r.hist = d.hist.filter(function(h){ return h && typeof h === "object"; }).slice(-12).map(function(h){ var o = { a:+h.a || 1, d:String(h.d || ""), got:+h.got || 0, max:+h.max || 0, src:h.src === "t" ? "t" : "d" }; if (+h.el > 0) o.el = Math.round(+h.el);
      if (Array.isArray(h.u) && h.u.length === 2) o.u = [+h.u[0] || 0, +h.u[1] || 0];   /* 小問に分ける前の、まとめた問の点（src/split.js） */
      return o; });
    if (d.f && typeof d.f === "object" && +d.f.max > 0) r.f = { d:String(d.f.d || ""), got:+d.f.got || 0, max:+d.f.max };
    r.rs = (d.rs && typeof d.rs.due === "string") ? { due:d.rs.due } : null;
    r.rsm = !!d.rsm; r.wr = !!d.wr; r.memo = typeof d.memo === "string" ? d.memo : ""; r.upd = +d.upd || 0; r.el = +d.el > 0 ? Math.round(+d.el) : 0;
    if (+d.sp > 0) r.sp = +d.sp;   /* 小問の記録：元の問の記録（その upd）から作った（src/split.js） */
    if (+d.sx > 0) r.sx = +d.sx;   /* 元の問の記録：小問に分け終えた（そのときの upd） */
    if (d.ox && typeof d.ox === "object") Object.keys(d.ox).forEach(function(k){ var v = d.ox[k]; if (v === "t") v = "x";   /* 以前の根拠ごとの△は×（怪しい根拠）として扱う */
      if ((v === "o" || v === "x") && /^\d+$/.test(k)) r.ox[k] = v; });
    return r;
  }
  function cleanAtt(d){
    if (!d || typeof d !== "object" || typeof d.e !== "string" || !S.EX[d.e]) return null;
    var P = {}; if (d.picks && typeof d.picks === "object") Object.keys(d.picks).forEach(function(k){ var v = String(d.picks[k]); if (DIGV.indexOf(v) >= 0) P[k] = v; });
    var a = { id:String(d.id || ""), e:d.e, dais:Array.isArray(d.dais) ? d.dais.map(Number).filter(function(x){ return x > 0; }) : [], picks:P, el:+d.el || 0, at:String(d.at || ""), ts:+d.ts || 0 };
    if (d.cp) a.cp = 1;   /* 採点したときに設問別・大問別の記録にも写した（copyAtt。2026-12-22 から） */
    if (d.bk && typeof d.bk === "object") {   /* 写す前の記録の控え（消すときに戻す。2026-12-28 から） */
      a.bk = {};
      Object.keys(d.bk).forEach(function(k){
        var v = d.bk[k]; if (!S.Q[k]) { if (S.SPL[k]) splitBk(a.bk, d.bk, k, v); return; }
        if (v === 0) { a.bk[k] = 0; return; }
        if (!v || typeof v !== "object") return;
        var r = cleanRec({ a:v.a, pick:v.pick, done:v.done, sc:v.sc, ox:v.ox, rs:v.rs, rsm:v.rsm, wr:v.wr, f:v.f });
        a.bk[k] = snapTimed(r);
      });
    }
    return a;
  }
  /* 通しの途中の記録。保存先から届くデータは書き換えできない（凍結された）オブジェクトなので、必ず作り直してから使う */
  function cleanDr(x){
    if (!x || typeof x !== "object" || typeof x.key !== "string" || typeof x.e !== "string" || !S.EX[x.e]) return null;
    var P = {}; if (x.picks && typeof x.picks === "object") Object.keys(x.picks).forEach(function(k){ var v = String(x.picks[k]); if (DIGV.indexOf(v) >= 0) P[k] = v; });
    return { key:x.key, e:x.e, dais:Array.isArray(x.dais) ? x.dais.map(Number).filter(function(n){ return n > 0; }) : [], picks:P, el:+x.el || 0, tgt:+x.tgt || S.EX[x.e].min * 60000, upd:+x.upd || 0 };
  }
  function getRec(qid){ return S.rec[qid] || null; }
  function recIds(eid){ return S.QORD.filter(function(id){ return S.Q[id].e === eid && !!S.rec[id]; }); }
  /* 中身のある記録か。開いて見ただけの問は、かかった時間だけが残っている（記録の数に入れない） */
  function hasRec(r){ return !!r && (r.done || r.hist.length > 0 || Object.keys(r.pick).length > 0 || !!r.memo.trim() || !!r.rs || r.rsm); }
  /* 「記録を消す」の窓（設問別・大問別で共通）。sets は [問の一覧, 名前] の並び。中身のある記録の数を出し、同じ中身の行はまとめる */
  function askDel(sets){
    var seen = {}, rows = [];
    sets.forEach(function(x){ var ids = x[0].filter(function(id){ return hasRec(S.rec[id]); }), key = ids.join(","); if (ids.length && !seen[key]) { seen[key] = 1; rows.push({ t:x[1] + "（" + ids.length + "問）", ng:true, f:function(){ delRecs(x[0], ids.length); } }); } });
    if (rows.length) confirmBox("どの記録を消しますか？　マーク・点数・根拠の○×・メモ・解き直しの予定が消え、元に戻せません。", rows.concat([{ t:"やめる", sub:true }]));
  }
  function delRecs(ids, n){
    ids.forEach(function(id){ clearTimeout(saveT[id]); saveT[id] = null; delete S.pending[id]; delete S.rec[id]; dbDel("q", id); });
    spGone(ids);
    S.RQ = null; refreshAll(); renderBadge();
    if (S.sess && S.sess.fresh) { S.sess.fresh = false; S.sess.arch = null; S.sess.locked = false; loadInk(inkKeyOf(S.sess)); tmStart(); }   /* 白紙で開いたまま記録を消したら、ふつうに開いたときと同じにする */
    if (S.sess && S.sess.tm && ids.indexOf(S.sess.tm.hid) >= 0) tmStart();   /* 消した問はタイマーも 0 から */
    if (S.sess && S.sess.type === "d") { renderQHead(); renderDrawer(true); }
    else if (S.sess && S.sess.type === "b") { renderBHead(); renderDrawer(true); }
    toast(n + "問の記録を消しました");
  }
  function recSig(r){ return r ? JSON.stringify([r.a, r.pick, r.done, r.sc, r.ox, r.memo, r.rs]) : ""; }
  function ensureRec(qid){ if (!S.rec[qid]) S.rec[qid] = newRec(); return S.rec[qid]; }
  function stateOf(qid){
    var r = getRec(qid); if (!r) return "new";
    if (!r.done) return Object.keys(r.pick).length ? "prog" : (r.hist.length ? lastState(r) : "new");
    return r.sc && r.sc.got >= r.sc.max ? "ok" : r.sc && r.sc.got > 0 ? "pt" : "ng";
  }
  function fullRec(r){ return !!r && r.done && !!r.sc && r.sc.max > 0 && r.sc.got >= r.sc.max; }
  function lastState(r){ var h = r.hist[r.hist.length - 1]; return h.got >= h.max ? "ok" : h.got > 0 ? "pt" : "ng"; }
  /* 問 id を答え合わせして記録に入れる（設問別・大問別で共通）。P は同じ大問のマークを合わせたもの（daiPicks）、el はかかった時間（なければ 0）。返り値は点 */
  function gradeRec(id, P, el){
    var r = ensureRec(id), sc = qScore(S.Q[id], P), h = { a:r.a, d:today(), got:sc.got, max:sc.max, src:"d" };
    if (el) h.el = el;
    r.done = true; r.sc = sc;
    noteFirst(r, h); r.hist.push(h); if (r.hist.length > 12) r.hist = r.hist.slice(-12);
    r.rs = nextRedo(sc.got, sc.max, today(), addDays, oxCount(r).x); r.rsm = false; noteWr(r);   /* 解き直しの決まりは src/redo.js */
    queueSave(id);
    return sc;
  }
  /* 問 ids を新しい回にする（回数を tag＋1 にして、マーク・結果・根拠の○×を白紙に。設問別・大問別で共通） */
  function newTry(ids, tag){ ids.forEach(function(id){ var r = ensureRec(id); noteWr(r); r.a = tag + 1; r.pick = {}; r.done = false; r.sc = null; r.ox = {}; queueSave(id); }); }
  var saveT = {};
  function setStatus(t){ var el = $("status"); if (el) el.textContent = t; }
  /* 自動の保存（記録 "rec"・書き込み "ink"）は、保存待ち・保存できたことを画面に出さない（2026-12-25 本人の希望「書き込みを保存しましたいちいちでなくていい」）。
     保存できなかったときと、SAVE_SLOW_MS たっても終わらないとき（電波がないなど）だけ出し、次に保存できたら消す */
  var SAVE_SLOW_MS = 15000, saveMsg = {};
  function saveWarn(kind, t){ saveMsg[kind] = t; setStatus(t); }
  function saveOk(kind){
    var t = saveMsg[kind], el = $("status"); if (!t) return;
    saveMsg[kind] = ""; if (el && el.textContent === t) setStatus(saveMsg.ink || saveMsg.rec || "");
  }
  function saveSlow(kind, t){ return setTimeout(function(){ saveWarn(kind, t); }, SAVE_SLOW_MS); }
  /* 通しの結果（t）と途中の記録（dr）は、書き込み中のものと消したものを覚えておき、
     保存先から古い状態が届いても、書き込み中の記録を消したり、消した記録を戻したりしない */
  var WR = { t:{}, dr:{} }, GONE = { t:{}, dr:{} }, DG = { t:{}, dr:{} };
  /* 保存先に書き込みを断られた（持ち主ではない）とき：以後はこのブラウザに保存し、いま手元にある記録もここに書いておく */
  function refused(e){ return !!e && (e.code === "invalid_argument" || e.code === "permission-denied"); }
  /* 控えの写し：このブラウザだけに保存している記録（持ち主以外の人・保存先が使えないとき）を、別の置き場所 ktxbk にも写しておく。
     古い版のページは ktxbk を知らないので消さない。開いたとき ktx:q などから消えていた記録は、ここから戻す */
  var bkT = null;
  function bkSave(now){
    if (S.mode !== "local" || !S.conn) return;
    clearTimeout(bkT); bkT = null;
    var f = function(){ bkT = null; lsSet("ktxbk", { v:1, at:Date.now(), q:S.rec, t:S.att, dr:S.dr }); };
    if (now) f(); else bkT = setTimeout(f, 800);
  }
  function bkRestore(){
    var b = lsGet("ktxbk", null); if (!b || typeof b !== "object") return;
    [["q", "upd"], ["t", "ts"], ["dr", "upd"]].forEach(function(x){
      var col = x[0], f = x[1], src = b[col] && typeof b[col] === "object" ? b[col] : {}, cur = lsGet("ktx:" + col, {}), n = 0;
      Object.keys(src).forEach(function(k){ if (src[k] && typeof src[k] === "object" && (!cur[k] || (+src[k][f] || 0) > (+cur[k][f] || 0))) { cur[k] = src[k]; n++; } });
      if (n) lsSet("ktx:" + col, cur);
    });
  }
  /* 分けた小問（src/split.js）の書き込み：小問のキー（q-小問id、しまった分は q-小問id~回数）がまだ一度も保存されていなければ、
     元の問のキー（q-元の問id …）の書き込みを出す（分ける前に書いたもの。元の問のキーは消さない）。小問で書くと、その分から小問のキーに保存される */
  function inkAlt(key){
    var m = /^q-([^~]+)(?:~(.*))?$/.exec(key), q = m && S.Q[m[1]]; if (!q || !q.pa) return null;
    var R = S.rec[q.pa], r = S.rec[q.id];
    if (m[2] == null) return r && R && r.a === R.a ? "q-" + q.pa : null;   /* 今の書き込み：分けたあと解き直していない（回数が元の問と同じ）ときだけ */
    return R && String(R.a) === m[2] ? "q-" + q.pa : "q-" + q.pa + "~" + m[2];   /* しまった書き込み：分けたときの回の分は、元の問の今のキーにある */
  }
  function inkAltCopy(key){ var a = inkAlt(key); return a ? inkCopy(a) : null; }
  function inkGet(key){
    var a = inkAlt(key);
    return S.db.collection("ink").doc(key).get().then(function(snap){ return snap.exists || !a ? snap : S.db.collection("ink").doc(a).get(); });
  }
  /* 書き込み（手書き）の控え。容量が足りなくなったら控えのほうを捨てて本体を守る */
  function inkKeys(pre){ var ks = []; try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(LSP + pre) === 0) ks.push(k.slice(LSP.length)); } } catch (_) {} return ks; }
  function inkLocal(key, body){
    var ok = lsSet("ktx:ink:" + key, body);
    if (!ok) { inkKeys("ktxbk:ink:").forEach(lsDel); ok = lsSet("ktx:ink:" + key, body); }
    if (ok) delete inkMem["ktx:ink:" + key];
    if (ok && S.mode === "local" && S.conn && !lsSet("ktxbk:ink:" + key, body)) lsDel("ktxbk:ink:" + key);
    return ok;
  }
  function bkInkAll(){ inkKeys("ktx:ink:").forEach(function(k){ var key = k.slice(8), a = lsGet(k, null), b = lsGet("ktxbk:ink:" + key, null); if (a && (!b || (+a.upd || 0) > (+b.upd || 0)) && !lsSet("ktxbk:ink:" + key, a)) lsDel("ktxbk:ink:" + key); }); }
  window.addEventListener("pagehide", function(){ if (bkT) bkSave(true); });
  function goLocal(){
    if (S.mode === "local") return;
    S.mode = "local"; S.db = null; setSaveInfo();
    lsSet("ktx:q", S.rec); lsSet("ktx:t", S.att); lsSet("ktx:dr", S.dr);
    S.pending = {};
    bkSave(true); bkInkAll();
  }   /* WR：消したあとに書き込み中の数、DG：消した回数 */
  function dbSet(col, id, body){
    if (S.mode !== "db" || !S.db) { var all = lsGet("ktx:" + col, {}); all[id] = body; var okL = lsSet("ktx:" + col, all); bkSave(); return Promise.resolve(okL ? "local" : "fail"); }
    var tr = WR[col], g0 = tr ? (DG[col][id] || 0) : 0; if (tr) tr[id] = (tr[id] || 0) + 1;
    var done = function(){ if (tr && (DG[col][id] || 0) === g0 && !(tr[id] = (tr[id] || 1) - 1)) delete tr[id]; };   /* 消す前に出した書き込みは数えない */
    return S.db.collection(col).doc(id).set(JSON.parse(JSON.stringify(body))).then(function(){ done(); return "db"; }).catch(function(e){ done(); var all = lsGet("ktx:" + col, {}); all[id] = body; lsSet("ktx:" + col, all); if (refused(e)) goLocal(); return "local"; });
  }
  function dbDel(col, id){
    var all = lsGet("ktx:" + col, {}); if (all[id]) { delete all[id]; lsSet("ktx:" + col, all); }
    setTimeout(function(){ bkSave(true); }, 0);   /* 消したものは控えからもすぐ消す（控えから戻ってこないように） */
    if (S.mode === "db" && S.db) { if (GONE[col]) { GONE[col][id] = Date.now(); DG[col][id] = (DG[col][id] || 0) + 1; delete WR[col][id]; } return S.db.collection(col).doc(id).delete().catch(function(){}); }
    return Promise.resolve();
  }
  /* 保存先から届いた一覧 m に、手元で書き込み中の記録を残し、消した記録（消したときより古いもの）を除く */
  function keepLocal(col, m, L){
    Object.keys(WR[col]).forEach(function(k){ if (L[k]) m[k] = L[k]; });
    /* 消した記録の印は残しておく（保存先の届き方によっては、消す前の状態があとから届くため）。途中の記録は消したあとに新しく書いたものだけ通す */
    Object.keys(GONE[col]).forEach(function(k){ if (m[k] && m[k] !== L[k] && (col !== "dr" || (+m[k].upd || 0) <= GONE[col][k])) delete m[k]; });
  }
  /* 保存：1つの問の書き込みは同時に1つだけ。書いている間に新しい変更があれば、終わってからもう一度書く。
     「保存待ち」の印（S.pending）は、最後の変更まで書き終えたときだけ外す（古い書き込みの完了で外さない） */
  var saveGen = {}, saveFly = {};
  function queueSave(qid){
    var r = ensureRec(qid); r.upd = Date.now(); saveGen[qid] = (saveGen[qid] || 0) + 1; S.pending[qid] = 1; delete S.dv[qid];
    clearTimeout(saveT[qid]); saveT[qid] = setTimeout(function(){ saveT[qid] = null; saveRec(qid); }, 600);
  }
  /* まだ保存先に書けていない記録を、この端末にも置いておく（電波がないまま閉じると、最初の保存のあとに付けたマーク・答え合わせの結果が
     どこにも残らなかった。2026-12-29）。次に開いたとき、保存先より新しければ保存先へ移す（connect の moveUp）。保存先に書けたら消す */
  function keepRecs(ids){
    ids = ids.filter(function(k){ return !!S.rec[k]; }); if (!ids.length || S.mode !== "db") return;
    var all = lsGet("ktx:q", {}); ids.forEach(function(k){ all[k] = S.rec[k]; }); lsSet("ktx:q", all);
  }
  function unkeepRec(qid){
    var all = lsGet("ktx:q", null); if (!all || !all[qid] || (S.rec[qid] && (+all[qid].upd || 0) > (+S.rec[qid].upd || 0))) return;
    delete all[qid]; if (Object.keys(all).length) lsSet("ktx:q", all); else lsDel("ktx:q");
  }
  function saveRec(qid){
    var r = S.rec[qid]; if (!r) return Promise.resolve();
    if (saveFly[qid]) { saveFly[qid].again = true; keepRecs([qid]); return saveFly[qid].p; }
    var job = { again:false, g:saveGen[qid] || 0 }, slow = saveSlow("rec", "記録をまだ保存できていません。電波を確かめてください");
    job.p = dbSet("q", qid, r).then(function(w){
      clearTimeout(slow); saveFly[qid] = null;
      if (job.again || (saveGen[qid] || 0) !== job.g) { if (!saveT[qid]) return saveRec(qid); return; }
      delete S.pending[qid]; if (w === "db") unkeepRec(qid);
      if (w === "db" || (w === "local" && S.mode === "local")) saveOk("rec");   /* この端末に保存するときのことは、ページの上の saveInfo にいつも出ている */
      else saveWarn("rec", w === "local" ? "通信できなかったので、記録をこの端末に保存しました" : "記録を保存できませんでした");
    });
    saveFly[qid] = job;
    return job.p;
  }
  function flushAll(){ Object.keys(saveT).forEach(function(k){ if (S.pending[k] && saveT[k]) { clearTimeout(saveT[k]); saveT[k] = null; saveRec(k); } }); keepRecs(Object.keys(S.pending)); }

  /* ---------- 問題冊子の画像（1回分をつなげた1ファイルから切り出す） ---------- */
  var PACK = {}, URLS = {};
  function pgSf(p){ return (p && p[3]) || ""; }
  function pgExt(eid, sf){ var x = S.EX[eid].ext; return (x && x[sf || ""]) || "webp"; }
  function pack(eid, sf){
    sf = sf || ""; var key = eid + (sf ? "_" + sf : "");
    if (!PACK[key]) {
      var n = 0; S.EX[eid].pages.forEach(function(p){ if (pgSf(p) === sf) n = Math.max(n, p[0] + p[1]); });
      PACK[key] = env.fetchPlain("img/" + key + "." + pgExt(eid, sf) + "?b=" + n, { cache:"no-cache" }).then(function(r){ if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch(function(err){ delete PACK[key]; throw err; });
    }
    return PACK[key];
  }
  function pageURL(eid, pi, buf){
    URLS[eid] = URLS[eid] || {};
    if (!URLS[eid][pi]) { var p = S.EX[eid].pages[pi]; URLS[eid][pi] = URL.createObjectURL(new Blob([new Uint8Array(buf, p[0], p[1])], { type:"image/" + pgExt(eid, pgSf(p)) })); }
    return URLS[eid][pi];
  }

  /* ---------- 書き込み（ペン） ---------- */
  var stack = $("stack"), sc = $("scroll");
  function pages(){ return Array.prototype.slice.call(stack.querySelectorAll(".pg")); }
  function pageEl(k){ return stack.querySelector('.pg[data-k="' + k + '"]'); }
  function strokesOf(k){ return S.ink[k] || []; }
  function drawStroke(ctx, st){
    var p = st.p; if (p.length < 2) return;
    ctx.save(); ctx.lineCap = st.c === "y" ? "butt" : "round"; ctx.lineJoin = "round";
    ctx.strokeStyle = PEN[st.c] || PEN.k; ctx.lineWidth = st.w || WIDTH[st.c] || 5;
    strokePath(ctx, p);   /* 線の道筋は勉強ホームの過去問セットと同じ（src/ink-core.ts） */
    ctx.stroke(); ctx.restore();
  }
  function sizeCanvas(c, pg){
    var w = pg.clientWidth, h = pg.clientHeight; if (!w || !h) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w * h * dpr * dpr > 5e6) dpr = Math.sqrt(5e6 / (w * h));
    c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr));
  }
  function ensureCanvas(k){
    var pg = pageEl(k); if (!pg) return null;
    var c = pg.querySelector("canvas");
    if (!c) { c = document.createElement("canvas"); c.setAttribute("aria-hidden", "true"); pg.appendChild(c); sizeCanvas(c, pg); }
    return c;
  }
  function drawPage(k){
    var pg = pageEl(k); if (!pg) return;
    var list = strokesOf(k), c = pg.querySelector("canvas");
    if (!list.length && !(cur && cur.k === k)) { if (c && !(active && active.k === k)) c.remove(); return; }
    c = ensureCanvas(k); var ctx = c.getContext("2d"), s = c.width / PW;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height); ctx.setTransform(s, 0, 0, s, 0, 0);
    list.forEach(function(st){ if (st.c === "y") drawStroke(ctx, st); });
    list.forEach(function(st){ if (st.c !== "y") drawStroke(ctx, st); });
  }
  function drawAll(resize){ pages().forEach(function(pg){ var k = +pg.dataset.k, c = pg.querySelector("canvas"); if (c && resize) sizeCanvas(c, pg); drawPage(k); }); }
  var cur = null, curId = null, penDown = false, penAt = 0, erasing = false, eraseSnap = null, active = null, base = null;
  function snapInk(){ var o = {}; Object.keys(S.ink).forEach(function(k){ o[k] = S.ink[k].slice(); }); return o; }
  function inkCount(o){ var n = 0; Object.keys(o).forEach(function(k){ n += o[k].length; }); return n; }
  function updHist(){ $("undo").disabled = !S.undo.length; $("redo").disabled = !S.redo.length; }
  function pushUndo(snap){ S.undo.push(snap || snapInk()); if (S.undo.length > 80) S.undo.shift(); S.redo = []; updHist(); }
  function undo(){ if (!S.undo.length) return; S.redo.push(snapInk()); S.ink = S.undo.pop(); updHist(); drawAll(false); inkDirty(); }
  function redo(){ if (!S.redo.length) return; S.undo.push(snapInk()); S.ink = S.redo.pop(); updHist(); drawAll(false); inkDirty(); }
  function toPage(e, pg){ var r = pg.getBoundingClientRect(), s = r.width / PW; return [Math.round((e.clientX - r.left) / s), Math.round((e.clientY - r.top) / s)]; }
  function eraseAt(k, pt){
    var R2 = 26 * 26, list = strokesOf(k), before = list.length;
    var kept = list.filter(function(st){ for (var i = 0; i < st.p.length; i += 2) { var dx = st.p[i] - pt[0], dy = st.p[i+1] - pt[1]; if (dx * dx + dy * dy < R2) return false; } return true; });
    if (kept.length !== before) { if (kept.length) S.ink[k] = kept; else delete S.ink[k]; drawPage(k); inkDirty(); }
  }
  function drawLive(){
    if (!active || !active.c) return;
    var c = active.c, ctx = c.getContext("2d"), s = c.width / PW;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height);
    if (base) ctx.drawImage(base, 0, 0);
    if (cur) { ctx.setTransform(s, 0, 0, s, 0, 0); drawStroke(ctx, cur); }
  }
  function cancelStroke(){
    if (erasing && eraseSnap && inkCount(eraseSnap) !== inkCount(S.ink)) pushUndo(eraseSnap);
    var k = active && active.k;
    cur = null; curId = null; erasing = false; eraseSnap = null; active = null; base = null;
    if (k != null) drawPage(k);
  }
  /* 書き込めないとき（前の書き込みを表示中など）に、ペンで触ったらわけと押すボタンを知らせる */
  var lockHintAt = 0;
  function lockedHint(){
    var s = S.sess, now = Date.now(); if (!s || now - lockHintAt < 2500) return; lockHintAt = now;
    if (s.arch) { setDrawer(true); toast("前の書き込みを表示中です。「今の書き込みに戻る」を押すと書き込めます"); }
    else if (s.att) toast(s.inkNote ? "前の結果は読むだけで、書き込めません" : "読み込み中です。少し待ってから書いてください");
  }
  stack.addEventListener("pointerdown", function(e){
    var pg = e.target.closest(".pg"); if (!pg || pinch || zg || !S.sess) return;
    var isPen = e.pointerType === "pen", can = canDraw(e.pointerType, S.pmode, S.pencil, S.finger);
    if (S.sess.locked) { if (can) lockedHint(); return; }
    if (e.pointerType === "touch" && penDown) return;   /* ペンで書いている間は、手のひらを無視 */
    if (e.pointerType === "touch" && curId !== null) { cancelStroke(); return; }
    if (!can) return;
    if (isPen && curId !== null) cancelStroke();   /* 先に置いた手のひらの線は残さない */
    e.preventDefault();
    try { pg.setPointerCapture(e.pointerId); } catch (_) {}
    curId = e.pointerId; if (isPen) { penDown = true; penAt = Date.now(); }
    var k = +pg.dataset.k, pt = toPage(e, pg);
    if (S.tool === "e") { erasing = true; eraseSnap = snapInk(); active = { k:k, pg:pg, c:null }; eraseAt(k, pt); return; }
    var c = ensureCanvas(k);
    base = document.createElement("canvas"); base.width = c.width; base.height = c.height; base.getContext("2d").drawImage(c, 0, 0);
    active = { k:k, pg:pg, c:c };
    cur = { k:k, c:S.tool, w:WIDTH[S.tool], p:[pt[0], pt[1]] };
    drawLive();
  });
  stack.addEventListener("pointermove", function(e){
    if (e.pointerId !== curId || !active) return;
    var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; if (!evs.length) evs = [e];
    evs.forEach(function(ev){
      var pt = toPage(ev, active.pg);
      if (erasing) { eraseAt(active.k, pt); return; }
      if (!cur) return;
      var n = cur.p.length, dx = pt[0] - cur.p[n-2], dy = pt[1] - cur.p[n-1];
      if (dx * dx + dy * dy < 16) return;
      cur.p.push(pt[0], pt[1]);
    });
    if (cur) drawLive();
  });
  function endStroke(e){
    if (e.pointerId !== curId) return;
    curId = null;
    if (erasing) { erasing = false; if (eraseSnap && inkCount(eraseSnap) !== inkCount(S.ink)) pushUndo(eraseSnap); eraseSnap = null; active = null; return; }
    if (cur && active) {
      pushUndo(); var k = cur.k; (S.ink[k] = S.ink[k] || []).push({ c:cur.c, w:cur.w, p:cur.p }); cur = null; base = null; active = null; drawPage(k);
      var s = S.sess; if (s && s.fresh) freshStart();   /* 白紙で開いた問に書き始めたら解き直しを始める */
      inkDirty();
    }
  }
  stack.addEventListener("pointerup", endStroke);
  stack.addEventListener("pointercancel", function(e){ if (e.pointerId === curId) cancelStroke(); });
  /* ペンを離した：初めてペンを使った端末なら覚えて、次から「書く」でも指はスクロールにする（src/pen.js） */
  function penUp(e){ if (e.pointerType !== "pen") return; penDown = false; if (!S.pencil) { S.pencil = true; saveFlag(PENCIL_KEY, true); showFinger(); } }
  window.addEventListener("pointerup", penUp, true);
  window.addEventListener("pointercancel", penUp, true);
  /* ペンを離したのを取りこぼしても、指のスクロールを止め続けない（src/pen.js の penStillDown）。
     ペンが動いた時刻を覚え、画面から浮いて動いた（buttons が 0）なら離したとみなす。指が触れたら、ペンがまだ画面にあるか確かめる */
  window.addEventListener("pointermove", function(e){ if (e.pointerType !== "pen" || !penDown) return; if (e.buttons) penAt = Date.now(); else penDown = false; }, { capture:true, passive:true });
  function penCheck(e){ if (penDown && !penStillDown(e.touches, penAt, Date.now())) penDown = false; }
  document.addEventListener("touchstart", penCheck, { capture:true, passive:true });
  document.addEventListener("touchmove", penCheck, { capture:true, passive:true });
  /* ペンを使う端末の「書く」（指はスクロール）でも、ペンで書いている間は画面を動かさない（手のひらが触れても）。
     「読む」はペンでもスクロールするので止めない。指でも書く「書く」は CSS の touch-action: none で止まっている */
  function stylusGuard(e){ if (!e.cancelable || !fingerScrolls(S.pmode, S.pencil, S.finger)) return; if (penDown) { e.preventDefault(); return; } for (var i = 0; i < e.touches.length; i++) { if (e.touches[i].touchType === "stylus") { e.preventDefault(); return; } } }
  stack.addEventListener("touchstart", stylusGuard, { passive:false });
  stack.addEventListener("touchmove", stylusGuard, { passive:false });

  /* 書き込みの保存は、書き始めてから INK_SAVE_MS ごとに1回にまとめる（2026-12-09 本人の了承。無料枠の書き込みは1日2万回まで）。
     ページを移るとき・画面を離れるとき・別の書き込みに切り替えるときは flushInk ですぐ保存する。
     書いた分は、まずこの端末に控え（ktx:ink:キー）を書いてから保存先へ送り、書けたら控えを消す。保存先をまだ読めていない（S.inkOk でない）あいだは
     控えだけに書き、読めたら合わせてから送る（電波がないときに、前の書き込みも今書いた分も消さないため。決まりは src/ink-keep.js。2026-12-29） */
  var INK_SAVE_MS = 10000;
  var INK_HERE = "書き込みはこの端末に保存しました。電波が戻ったらアカウントにも保存します", INK_YET = "書き込みをまだ保存できていません。電波を確かめてください";
  var INK_BIG = "書き込みが多いので、この端末だけに保存しました。少し消すとアカウントにも保存できます";
  var inkT = null, inkMem = {}, inkFly = {}, inkMine = {};   /* inkFly：送っている途中のキー、inkMine：このページで書いたキー */
  function stopInkT(){ clearTimeout(inkT); inkT = null; }
  function inkDirty(){ S.inkDirty = true; if (inkT) return; inkT = setTimeout(function(){ inkT = null; saveInk(S.inkKey); }, INK_SAVE_MS); }
  /* 控えの出し入れ。この端末に書けないとき（容量など）は、開いているあいだだけ inkMem に覚えておく */
  function cpGet(k){ return inkMem[k] || lsGet(k, null); }
  function cpSet(k, v){ var ok = lsSet(k, v); if (ok) delete inkMem[k]; else inkMem[k] = v; return ok; }
  function cpDel(k){ delete inkMem[k]; lsDel(k); }
  function inkCopy(key){ var L = cpGet("ktx:ink:" + key), bk = lsGet("ktxbk:ink:" + key, null); return bk && (!L || (+bk.upd || 0) > (+L.upd || 0)) ? bk : L; }
  function dropCopy(key){ cpDel("ktx:ink:" + key); lsDel("ktxbk:ink:" + key); }
  function inkDoc(d){ return d ? { pages:cleanInk(d), upd:+d.upd || 0, v:d.v && typeof d.v === "object" ? d.v : null, b:d.b } : null; }
  /* 保存する書き込み。v は入っている版（src/ink-keep.js）で、この端末のしるし（ktx:dev）に今の時刻を付ける */
  var inkDev = lsGet("ktx:dev", null); if (typeof inkDev !== "string") { inkDev = Math.random().toString(36).slice(2, 8); lsSet("ktx:dev", inkDev); }
  function inkBody(pages, v, b){ var now = Date.now(), d = {}; d[inkDev] = now; return { pages:pages, upd:now, v:joinVer(v, d), b:b }; }
  function saveInk(key){
    if (key === null && S.sess && S.sess.hold && !S.sess.arch) { if (S.inkDirty) saveHold(S.sess); return Promise.resolve("local"); }   /* 前回の書き込みをしまい終わるまで */
    if (!key || key !== S.inkKey || !S.inkDirty) return Promise.resolve();
    var body = inkBody(S.ink, S.inkV, S.inkB); S.inkDirty = false;
    if (S.mode !== "db" || !S.db) { if (inkLocal(key, body)) saveOk("ink"); else saveWarn("ink", "書き込みを保存できませんでした"); return Promise.resolve("local"); }
    if (!S.inkOk) body.u = 1;
    inkMine[key] = 1;
    var kept = cpSet("ktx:ink:" + key, body);
    /* 保存先の1つのドキュメントに入りきらない（src/ink-size.js）：消えないようにこの端末に残す。
       開き直したときは loadInk が新しいほう（この端末の分）を出し、少し消して入るようになれば保存先へ送る */
    if (!inkFits(body)) {
      if (kept) saveWarn("ink", INK_BIG);
      else { S.inkDirty = true; saveWarn("ink", "書き込みが多すぎて保存できません。一部を消してください"); }
      return Promise.resolve("local");
    }
    return sendInk(key);
  }
  /* 控えを保存先へ送る。キーごとに同時に1つだけ（送っているあいだに控えが新しくなったら、終わってからもう一度） */
  function sendInk(key){
    if (S.mode !== "db" || !S.db) return Promise.resolve("local");
    var ck = "ktx:ink:" + key, L = cpGet(ck), f = inkFly[key];
    if (f) { f.again = true; return f.p; }
    if (!L || !inkFits(L)) return Promise.resolve(L ? "local" : "db");
    f = inkFly[key] = { again:false, p:null };
    var slow = saveSlow("ink", inkMem[ck] ? INK_YET : INK_HERE);
    f.p = (L.u ? checkInk(key) : Promise.resolve()).then(function(){
      var c = cpGet(ck); if (!c) return "db";
      if (c.u || !S.db) { inkLater(); return "local"; }
      if (c.upd !== L.upd && !inkFits(c)) { saveWarn("ink", INK_BIG); return "local"; }   /* 合わせたら入りきらなくなった */
      if (S.inkKey === key) S.inkB = c.upd;   /* このあとの控えは、いま送る版をもとにしている */
      return S.db.collection("ink").doc(key).set({ pages:c.pages, upd:c.upd, v:c.v || {} }).then(function(){ var n = cpGet(ck); if (n && n.upd === c.upd) dropCopy(key); return "db"; });
    }).catch(function(e){
      if (refused(e)) { goLocal(); var c = cpGet(ck); if (c) inkLocal(key, c); saveWarn("ink", "書き込みをこの端末に保存しました"); }
      else { saveWarn("ink", inkMem[ck] ? INK_YET : INK_HERE); inkLater(); }
      return "local";
    }).then(function(w){
      clearTimeout(slow); delete inkFly[key];
      if (w === "db") { saveOk("ink"); if (f.again) return sendInk(key); }
      return w;
    });
    return f.p;
  }
  /* 保存先の今の書き込みを読み、この端末の控え・画面に出している分と合わせる（joinInk）。読めなければ失敗（reject）。
     保存先にまだない分があれば控えに書いて true（送るのは呼んだほう） */
  function checkInk(key){
    if (S.mode !== "db" || !S.db) return Promise.reject(new Error("local"));
    return inkGet(key).then(function(snap){
      var R = inkDoc(snap.exists ? snap.data() : null), b = R ? R.upd : BASE_NONE, c = inkCopy(key);
      var scr = S.inkKey === key && !S.inkOk;   /* 画面に出していて、まだ合わせていない */
      if (!scr && !(c && c.u)) return !!c && c.b != null;
      var L = scr && S.inkDirty ? inkBody(S.ink, S.inkV, S.inkB) : inkDoc(c), J = joinInk(L, R), mine = !!(J && J.mine);
      if (mine) { inkMine[key] = 1; cpSet("ktx:ink:" + key, inkBody(J.pages, J.v, b)); }
      else if (c && (c.u || !inkFly[key])) dropCopy(key);   /* 控えの分はもう保存先にある（送っている途中の控えは、送り終わったら消える） */
      if (scr) {
        if (mine && R) undoWith(R.pages);
        S.ink = J ? J.pages : {}; S.inkB = b; S.inkV = J ? J.v : null; S.inkOk = true; S.inkDirty = false; drawAll(false);
      }
      return mine;
    });
  }
  /* 画面の書き込みに保存先の線を足したとき：「元に戻す」で足した線まで消えないように、戻す先にも足す */
  function undoWith(pages){
    if (!inkCount(pages)) return;
    S.undo = S.undo.map(function(u){ return mergeInk(pages, u); }); S.redo = S.redo.map(function(u){ return mergeInk(pages, u); });
    if (eraseSnap) eraseSnap = mergeInk(pages, eraseSnap);
  }
  /* まだ保存先に入っていない控えを送り直す：開いて少したってから・電波が戻ったとき・失敗のあと（間をだんだんあける）。
     b のない控え（前からあるもの・入りきらずこの端末だけに残したもの）は、今までどおり開いたときに合わせる */
  var laterT = null, laterMs = 20000;
  function inkLater(){ if (!laterT) laterT = setTimeout(function(){ laterT = null; laterMs = Math.min(laterMs * 2, 300000); inkSync(); }, laterMs); }
  function inkSync(){
    var mem = Object.keys(inkMem), of = function(pre){ return inkKeys(pre).concat(mem.filter(function(k){ return k.indexOf(pre) === 0 && lsGet(k, null) == null; })).map(function(k){ return k.slice(pre.length); }); };
    of("ktx:inkh:").forEach(function(key){ settleHold(key); });
    if (S.mode !== "db" || !S.db) return;
    if (S.inkKey && !S.inkOk) checkThen(S.inkKey);
    of("ktx:ink:").forEach(function(key){
      var L = cpGet("ktx:ink:" + key); if (!L || L.b == null || inkFly[key]) return;
      if (!inkMine[key]) {   /* 前に開いたときの分 */
        if (Date.now() - (+L.upd || 0) < 15000) { inkLater(); return; }   /* 別のタブで書いている最中かもしれない */
        L.u = 1; inkMine[key] = 1; cpSet("ktx:ink:" + key, L);   /* そのあいだに別の端末で書いているかもしれないので、保存先を読んで合わせてから送る */
      }
      sendInk(key);
    });
  }
  function checkThen(key){ checkInk(key).then(function(mine){ if (!mine) return; if (S.inkKey === key) { S.inkDirty = true; saveInk(key); } else sendInk(key); }, inkLater); }
  window.addEventListener("online", function(){ clearTimeout(laterT); laterT = null; laterMs = 20000; inkSync(); });
  function flushInk(){ stopInkT(); return saveInk(S.inkKey); }
  function cleanInk(d){
    var o = {};
    if (d && d.pages && typeof d.pages === "object") Object.keys(d.pages).forEach(function(k){
      var a = d.pages[k]; if (!Array.isArray(a)) return;
      var list = a.filter(function(s){ return s && Array.isArray(s.p) && /^[krby]$/.test(s.c); }).map(function(s){ return { c:s.c, w:+s.w || WIDTH[s.c] || 5, p:s.p.slice() }; });
      if (list.length) o[k] = list;
    });
    return o;
  }
  function loadInk(key){
    if (S.inkDirty && S.inkKey && S.inkKey !== key) flushInk();   /* 前の書き込みの保存待ちの分を、切り替える前に保存する */
    var h = S.sess && hGet(key);
    stopInkT(); S.inkKey = h ? null : key; S.ink = {}; S.undo = []; S.redo = []; updHist(); S.inkDirty = false; S.inkOk = false; S.inkB = BASE_NONE; S.inkV = null;
    if (h) { S.ink = cleanInk(h); drawAll(false); S.sess.hold = { key:key, tag:h.tag, pu:h.pu, nw:h.nw }; settleHold(key); return; }   /* 前回の書き込みをまだしまえていない：今の回に書いた分は解き直しの控えにある */
    var L = inkCopy(key) || (S.mode !== "db" ? inkAltCopy(key) : null);   /* この端末に保存しているときは、小問の書き込みがなければ元の問の分（保存先があるときは checkThen が読む） */
    if (L) { if (L !== cpGet("ktx:ink:" + key)) cpSet("ktx:ink:" + key, L); S.ink = cleanInk(L); S.inkB = L.b == null ? +L.upd || 0 : +L.b; S.inkV = L.v || null; }   /* 本体が消えていたら ktxbk から戻す */
    drawAll(false);
    if (S.mode === "db" && S.db) checkThen(key);
  }
  /* 今のキーを白紙にする（b・v：しまった書き込みの版。はじめから何もなければ何もしない）。保存先の分は消さずに白紙を書く：消すと、別の端末に残っている控えが「まだ送っていない書き込み」に見えて、しまった線が戻ってしまう */
  function clearInkDoc(key, b, v){ dropCopy(key); if (b !== BASE_NONE && S.mode === "db" && S.db) { var e = inkBody({}, v); S.db.collection("ink").doc(key).set({ pages:{}, upd:e.upd, v:e.v }).catch(function(){}); } }

  /* ---------- 解き直すときの書き込み（2026-12-05 本人の希望） ----------
     前回の書き込みは消さずに「今のキー~しるし」へ写してから白紙にする（今のキーそのものは変えない）。
     しるし：設問別・大問別は前回の回数（1回目なら 1）、通しは前回の結果の id。結果の欄の「前の書き込み」から読むだけで開ける */
  function archKey(key, tag){ return key + "~" + tag; }
  /* 今の書き込み（この端末の控えと保存先を合わせたもの）。strict：保存先を読めないとき（電波がないなど）に、「この端末の分だけ」とみなさず失敗にする */
  function readInk(key, strict){
    var L = inkCopy(key);
    if (S.mode !== "db" || !S.db) return Promise.resolve(L || inkAltCopy(key));
    return inkGet(key).then(function(snap){ return joinInk(inkDoc(L), inkDoc(snap.exists ? snap.data() : null)); }, function(e){ if (strict) throw e; return L; });
  }
  function writeInk(key, body){
    if (S.mode !== "db" || !S.db) return Promise.resolve(inkLocal(key, body));
    return S.db.collection("ink").doc(key).set(body).then(function(){ return true; }, function(e){ if (refused(e)) { goLocal(); return inkLocal(key, body); } return false; });
  }
  /* 書き込み pages をしまう先 ak に書く。書けたら true */
  function keepInk(ak, pages){
    var out = { pages:pages, upd:Date.now() };
    if (!inkFits(out) && S.mode === "db" && S.db) return Promise.resolve(lsSet("ktx:ink:" + ak, out));   /* 保存先に入りきらない（この端末だけにある）書き込みは、この端末にしまう。しまえなければ消さない */
    return writeInk(ak, out);
  }
  /* 書き込み pages をしまう先 ak に書く。そこに別の書き込み old（いま入っているもの。なければ null）があれば、先に「ak の名前~x時刻」へ写して残す
     （記録を消すと回数が1に戻るので、消す前の1回目と同じ名前になる。前にしまった書き込みを上書きして消さないため。2026-12-29） */
  function putAway(ak, pages, old){
    var had = old ? cleanInk(old) : {};
    if (!inkCount(minusInk(had, pages))) return keepInk(ak, pages);
    return keepInk(archKey(ak, "x" + (+old.upd || 0)), had).then(function(ok){ return ok ? keepInk(ak, pages) : false; });
  }
  /* key（画面に出していない）の書き込みを archKey(key, tag) へ写す。写せた（または書き込みがなかった）ら、その版 { b, v }。
     保存先を読めない・写せない・前の回の分をまだしまえていないなら false で、そのときは消さない */
  function stashInk(key, tag){
    if (hGet(key)) return Promise.resolve(false);
    return readInk(key, true).then(function(body){
      var pages = body ? cleanInk(body) : {}, ver = { b:body ? +body.upd || 0 : BASE_NONE, v:body && body.v };
      if (!inkCount(pages)) return ver;
      return readInk(archKey(key, tag), true).then(function(old){ return putAway(archKey(key, tag), pages, old); }).then(function(ok){ return ok && ver; });
    }).catch(function(){ return false; });
  }
  /* 書き込みを出さずに冊子だけ見せる（選ぶ画面・前の書き込みを見るとき）。書き途中の分は先に保存する */
  function noInk(){
    if (S.inkDirty) flushInk();
    stopInkT(); S.inkKey = null; S.inkOk = false; S.inkB = BASE_NONE; S.inkV = null; S.ink = {}; S.undo = []; S.redo = []; updHist(); S.inkDirty = false; drawAll(false);
    S.archTok = (S.archTok || 0) + 1;
  }
  /* しまった書き込みを読むだけで出す。あれば true */
  function showArch(key){
    noInk(); var tok = S.archTok;
    return readInk(key).then(function(body){
      if (tok !== S.archTok || S.inkKey !== null) return false;
      S.ink = body ? cleanInk(body) : {}; drawAll(false); return inkCount(S.ink) > 0;
    });
  }
  /* 設問別・大問別の今の書き込みのキー */
  function inkKeyOf(s){ return s.type === "d" ? "q-" + s.qid : "b-" + s.eid + "-" + s.d; }
  /* ---------- 答え合わせ済みの問・大問を白紙で開く（2026-12-12 ユーザーの希望） ----------
     開いたときは記録を変えずに、マーク・結果・書き込みを隠した白紙を出す（s.fresh。欄は新しい回のように描く）。
     最初にマークするか書き込んだとき（freshStart）に解き直しを始める：回数を進めてマーク・結果・根拠の○×を消し、
     前回の書き込みは redoNow と同じく archKey(今のキー, 前回の回数) へしまう（startHold）。しまえるまで（s.hold）は、
     書いたものを今のキーではなく解き直しの控え（ktx:inkh:キー）へ保存する（前回の書き込みを上書きしないため）。保存のキー・記録の形は変えていない */
  function sessIds(s){ return s.type === "d" ? [s.qid] : bCur(s); }
  /* 大問別で今の回に解く問（src/redo.js。2026-12-23 尾田さん「大問丸ごと解き直すんじゃなくて間違えた問題だけ解き直すように」）：
     白紙で開いたときは、大問の一部の問が解き直しに入っていればその問だけ（s.whole で大問の全部）。
     解き直しの途中（答え合わせ済みの問とまだの問がある）は、まだの問だけ。ほかは大問の全部 */
  function bCur(s){
    var qs = daiOf(s.eid, s.d).qs;
    if (s.fresh) return (!s.whole && bOnly(qs)) || qs;
    return redoLeft(qs, getRec, function(id){ return qScore(S.Q[id], {}).max > 0; }) || qs;
  }
  function bOnly(qs){ return redoOnly(qs, function(id){ return !!rsOf(S.rec[id]); }); }
  function freshBar(s){
    if (!s.fresh) return "";
    var h = null;   /* 前回＝今の回に解く問のうち、いちばん新しい結果（大問別で解き直しの問だけ解いた回のあとも、その日を出す） */
    sessIds(s).forEach(function(id){ var r = S.rec[id], y = r && r.hist.length ? r.hist[r.hist.length - 1] : null; if (y && (!h || (y.d || "") > (h.d || ""))) h = y; });
    var wb = s.type === "b" && bOnly(daiOf(s.eid, s.d).qs) ? '<button type="button" class="btn small" data-whole="' + (s.whole ? 0 : 1) + '">' + (s.whole ? "解き直しの問だけ" : "大問ぜんぶ解く") + "</button>" : "";   /* 大問の一部だけ解き直しのとき：解き直しの問だけ ⇔ 大問ぜんぶ */
    return '<div class="archbar" id="freshBar"><span>前回' + (h && h.d ? "（" + md(h.d) + (h.src === "t" ? " 通し" : "") + "）" : "") + "の答えと書き込みは隠しています</span>" +
      '<span class="abtns"><button type="button" class="btn small" id="gSee">前回の結果を見る</button>' + wb + "</span></div>";
  }
  function freshStart(){
    var s = S.sess; if (!s || !s.fresh || (s.type !== "d" && s.type !== "b")) return;
    var key = inkKeyOf(s), tag = s.type === "d" ? ensureRec(s.qid).a : bTry(daiOf(s.eid, s.d)), ids = sessIds(s), pu = recUpd(ids);
    s.fresh = false;
    newTry(ids, tag);   /* 大問別は大問の回数＋1にそろえる（解き直しの問だけ解くと、問ごとの回数がずれるため） */
    if (s.tm) { var hr = ensureRec(s.tm.hid); hr.el = s.tm.el; s.tm.kept = s.tm.el; }   /* 時間は開いたときから数える */
    startHold(s, key, tag, pu);
    var fb = $("freshBar"); if (fb) fb.remove();
    if (s.type === "d") renderQHead(); else renderBHead();
    renderBadge(); timerShow();
  }
  function recUpd(ids){ return ids.reduce(function(m, id){ var r = S.rec[id]; return Math.max(m, (r && +r.upd) || 0); }, 0); }
  /* 前回の書き込み（key）を archKey(key, tag) へしまいはじめる。しまい終わるまでに書いた分は、解き直しの控え（ktx:inkh:key）に置く。
     控えはこの端末に残るので、電波がないまま閉じても、次に開いたとき（inkSync）に続きからしまう。
     pu：解き直しを始める前の記録の時刻、nw：通しを新しく解き始めた（src/ink-keep.js）。画面の S.ink は、はじめの1本のほかは白紙にしてから呼ぶ */
  function hGet(key){ return cpGet("ktx:inkh:" + key); }
  function startHold(s, key, tag, pu, nw){
    var h = hGet(key);
    if (h && String(h.tag) === String(tag)) { S.ink = mergeInk(cleanInk(h), S.ink); drawAll(false); }   /* しまい終わらないうちに同じ回を開き直した */
    else if (h) {   /* 前の前の回をまだしまえていない：前回に書いた分は控えにあるので、そこからしまう */
      var pg = cleanInk(h), ak = archKey(key, tag);
      if (inkCount(pg)) { inkMine[ak] = 1; cpSet("ktx:ink:" + ak, Object.assign(inkBody(pg, null, BASE_NONE), { u:1 })); sendInk(ak); }
    }
    stopInkT(); S.inkKey = null; S.inkOk = false;
    s.hold = { key:key, tag:h ? h.tag : tag, pu:h ? h.pu : pu, nw:h ? h.nw : nw ? 1 : 0 };
    saveHold(s); settleHold(key);
  }
  function saveHold(s){
    var hd = s.hold; S.inkDirty = false;
    if (!cpSet("ktx:inkh:" + hd.key, { tag:hd.tag, pu:hd.pu, nw:hd.nw, pages:s.arch ? {} : S.ink, upd:Date.now() })) saveWarn("ink", INK_YET);
  }
  var holdFly = {};
  function settleHold(key){
    var h = hGet(key), old = {}, b = BASE_NONE, ver = null; if (!h) return Promise.resolve(true);
    if (holdFly[key]) return holdFly[key];
    var ak = archKey(key, h.tag), slow = saveSlow("ink", INK_HERE);
    return holdFly[key] = readInk(key, true).then(function(v){
      if (v) { old = cleanInk(v); b = +v.upd || 0; ver = v.v; }
      return readInk(ak, true);   /* 今のキー → しまう先の順に読む（ほかのタブがしまい終わったあとの新しい書き込みを、前の書き込みとしてしまわないように） */
    }).then(function(v){
      var ar = v ? cleanInk(v) : {}, rest = old;
      if (inkCount(ar) && (+v.upd || 0) > h.pu) {   /* もうしまってある（途中で閉じた・別の端末でしまった）：今のキーにある残りは今の回の分 */
        rest = minusInk(old, ar);
        if (!h.nw || !inkCount(rest)) { endHold(key, b, ver, rest); return true; }
        ak = archKey(key, "x" + b); v = null;   /* 通しを新しく解き始めたとき：残りは、消した通しのときの書き込み。前の結果の分には混ぜずに残す */
      }
      if (!inkCount(rest)) { endHold(key, b, ver, {}); return true; }
      return putAway(ak, rest, v).then(function(ok){ if (ok) endHold(key, b, ver, {}); return ok; });
    }).catch(function(){ return false; }).then(function(ok){
      clearTimeout(slow); delete holdFly[key];
      if (ok) saveOk("ink"); else { saveWarn("ink", S.mode !== "db" ? "書き込みを保存できませんでした" : inkMem["ktx:inkh:" + key] ? INK_YET : INK_HERE); inkLater(); }
      return ok;
    });
  }
  /* しまえた：今のキーを、今の回に書いた分（と extra）に置きかえる。b・v はしまった版 */
  function endHold(key, b, v, extra){
    var hk = "ktx:inkh:" + key, h = hGet(key), s = S.sess, on = !!(s && s.hold && s.hold.key === key), scr = on && !s.arch;
    if (on) s.hold = null;
    var pages = mergeInk(extra, scr ? S.ink : h ? cleanInk(h) : {}), body = inkBody(pages, v, b);
    if (scr) { undoWith(extra); stopInkT(); S.ink = pages; S.inkKey = key; S.inkB = b; S.inkV = v; S.inkOk = true; S.inkDirty = false; if (inkCount(extra)) drawAll(false); }
    if (!inkCount(pages)) { cpDel(hk); clearInkDoc(key, b, v); return; }
    inkMine[key] = 1; lsDel("ktxbk:ink:" + key);
    if (S.mode !== "db" || !S.db) { if (inkLocal(key, body)) cpDel(hk); else saveWarn("ink", "書き込みを保存できませんでした"); return; }
    if (cpSet("ktx:ink:" + key, body)) { cpDel(hk); sendInk(key); return; }
    sendInk(key).then(function(w){ if (w === "db") cpDel(hk); });   /* 控えを書けない（容量など）：送り終わるまで解き直しの控えを残す */
  }
  /* 前の回の回数（今の回より前で、答え合わせをしたもの。新しい順に6つまで） */
  function prevTries(as, cur){
    var o = []; as.forEach(function(a){ if (a < cur && o.indexOf(a) < 0) o.push(a); });
    return o.sort(function(x, y){ return y - x; }).slice(0, 6);
  }
  /* 結果の欄：前の回の書き込みを開くボタン */
  function archBtns(tags){
    if (!tags.length) return "";
    return '<p class="mline archl">前の書き込み：' + tags.map(function(t){ return '<button type="button" class="btn small" data-arch="' + t + '">' + t + "回目</button>"; }).join("") + "</p>";
  }
  function archBar(s){
    return s.arch ? '<div class="archbar"><span>' + s.arch + '回目の書き込みを表示中（読むだけ）</span><button type="button" class="btn small" id="archBack">今の書き込みに戻る</button></div>' : "";
  }
  /* 白紙から解き直す（設問別・大問別）。前回の書き込みは freshStart と同じくしまう（startHold） */
  function redoNow(){
    var s = S.sess; if (!s || (s.type !== "d" && s.type !== "b")) return;
    var d = daiOf(s.eid, s.d), key = inkKeyOf(s), ids = s.type === "d" ? [s.qid] : d.qs;
    var tag = s.type === "d" ? ensureRec(s.qid).a : bTry(d), pu = recUpd(ids);
    noInk();   /* 書き途中の分を保存してから白紙に */
    newTry(ids, tag);
    s.fresh = false; s.locked = false; s.arch = null;
    if (s.type === "b") tmStart();   /* 大問の全部を解くので、時間を持つ問と目安を決め直す */
    tmReset();
    startHold(s, key, tag, pu);
    if (s.type === "d") { renderQHead(); renderDrawer(true); scrollToQ(s.qid, true); }
    else { renderBHead(); renderDrawer(true); $("drBody").scrollTop = 0; window.scrollTo(0, 0); }
    settleHold(key).then(function(ok){ if (ok && S.sess === s && !s.att) setStatus("前回（" + tag + "回目）の書き込みはしまいました"); });
  }
  /* 通し：その範囲のいちばん新しい結果 */
  function latestAtt(eid, dais){
    var k = scopeKey(eid, dais), best = null;
    Object.keys(S.att).forEach(function(id){ var a = S.att[id]; if (a.e === eid && scopeKey(a.e, a.dais) === k && (!best || a.ts > best.ts)) best = a; });
    return best;
  }

  /* ---------- 道具・表示の大きさ（地理 設問別演習と同じ動き） ---------- */
  function setMode(m){
    S.pmode = m; $("m-read").setAttribute("aria-pressed", String(m === "read")); $("m-write").setAttribute("aria-pressed", String(m === "write"));
    document.body.classList.toggle("mode-write", m === "write"); lsSet("ktx:mode", m); showFinger();
  }
  /* ペンを使う端末の「書く」：指はスクロール（body.fscroll）。「指でも書く」はこのときだけ出す */
  function showFinger(){
    document.body.classList.toggle("fscroll", fingerScrolls(S.pmode, S.pencil, S.finger));
    $("m-finger").hidden = !(S.pencil && S.pmode === "write"); $("m-finger").setAttribute("aria-pressed", String(S.finger));
  }
  function setTool(t){ S.tool = t; document.querySelectorAll("[data-tool]").forEach(function(b){ b.setAttribute("aria-pressed", String(b.dataset.tool === t)); }); if (S.pmode !== "write") setMode("write"); }
  var ZMIN = 0.3, ZMAX = 2.5;
  /* 国語（横並び）は表示の大きさを物理・化学と別に覚える。はじめは「ページ全体」 */
  function zk(){ return S.hz ? "ktx:zoomk" : "ktx:zoom"; }
  function zvk(){ return S.hz ? "ktx:zoomvk" : "ktx:zoomv"; }
  function setHz(on){
    on = !!on; if (S.hz === on) return; S.hz = on; document.body.classList.toggle("hz", on);
    var z = lsGet(zk(), on ? "page" : "fit"); S.zoom = /^(fit|page|1|custom)$/.test(z) ? z : (on ? "page" : "fit");
    S.custom = clampZ(+lsGet(zvk(), 1) || 1); pressZ(S.zoom);
  }
  function fitScale(){ return Math.max(ZMIN, Math.min(1.15, (sc.clientWidth || 1000) / 1000)); }
  function minScale(){ return Math.max(0.1, Math.min(fitScale(), 1) * 0.33); }
  function clampZ(v){ return Math.max(minScale(), Math.min(ZMAX, v)); }
  function pageScale(){
    var ar = 0; pages().forEach(function(pg){ ar = Math.max(ar, +pg.dataset.ar || 0); }); if (!ar) ar = 1.414;
    var tb = $("tools"), top = tb ? tb.getBoundingClientRect().height : 0;
    return Math.max(minScale(), Math.min(fitScale(), Math.max(200, window.innerHeight - top - 28) / (1000 * ar)));
  }
  function pressZ(z){ $("z-fit").setAttribute("aria-pressed", String(z === "fit")); $("z-page").setAttribute("aria-pressed", String(z === "page")); $("z-1").setAttribute("aria-pressed", String(z === "1")); }
  function applyScale(s, keepCanvas){
    S.scale = s; var W = Math.round(1000 * s);
    if (S.hz) {
      /* 国語の本文・設問の切り替え（kvMark）で隠したページは数えず、境目のページは見せる幅だけ数える。はみ出す分は .stack.kvcut で切る */
      var ps = pages(), g = W * 0.03, vis = 0, sum = 0, cut = false;
      ps.forEach(function(pg){
        pg.style.width = W + "px"; pg.style.height = (W * (+pg.dataset.ar)).toFixed(2) + "px";
        var c = pg.dataset.cut || "", hide = W * (1 - (+pg.dataset.keep || 1));
        pg.style.marginLeft = c === "l" ? (-hide).toFixed(2) + "px" : ""; pg.style.marginRight = c === "r" ? (-hide).toFixed(2) + "px" : "";
        if (pg.hidden) return;
        vis++; sum += c ? W - hide : W; if (c) cut = true;
      });
      stack.classList.toggle("kvcut", cut);
      stack.style.width = Math.round(sum + Math.max(0, vis - 1) * g) + "px"; stack.style.gap = g.toFixed(2) + "px";
    } else {
    stack.style.width = W + "px"; stack.style.gap = (W * 0.012).toFixed(2) + "px";
    pages().forEach(function(pg){ pg.style.width = ""; pg.style.height = (W * (+pg.dataset.ar)).toFixed(2) + "px"; });
    }
    $("zpct").textContent = Math.round(s * 100) + "%";
    if (!keepCanvas) drawAll(true);
  }
  function layout(){ if (!S.sess) return; applyScale(S.zoom === "fit" ? fitScale() : S.zoom === "page" ? pageScale() : S.zoom === "1" ? 1 : clampZ(S.custom || 1)); }
  function setZoom(z){
    S.zoom = z; pressZ(z); lsSet(zk(), z);
    if (!S.sess) return;
    var sr = sc.getBoundingClientRect();
    var a = zAnchor(sr.left + sr.width / 2, Math.max(sr.top, Math.min(sr.bottom, window.innerHeight / 2)));
    zTo(a, z === "fit" ? fitScale() : z === "page" ? pageScale() : z === "1" ? 1 : clampZ(S.custom || 1)); drawAll(true);
    if (z === "page" && S.hz) { var t0 = $("tools").getBoundingClientRect().bottom; window.scrollTo(window.scrollX, Math.max(0, window.scrollY + stack.getBoundingClientRect().top - t0 - 8)); }
    else if (z === "page") {
      var top = $("tools").getBoundingClientRect().bottom, mid = (top + window.innerHeight) / 2, best = null, bd = 1e9;
      pages().forEach(function(pg){ var r = pg.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - mid); if (d < bd) { bd = d; best = r; } });
      if (best) window.scrollTo(window.scrollX, Math.max(0, window.scrollY + best.top - top - 8));
    }
  }
  /* 二本指で拡大・縮小。スクロール位置は拡大を始めたときの値と今の倍率・指の位置だけから毎回決める（震えないように） */
  var pinch = null, wheelT = null, zg = null, zgs = null;
  function zAnchor(cx, cy){
    var r = stack.getBoundingClientRect(), sr = sc.getBoundingClientRect();
    return { fx:(cx - r.left) / r.width, fy:(cy - r.top) / r.height, mx:cx, my:cy, s0:S.scale, s:S.scale, raf:0, docTop:r.top + window.scrollY, scL:sr.left + sc.clientLeft };
  }
  function zTo(a, s){
    applyScale(clampZ(s), true);
    var W = stack.offsetWidth, H = stack.offsetHeight, cw = sc.clientWidth;
    sc.scrollLeft = Math.max(0, Math.max(0, (cw - W) / 2) + a.fx * W - (a.mx - a.scL));
    window.scrollTo(window.scrollX, Math.max(0, a.docTop + a.fy * H - a.my));
  }
  function zDone(){ S.custom = S.scale; S.zoom = "custom"; pressZ("custom"); lsSet(zk(), "custom"); lsSet(zvk(), S.custom); drawAll(true); }
  function onPaper(t){ return S.sess && t && t.closest && t.closest("#scroll"); }
  function tdist(t){ return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1; }
  function tmid(t){ return [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2]; }
  /* 画面ごとの拡大（冊子の拡大ではなく、ブラウザが画面全体を拡大した状態）。ふだんは止めているが、iPad・iPhone は2回タップや入力欄で
     拡大することがあり、そのあと指2本を冊子の拡大に使うと戻せなくなる（2026-12-30 iPad で拡大が戻らなかった件）。
     拡大されているあいだは html.vz を付けて、指2本・2回タップをブラウザに任せる（app.css の html.vz）。等倍に戻れば元どおり */
  function pageZoomed(){ var v = window.visualViewport; return !!v && v.scale > 1.01; }
  var vzOn = false, nativeG = false;
  function vzCheck(){
    var z = pageZoomed(); if (z === vzOn) return;
    vzOn = z; document.documentElement.classList.toggle("vz", z);
    if (z && !zg && !zgs) toast("画面が拡大されています。指2本でつまむと戻ります");
  }
  if (window.visualViewport) { window.visualViewport.addEventListener("resize", vzCheck); vzCheck(); }
  document.addEventListener("touchstart", function(ev){
    if (zg && ev.touches.length < 2) { if (zg.raf) cancelAnimationFrame(zg.raf); zg = null; pinch = null; zDone(); }   /* 指を離したのを取りこぼした拡大は、次に1本で触れたら終わりにする（ずっと画面を止めない） */
    if (ev.touches.length !== 2 || penDown || !onPaper(ev.target)) return;   /* ペンと手のひらは、2本指の拡大にしない */
    if (pageZoomed()) { cancelStroke(); return; }   /* 画面ごと拡大されているときは、冊子ではなく画面を指2本で戻せるように止めない */
    cancelStroke(); var m = tmid(ev.touches);
    zg = zAnchor(m[0], m[1]); zg.d0 = tdist(ev.touches); pinch = zg; ev.preventDefault();
  }, { passive:false });
  document.addEventListener("touchmove", function(ev){
    if (!zg) return; ev.preventDefault(); if (ev.touches.length !== 2) return;
    var m = tmid(ev.touches); zg.s = zg.s0 * tdist(ev.touches) / zg.d0; zg.mx = m[0]; zg.my = m[1];
    if (!zg.raf) zg.raf = requestAnimationFrame(function(){ if (zg) { zg.raf = 0; zTo(zg, zg.s); } });
  }, { passive:false });
  function zEnd(ev){ if (!zg || (ev.touches && ev.touches.length >= 2)) return; if (zg.raf) cancelAnimationFrame(zg.raf); zTo(zg, zg.s); zg = null; pinch = null; zDone(); }
  document.addEventListener("touchend", zEnd);
  document.addEventListener("touchcancel", zEnd);
  document.addEventListener("gesturestart", function(ev){ nativeG = !zg && pageZoomed(); if (nativeG) return; ev.preventDefault(); if (zg || penDown || !onPaper(ev.target)) return; zgs = zAnchor(ev.clientX || innerWidth / 2, ev.clientY || innerHeight / 2); }, { passive:false });
  document.addEventListener("gesturechange", function(ev){ if (nativeG) return; ev.preventDefault(); if (zg || !zgs) return; zTo(zgs, zgs.s0 * ev.scale); }, { passive:false });
  document.addEventListener("gestureend", function(ev){ if (nativeG) { nativeG = false; vzCheck(); return; } ev.preventDefault(); if (zgs) { zgs = null; zDone(); } }, { passive:false });
  /* 国語：冊子の上ではホイールでいつも左右に動く（上下には動かさない）。少しずつ追いかけてなめらかに動かす */
  var hzT = null, hzRaf = 0;
  function hzStep(){
    hzRaf = 0; if (hzT == null) return;
    var cur = sc.scrollLeft, d = hzT - cur;
    if (Math.abs(d) <= 1.5) { sc.scrollLeft = hzT; hzT = null; return; }
    sc.scrollLeft = cur + d * 0.2;
    if (Math.abs(sc.scrollLeft - cur) < 0.5) { sc.scrollLeft = hzT; hzT = null; return; }   /* 動かなくなったら（端など）終わり */
    hzRaf = requestAnimationFrame(hzStep);
  }
  function hzStop(){ hzT = null; }
  sc.addEventListener("pointerdown", hzStop);
  sc.addEventListener("touchstart", hzStop, { passive:true });
  sc.addEventListener("wheel", function(ev){
    if (!ev.ctrlKey && S.hz && S.sess) {
      ev.preventDefault();
      var u = ev.deltaMode === 1 ? 40 : ev.deltaMode === 2 ? sc.clientWidth : 1, dy = ev.deltaY * u, dx = ev.deltaX * u;
      if (ev.shiftKey) { window.scrollBy(0, dy || dx); return; }   /* Shift＋ホイールだけ上下 */
      var dd = Math.abs(dx) > Math.abs(dy) ? -dx : dy; if (!dd) return;   /* 手前に回すと次のページ（左）へ */
      var mx = Math.max(0, sc.scrollWidth - sc.clientWidth);
      if (ev.deltaMode === 0 && Math.abs(dd) < 40) { hzT = null; sc.scrollLeft = Math.max(0, Math.min(mx, sc.scrollLeft - dd)); return; }   /* タッチパッドは指の動きのまま */
      hzT = Math.max(0, Math.min(mx, (hzT == null ? sc.scrollLeft : hzT) - dd * 1.2));
      if (!hzRaf) hzRaf = requestAnimationFrame(hzStep);
      return;
    }
    if (!ev.ctrlKey || !S.sess) return; ev.preventDefault();
    zTo(zAnchor(ev.clientX, ev.clientY), S.scale * Math.exp(-ev.deltaY * 0.005));
    clearTimeout(wheelT); wheelT = setTimeout(zDone, 250);
  }, { passive:false });
  $("m-read").addEventListener("click", function(){ setMode("read"); });
  $("m-write").addEventListener("click", function(){ setMode("write"); });
  $("m-finger").addEventListener("click", function(){ S.finger = !S.finger; saveFlag(FINGER_KEY, S.finger); showFinger(); });
  document.querySelectorAll("[data-tool]").forEach(function(b){ b.addEventListener("click", function(){ setTool(b.dataset.tool); }); });
  $("z-fit").addEventListener("click", function(){ setZoom("fit"); });
  $("z-page").addEventListener("click", function(){ setZoom("page"); });
  $("z-1").addEventListener("click", function(){ setZoom("1"); });
  $("undo").addEventListener("click", undo);
  $("redo").addEventListener("click", redo);
  function setMini(on, init){
    var tb = $("tools"), sc = $("scroll"), t0 = sc.getBoundingClientRect().top, b = $("tCol");
    tb.classList.toggle("mini", on);
    b.textContent = on ? "▼" : "▲"; b.setAttribute("aria-expanded", String(!on)); b.title = on ? "道具の帯をひらく" : "道具の帯をたたむ"; b.setAttribute("aria-label", b.title);
    if (init) return;
    var t1 = sc.getBoundingClientRect().top; if (t1 !== t0) window.scrollBy(0, t1 - t0);   /* 読んでいた所が動かないように */
    lsSet("ktx:tmini", on);
  }
  $("tCol").addEventListener("click", function(){ setMini(!$("tools").classList.contains("mini")); });
  setMini(!!lsGet("ktx:tmini", false), true);
  $("toQ").addEventListener("click", function(){ var f = stack.querySelector(".pg:not([hidden])"); if (f) scrollToPos(+f.dataset.k, 0, true); });
  document.addEventListener("keydown", function(e){
    var t = e.target; if (t && (t.tagName === "TEXTAREA" || t.tagName === "INPUT" || t.tagName === "SELECT")) return;
    if (!(e.ctrlKey || e.metaKey) || !S.sess) return;
    var k = e.key.toLowerCase();
    if (k === "z" && !e.shiftKey) { e.preventDefault(); undo(); } else if ((k === "z" && e.shiftKey) || k === "y") { e.preventDefault(); redo(); }
  });
  /* ---------- 訂正の報告（src/teisei.js、docs/TEISEI.md）：開いている回・大問・設問・ページを付けて送る ---------- */
  function tsCtx(){
    var s = S.sess; if (!s) return null;
    var e = S.EX[s.eid]; if (!e) return null;
    var ds = s.type === "t" ? (s.dais || []) : [s.d], qs = [];
    ds.forEach(function(n){ var d = daiOf(e.id, n); if (d) d.qs.forEach(function(id){ var q = S.Q[id]; if (q) qs.push({ id:id, d:q.d, ref:exFull(e) + "　第" + q.d + "問 " + qLab(q) }); }); });
    var pg = -1, top = Math.max(0, $("tools").getBoundingClientRect().bottom) + 40;
    pages().some(function(p){ if (p.getBoundingClientRect().bottom > top) { pg = +p.dataset.k; return true; } return false; });
    return { eid:e.id, exam:exFull(e), subj:e.s, d:ds.length === 1 ? ds[0] : 0, pg:pg, qs:qs, cur:s.qid || null };
  }
  $("tsBtn").addEventListener("click", function(){ openTeisei(tsCtx()); });
  setupTeisei();
  var clearArm = null;
  $("clear").addEventListener("click", function(){
    var b = $("clear");
    if (!clearArm) { b.textContent = "本当に消す"; b.classList.add("armed"); clearArm = setTimeout(function(){ clearArm = null; b.textContent = "全部消す"; b.classList.remove("armed"); }, 3000); return; }
    clearTimeout(clearArm); clearArm = null; b.textContent = "全部消す"; b.classList.remove("armed");
    if (!inkCount(S.ink)) return; pushUndo(); S.ink = {}; drawAll(false); inkDirty();
  });

  /* ---------- 原子量（化学の回だけ） ---------- */
  S.awOn = !!lsGet("ktx:aw", false);
  function awUpdate(){
    var e = S.sess && S.EX[S.sess.eid], has = !!(e && e.aw), on = has && S.awOn, img = $("awImg");
    $("awBtn").hidden = !has; $("awBtn").setAttribute("aria-pressed", String(on)); $("awBox").hidden = !on;
    if (on && img.dataset.e !== e.id) { img.dataset.e = e.id; img.style.aspectRatio = String(1 / e.aw); var eid0 = e.id; env.fetchPlain("img/aw/" + eid0 + ".webp", { cache:"no-cache" }).then(function(r){ if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(function(b){ if (img.dataset.e !== eid0) return; if (img.src.indexOf("blob:") === 0) URL.revokeObjectURL(img.src); img.src = URL.createObjectURL(new Blob([b], { type:"image/webp" })); }).catch(function(){ img.dataset.e = ""; }); }
  }
  $("awBtn").addEventListener("click", function(){ S.awOn = !S.awOn; lsSet("ktx:aw", S.awOn); awUpdate(); });

  /* ---------- 資料（地理：いくつかの問で使う図・表を、動かせる小窓に切り出して出す） ---------- */
  /* 決まった資料は src/shiryo.js。自分で切り取った範囲はこの端末だけに ktx:sz:<回>-<大問>（[{ pi, r:[左,上,右,下] }]）。
     小窓を開いているか（たたんで「資料」のつまみだけにしているか）は ktx:sz（はじめは開く）。
     小窓の位置と幅は ktx:szg（{ x, y：画面の幅・高さに対する左上の割合, w：幅 px }）。上の帯をつかんで動かし、右下の角で幅を変える（高さは図に合わせる）。
     資料の無い大問は、ボタンを押したときだけ小窓を開く（つまみは出さない）。 */
  var SZMAX = 6, SZMINW = 180;
  S.szOn = lsGet("ktx:sz", true) !== false;
  S.szAsk = false; S.szCut = false; S.szKey = ""; S.szSel = 0;
  S.szG = (function(g){ return g && typeof g === "object" && isFinite(g.x) && isFinite(g.y) && isFinite(g.w) ? g : null; })(lsGet("ktx:szg", null));
  function szCtx(){
    var s = S.sess, e = s && S.EX[s.eid];
    if (!e || s.type !== "d" || e.s !== "chiri") return null;
    return { e:e, d:s.d, key:"ktx:sz:" + e.id + "-" + s.d };
  }
  function szFixed(c){
    var e = c.e;
    return (SHIRYO[e.id] || []).filter(function(x){ return x.d === c.d; }).map(function(x){
      var pi = x.pi;
      if (!e.pages[pi] || e.pages[pi][1] !== x.b) { pi = -1; e.pages.some(function(p, i){ if (p[1] === x.b) { pi = i; return true; } return false; }); }
      return pi < 0 ? null : { pi:pi, r:x.r, n:x.n, q:x.q };
    }).filter(Boolean);
  }
  function szMine(c){
    var a = lsGet(c.key, []);
    return (Array.isArray(a) ? a : []).filter(function(x){
      return x && c.e.pages[x.pi] && Array.isArray(x.r) && x.r.length === 4 && x.r.every(function(v){ return typeof v === "number" && v >= 0 && v <= 1; }) && x.r[2] > x.r[0] && x.r[3] > x.r[1];
    }).slice(0, SZMAX);
  }
  function szItems(c){ return szFixed(c).concat(szMine(c).map(function(x, i){ return { pi:x.pi, r:x.r, n:"切り取り" + (i + 1), mine:i }; })); }
  function szHint(t){ var h = $("szHint"); h.textContent = t || ""; h.hidden = !t; if ($("szWin").hidden === false) szPlace(); }
  function szAspect(c, x){ var r = x.r, ar = c.e.pages[x.pi][2] || 1.414; return (r[2] - r[0]) / ((r[3] - r[1]) * ar); }
  /* 小窓の位置と幅を画面の中におさめる。高さが画面の 85% を超えるときは幅を縮める */
  function szPlace(){
    var w = $("szWin"), vw = window.innerWidth, vh = window.innerHeight, g = S.szG, img = $("szRow").firstElementChild;
    var A = img && +img.dataset.a || 1.5, chrome = w.offsetHeight - $("szRow").offsetHeight;
    var W = g ? g.w : Math.min(360, vw * 0.88);
    W = Math.max(Math.min(SZMINW, vw - 16), Math.min(W, vw - 16, (vh * 0.85 - chrome) * A));
    w.style.width = Math.round(W) + "px";
    var H = w.offsetHeight, x = g ? g.x * vw : 12, y = g ? g.y * vh : vh - H - 12;
    x = Math.max(4, Math.min(x, vw - W - 4)); y = Math.max(4, Math.min(y, vh - H - 4));
    w.style.left = Math.round(x) + "px"; w.style.top = Math.round(y) + "px";
    var t = $("szTab"); t.style.left = Math.round(x) + "px"; t.style.top = Math.round(Math.max(4, Math.min(y, vh - 40))) + "px";
  }
  function szSaveG(){
    var w = $("szWin"), vw = window.innerWidth, vh = window.innerHeight, r = w.hidden ? $("szTab").getBoundingClientRect() : w.getBoundingClientRect();
    S.szG = { x: Math.round(r.left / vw * 1e4) / 1e4, y: Math.round(r.top / vh * 1e4) / 1e4, w: Math.round(w.hidden ? (S.szG ? S.szG.w : 360) : r.width) };
    lsSet("ktx:szg", S.szG);
  }
  function szUpdate(){
    var c = szCtx(), btn = $("szBtn"), win = $("szWin"), tab = $("szTab"), key = c ? c.key : "";
    if (key !== S.szKey) { S.szKey = key; S.szAsk = false; S.szSel = 0; szCutOff(); }
    if (!c) { btn.hidden = true; win.hidden = true; tab.hidden = true; win.dataset.sig = ""; $("szRow").innerHTML = ""; return; }
    var items = szItems(c), on = items.length ? S.szOn : S.szAsk;
    btn.hidden = false; btn.textContent = items.length ? "資料（" + items.length + "）" : "資料";
    btn.setAttribute("aria-pressed", String(on));
    tab.hidden = on || !items.length; tab.textContent = "資料（" + items.length + "）";
    win.hidden = !on;
    if (!on) { szCutOff(); szPlace(); return; }
    if (S.szSel >= items.length) S.szSel = Math.max(0, items.length - 1);
    var cur = items[S.szSel];
    if (!S.szCut) szHint(items.length ? "" : "資料の登録がありません。「切り取る」でページの一部を出せます。");
    $("szTabs").innerHTML = items.map(function(x, i){
      var q = x.q && x.q.length ? "<small>" + x.q.map(function(n){ return "問" + n; }).join("・") + "</small>" : "";
      return '<button type="button" class="fw-t" data-szsel="' + i + '" aria-pressed="' + (i === S.szSel) + '">' + esc(x.n) + q + "</button>";
    }).join("");
    $("szZoom").hidden = !cur;
    $("szGo").hidden = !cur; $("szDel").hidden = !(cur && cur.mine != null);
    var sig = c.e.id + "|" + c.d + "|" + S.szSel + "|" + JSON.stringify(items);
    if (win.dataset.sig !== sig) {
      win.dataset.sig = sig;
      $("szDel").textContent = "消す"; $("szDel").classList.remove("warn"); delete $("szDel").dataset.arm;
      if (!cur) $("szRow").innerHTML = "";
      else {
        var r = cur.r, w = r[2] - r[0], hh = r[3] - r[1], A = szAspect(c, cur);
        $("szRow").innerHTML = '<div class="szimg" data-a="' + A.toFixed(4) + '" style="aspect-ratio:' + A.toFixed(4) + '"><img alt="' + esc(cur.n) + '" decoding="async" draggable="false" style="width:' + (100 / w).toFixed(3) + "%;left:" + (-r[0] / w * 100).toFixed(3) + "%;top:" + (-r[1] / hh * 100).toFixed(3) + '%"></div>';
        var eid = c.e.id, tok = sig;
        pack(eid, pgSf(c.e.pages[cur.pi])).then(function(buf){
          if (win.dataset.sig !== tok) return;
          var img = $("szRow").querySelector("img"); if (img) img.src = pageURL(eid, cur.pi, buf);
        }).catch(function(){ if (win.dataset.sig === tok) szHint("資料の画像を読み込めませんでした。開き直してください。"); });
      }
    }
    S.szList = items;
    szPlace();
  }
  function szSetOn(on){
    var c = szCtx(); if (!c) return;
    if (szItems(c).length) { S.szOn = on; lsSet("ktx:sz", S.szOn); } else S.szAsk = on;
    szUpdate();
  }
  $("szBtn").addEventListener("click", function(){ szSetOn($("szWin").hidden); });
  $("szHide").addEventListener("click", function(){ szSetOn(false); });
  $("szTabs").addEventListener("click", function(ev){ var b = ev.target.closest("[data-szsel]"); if (!b) return; S.szSel = +b.dataset.szsel; szUpdate(); });
  /* 拡大：小窓の資料を切り出した画像にして、画面いっぱいの拡大（src/zoom.js）で開く。この大問の資料が何枚かあれば ‹ › で切り替えられる。
     切り出した画像は回・ページ・範囲ごとにこの画面を開いている間だけ取っておく */
  var SZCROP = {};
  function szCrop(eid, pi, url, r){
    var key = eid + "|" + pi + "|" + r.join(",");
    if (!SZCROP[key]) SZCROP[key] = new Promise(function(ok, ng){
      var im = new Image();
      im.onload = function(){
        var b = cropBox(r, im.naturalWidth, im.naturalHeight), cv = document.createElement("canvas");
        cv.width = b[2]; cv.height = b[3];
        var ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, b[2], b[3]);
        ctx.drawImage(im, b[0], b[1], b[2], b[3], 0, 0, b[2], b[3]);
        cv.toBlob(function(bl){ if (bl) ok(URL.createObjectURL(bl)); else ng(new Error("crop")); }, "image/png");
      };
      im.onerror = function(){ ng(new Error("img")); };
      im.src = url;
    }).catch(function(err){ delete SZCROP[key]; throw err; });
    return SZCROP[key];
  }
  function szZoom(){
    var c = szCtx(), list = (S.szList || []).slice(), sel = S.szSel; if (!c || !list.length) return;
    var eid = c.e.id;
    Promise.all(list.map(function(x){
      return pack(eid, pgSf(c.e.pages[x.pi])).then(function(buf){ return szCrop(eid, x.pi, pageURL(eid, x.pi, buf), x.r); }).catch(function(){ return ""; });
    })).then(function(urls){
      var items = [], start = 0;
      list.forEach(function(x, i){ if (!urls[i]) return; if (i === sel) start = items.length; items.push({ src:urls[i], alt:x.n + (x.q && x.q.length ? "（" + x.q.map(function(n){ return "問" + n; }).join("・") + "）" : "") }); });
      if (!items.length) { szHint("資料の画像を読み込めませんでした。開き直してください。"); return; }
      openZoom(items, start);
    });
  }
  $("szZoom").addEventListener("click", szZoom);
  $("szRow").addEventListener("click", function(ev){ if (ev.target.closest(".szimg")) szZoom(); });
  $("szGo").addEventListener("click", function(){
    var x = (S.szList || [])[S.szSel];
    if (x && pageEl(x.pi)) scrollToPos(x.pi, Math.max(0, x.r[1] - 0.02), true); else if (x) szHint("この資料のページは、今開いている冊子の中にありません。");
  });
  $("szDel").addEventListener("click", function(){
    var d = $("szDel"), x = (S.szList || [])[S.szSel];
    if (!x || x.mine == null) return;
    if (!d.dataset.arm) { d.dataset.arm = "1"; d.textContent = "消す？"; d.classList.add("warn"); setTimeout(function(){ if (d.dataset.arm) { delete d.dataset.arm; d.textContent = "消す"; d.classList.remove("warn"); } }, 3000); return; }
    var c = szCtx(); if (!c) return;
    var a = szMine(c); a.splice(x.mine, 1);
    if (a.length) lsSet(c.key, a); else lsDel(c.key);
    S.szSel = Math.max(0, S.szSel - 1); szUpdate();
  });
  /* 小窓を動かす（上の帯）・幅を変える（右下の角）・つまみを動かす（動かさずに離したら開く） */
  function szDragger(el, onMove, onEnd){
    el.addEventListener("pointerdown", function(e){
      if (e.button > 0 || e.target.closest(".fw-b")) return;   /* 小窓の操作ボタンからは動かさない（資料の切り替えボタンからは動かせる） */
      if (e.pointerType !== "mouse") e.preventDefault();
      var st = { id:e.pointerId, x:e.clientX, y:e.clientY, moved:false, r:$("szWin").hidden ? $("szTab").getBoundingClientRect() : $("szWin").getBoundingClientRect() };
      function mv(ev){
        if (ev.pointerId !== st.id) return;
        var dx = ev.clientX - st.x, dy = ev.clientY - st.y;
        if (!st.moved && Math.abs(dx) + Math.abs(dy) > 6) { st.moved = true; try { el.setPointerCapture(st.id); } catch (_) {} }   /* 動かし始めてからつかむ（軽いタップはそのまま中のボタンに届く。それまでの動きは window で受ける） */
        if (st.moved) { ev.preventDefault(); onMove(st, dx, dy); }
      }
      function up(ev){
        if (ev.pointerId !== st.id) return;
        window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
        if (st.moved) { S.szNoClick = true; setTimeout(function(){ S.szNoClick = false; }, 0); }
        onEnd(st, ev.type === "pointercancel");
      }
      window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    });
  }
  /* 動かしたあとの click（資料の切り替えボタン・つまみ）は無視する */
  ["szHead", "szTab"].forEach(function(id){ $(id).addEventListener("click", function(e){ if (S.szNoClick) { e.stopImmediatePropagation(); e.preventDefault(); S.szNoClick = false; } }, true); });
  function szMoveTo(st, dx, dy){
    var vw = window.innerWidth, vh = window.innerHeight, w = st.r.width, h = st.r.height;
    var x = Math.max(4, Math.min(st.r.left + dx, vw - w - 4)), y = Math.max(4, Math.min(st.r.top + dy, vh - h - 4));
    [$("szWin"), $("szTab")].forEach(function(el){ el.style.left = Math.round(x) + "px"; el.style.top = Math.round(y) + "px"; });
  }
  szDragger($("szHead"), szMoveTo, function(st){ if (st.moved) { szSaveG(); szPlace(); } });
  szDragger($("szTab"), szMoveTo, function(st){ if (st.moved) szSaveG(); });
  $("szTab").addEventListener("click", function(){ szSetOn(true); });
  szDragger($("szRs"), function(st, dx){
    var w = Math.max(SZMINW, Math.min(st.r.width + dx, window.innerWidth - st.r.left - 4));
    $("szWin").style.width = Math.round(w) + "px";
  }, function(st){ if (st.moved) { szSaveG(); szPlace(); szSaveG(); } });
  window.addEventListener("resize", function(){ if (!$("szBtn").hidden) szPlace(); });
  /* 範囲を切り取る：オンの間は、ページの上のドラッグを書き込みではなく範囲の選択にする */
  var szDrag = null;
  function szCutOff(){
    if (szDrag) { szDrag.el.remove(); szDrag = null; }
    if (!S.szCut) return;
    S.szCut = false; document.body.classList.remove("sz-cut");
    var b = $("szCut"); b.setAttribute("aria-pressed", "false"); b.textContent = "切り取る"; szHint("");
  }
  $("szCut").addEventListener("click", function(){
    if (S.szCut) { szCutOff(); szUpdate(); return; }
    var c = szCtx(); if (!c) return;
    if (szMine(c).length >= SZMAX) { szHint("切り取りは1つの大問に " + SZMAX + " つまでです。いらないものを × で消してください。"); return; }
    S.szCut = true; document.body.classList.add("sz-cut");
    var b = $("szCut"); b.setAttribute("aria-pressed", "true"); b.textContent = "やめる";
    szHint("出したい範囲をドラッグで囲んでください。");
  });
  function szPt(e, pg){ var r = pg.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; }
  function szBoxOf(g){ return [Math.min(g.a[0], g.b[0]), Math.min(g.a[1], g.b[1]), Math.max(g.a[0], g.b[0]), Math.max(g.a[1], g.b[1])]; }
  function szDraw(){ var q = szBoxOf(szDrag), st = szDrag.el.style; st.left = q[0] * 100 + "%"; st.top = q[1] * 100 + "%"; st.width = (q[2] - q[0]) * 100 + "%"; st.height = (q[3] - q[1]) * 100 + "%"; }
  stack.addEventListener("pointerdown", function(e){
    if (!S.szCut) return;
    e.stopImmediatePropagation(); e.preventDefault();
    var pg = e.target.closest(".pg"); if (!pg || szDrag || pinch || zg) return;
    try { pg.setPointerCapture(e.pointerId); } catch (_) {}
    var el = document.createElement("div"); el.className = "szsel"; pg.appendChild(el);
    var p = szPt(e, pg); szDrag = { id:e.pointerId, pg:pg, k:+pg.dataset.k, a:p, b:p, el:el }; szDraw();
  }, true);
  stack.addEventListener("pointermove", function(e){
    if (!S.szCut) return;
    e.stopImmediatePropagation();
    if (!szDrag || e.pointerId !== szDrag.id) return;
    e.preventDefault();
    if (pinch || zg) { szDrag.el.remove(); szDrag = null; return; }
    szDrag.b = szPt(e, szDrag.pg); szDraw();
  }, true);
  function szEnd(e){
    if (!S.szCut) return;
    e.stopImmediatePropagation();
    if (!szDrag || e.pointerId !== szDrag.id) return;
    var g = szDrag; szDrag = null; g.el.remove();
    if (e.type === "pointercancel") return;
    g.b = szPt(e, g.pg); var q = szBoxOf(g).map(function(v){ return Math.round(v * 10000) / 10000; });
    if (q[2] - q[0] < 0.04 || q[3] - q[1] < 0.03) { szHint("範囲が小さすぎます。もう少し大きく囲んでください。"); return; }
    var c = szCtx(); if (!c) return;
    var a = szMine(c).map(function(x){ return { pi:x.pi, r:x.r }; }); a.push({ pi:g.k, r:q });
    if (!lsSet(c.key, a)) { szHint("保存できませんでした。"); return; }
    S.szOn = true; lsSet("ktx:sz", true);
    S.szSel = szFixed(c).length + a.length - 1;   /* 足した切り取りを出す */
    szCutOff(); szUpdate();
  }
  stack.addEventListener("pointerup", szEnd, true);
  stack.addEventListener("pointercancel", szEnd, true);
  document.addEventListener("keydown", function(e){ if (e.key === "Escape" && S.szCut) { szCutOff(); szUpdate(); } });

  /* ---------- 数表（数学：冊子についている正規分布表・三角比の表・常用対数表・平方根の表。原子量と同じく道具の列の下に出す） ---------- */
  /* 冊子の画像は切り抜けないので、src/suhyo.js の計算した値で冊子と同じ形の表を作る。どの回にどの表があるかも src/suhyo.js。
     表示のオン・オフは ktx:nt（はじめはオフ。原子量と同じ）、最後に選んだ表は ktx:ntk（{ x, y }：ⅠA・ⅡBC ごと）、大きさは ktx:ntz（s・m・l）。 */
  var NTH = { s:26, m:40, l:62 };   /* 表の高さの上限（画面の高さに対する %） */
  var NT_SHORT = SUHYO_SHORT;   /* 切り替えのボタンの短い名前（勉強ホームと同じ src/suhyo-core.ts） */
  S.ntOn = !!lsGet("ktx:nt", false);
  S.ntK = (function(o){ return o && typeof o === "object" && !Array.isArray(o) ? o : {}; })(lsGet("ktx:ntk", {}));   /* 数学ⅠA（x）・数学ⅡBC（y）ごとに最後に選んだ表 */
  S.ntZ = (function(z){ return NTH[z] ? z : "m"; })(lsGet("ktx:ntz", "m"));
  function ntList(){ var e = S.sess && S.EX[S.sess.eid]; return e ? suhyoFor(e.id) : []; }
  function ntHtml(t){
    var h = "", i, j, r, blk;
    function tbl(head, rows){ return '<table class="ntt"><thead><tr>' + head.map(function(x){ return "<th>" + x + "</th>"; }).join("") + "</tr></thead><tbody>" + rows.join("") + "</tbody></table>"; }
    function tr(th, tds){ return "<tr><th>" + th + "</th>" + tds.map(function(x){ return "<td>" + x + "</td>"; }).join("") + "</tr>"; }
    if (t.k === "norm") {
      var cols = ["0.00", "0.01", "0.02", "0.03", "0.04", "0.05", "0.06", "0.07", "0.08", "0.09"], rows = [];
      for (i = 0; i < t.rows; i++) rows.push(tr((i / 10).toFixed(1), NORM.slice(i * 10, i * 10 + 10)));
      h += '<p class="ntnote"><svg class="ntfig" viewBox="0 0 120 54" aria-hidden="true"><path d="M60 8 C 72 8 78 30 92 42 C 100 48 108 49 116 50 L 116 50 L 4 50 C 12 49 20 48 28 42 C 42 30 48 8 60 8 Z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M60 8 C 66 8 70 16 74 24 L 74 50 L 60 50 Z" fill="currentColor" opacity=".35"/><line x1="2" y1="50" x2="118" y2="50" stroke="currentColor" stroke-width="1"/><text x="57" y="53.5" font-size="5">0</text><text x="71" y="53.5" font-size="5">' + t.v + "</text></svg>" +
        "次の表は，標準正規分布の分布曲線における右図の灰色部分の面積の値をまとめたものである。</p>" + tbl([t.v].concat(cols), rows);
    } else if (t.k === "sankaku") {
      blk = [[0, 44], [45, 90]];
      h += '<div class="ntblks">' + blk.map(function(b){
        var rows = [];
        for (i = b[0]; i <= b[1]; i++) rows.push(tr(i + "°", TRIG.slice(i * 3, i * 3 + 3)));
        return tbl(["角", "正弦<br>（sin）", "余弦<br>（cos）", "正接<br>（tan）"], rows);
      }).join("") + "</div>";
    } else if (t.k === "log") {
      blk = [[10, 54], [55, 99]];
      h += '<div class="ntblks">' + blk.map(function(b){
        var rows = [];
        for (r = b[0]; r <= b[1]; r++) { j = (r - 10) * 10; rows.push(tr((r / 10).toFixed(1), LOG.slice(j, j + 10))); }
        return tbl(["数", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9"], rows);
      }).join("") + "</div>";
    } else if (t.k === "heiho") {
      blk = [[1, 25], [26, 50]];
      h += '<div class="ntblks">' + blk.map(function(b){
        var rows = [];
        for (i = b[0]; i <= b[1]; i++) rows.push(tr(String(i), [SQRT[i - 1]]));
        return tbl(["<i>n</i>", "√<span class=\"ntov\"><i>n</i></span>"], rows);
      }).join("") + "</div>";
    }
    return h;
  }
  function ntUpdate(){
    var list = ntList(), btn = $("ntBtn"), box = $("ntBox"), e = S.sess && S.EX[S.sess.eid];
    if (!list.length) { btn.hidden = true; box.hidden = true; box.dataset.sig = ""; return; }
    var sk = e.id.charAt(0), cur = list.filter(function(t){ return t.k === S.ntK[sk]; })[0] || list[0];
    btn.hidden = false; btn.textContent = list.length === 1 ? SUHYO_NAME[list[0].k] : "数表";
    btn.title = list.map(function(t){ return SUHYO_NAME[t.k]; }).join("・") + "を、この下に出す";
    btn.setAttribute("aria-pressed", String(S.ntOn)); box.hidden = !S.ntOn;
    if (!S.ntOn) return;
    $("ntTabs").hidden = list.length < 2;
    $("ntTabs").innerHTML = list.map(function(t){ return '<button type="button" data-ntk="' + t.k + '" aria-pressed="' + (t === cur) + '" title="' + SUHYO_NAME[t.k] + '">' + NT_SHORT[t.k] + "</button>"; }).join("");
    document.querySelectorAll("[data-ntz]").forEach(function(b){ b.setAttribute("aria-pressed", String(b.dataset.ntz === S.ntZ)); });
    var w = $("ntWrap"); w.style.maxHeight = NTH[S.ntZ] + "vh";
    var sig = e.id + "|" + cur.k + "|" + (cur.rows || "") + (cur.v || "");
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig; w.innerHTML = '<p class="ntttl">' + SUHYO_NAME[cur.k] + "</p>" + ntHtml(cur); w.scrollTop = 0;
  }
  $("ntBtn").addEventListener("click", function(){ S.ntOn = !S.ntOn; lsSet("ktx:nt", S.ntOn); ntUpdate(); });
  $("ntTabs").addEventListener("click", function(ev){ var b = ev.target.closest("[data-ntk]"), e = S.sess && S.EX[S.sess.eid]; if (!b || !e) return; S.ntK[e.id.charAt(0)] = b.dataset.ntk; lsSet("ktx:ntk", S.ntK); ntUpdate(); });
  document.querySelectorAll("[data-ntz]").forEach(function(b){ b.addEventListener("click", function(){ S.ntZ = b.dataset.ntz; lsSet("ktx:ntz", S.ntZ); ntUpdate(); }); });
  /* 値をタップすると、その行と列の見出しに色をつける（読み違えを防ぐ） */
  $("ntWrap").addEventListener("click", function(ev){
    var td = ev.target.closest("td"), w = $("ntWrap");
    w.querySelectorAll(".on").forEach(function(x){ x.classList.remove("on"); });
    if (!td) return;
    var tr = td.parentNode, ci = Array.prototype.indexOf.call(tr.children, td), tb = td.closest("table");
    td.classList.add("on"); tr.classList.add("on");
    var th = tb.tHead && tb.tHead.rows[0].children[ci]; if (th) th.classList.add("on");
  });

  /* ---------- 国語：本文と設問を切り替える（src/kv.js。2026-12-12 ユーザーの希望） ----------
     1つの大問を開いたとき、帯の「全体・本文・設問」で、本文のページだけ・設問のページだけを出す。
     見ていた位置は本文・設問ごとに覚えておき、切り替えると戻る（S.kvPos：右端からの距離）。
     一度「本文」か「設問」を選ぶと、次に開く大問は「本文」から始まる（この端末に ktx:kv）。「全体」を選ぶと元に戻る。
     書き込み・記録は変えない（ページを隠して、境目のページの見せる幅を変えるだけ）。 */
  S.kvSp = null; S.kvView = "all"; S.kvPos = {};
  var KVINK = {};   /* 回-ページ → 境目より右に字があるか（画像を一度見たら覚える） */
  function kvOne(){ var s = S.sess; return !!s && (s.type === "b" || (s.type === "t" && !!s.dais && s.dais.length === 1)); }
  function kvNoInk(sp){   /* 境目より右に字が無い：そのページはまるごと設問 */
    sp.b = null; sp.hon = sp.hon.filter(function(k){ return k !== sp.mid; });
    return sp.hon.length ? sp : null;
  }
  function kvInit(e, pis, marks){
    var sp = e.s === "koku" && S.hz && kvOne() ? kvSplit(pis, marks) : null;
    if (sp && sp.b !== null && KVINK[e.id + "-" + sp.mid] === false) sp = kvNoInk(sp);
    S.kvSp = sp; S.kvPos = {};
    S.kvView = sp && lsGet("ktx:kv", false) ? "hon" : "all";
    kvMark();
  }
  function kvMark(){
    pages().forEach(function(pg){
      var sh = kvShow(S.kvSp, S.kvView, +pg.dataset.k);
      pg.hidden = !sh; pg.dataset.cut = sh ? sh.cut : ""; pg.dataset.keep = sh ? String(sh.keep) : "1";
    });
    kvUi();
  }
  function kvUi(){
    var on = !!(S.kvSp && S.sess);
    $("kvSeg").hidden = !on;
    document.querySelectorAll("[data-kv]").forEach(function(b){ b.setAttribute("aria-pressed", String(on && b.dataset.kv === S.kvView)); });
  }
  function kvFromRight(){ return Math.max(0, sc.scrollWidth - sc.clientWidth - sc.scrollLeft); }
  function kvToRight(r){ sc.scrollLeft = Math.max(0, sc.scrollWidth - sc.clientWidth - (r || 0)); }
  /* 切り替える。keep：今の位置を右端からの距離のまま保つ（境目のページだけが変わったとき） */
  function kvSet(v, how){
    if (!S.kvSp || !S.sess) v = "all";
    var r = kvFromRight();
    if (S.kvView !== v) S.kvPos[S.kvView] = r;
    S.kvView = v; hzT = null;
    kvMark(); layout();
    if (how === "keep") kvToRight(r); else if (how !== "none") kvToRight(S.kvPos[v] || 0);
  }
  $("kvSeg").addEventListener("click", function(ev){
    var b = ev.target.closest("[data-kv]"); if (!b || !S.kvSp) return;
    var v = b.dataset.kv; if (v === S.kvView) return;
    lsSet("ktx:kv", v !== "all");
    kvSet(v);
  });
  /* 今の切り替えで見えない所（問の印・先頭など）へ動くときは、それが見える方に切り替える */
  function kvReveal(pi, x){
    var sp = S.kvSp; if (!sp || S.kvView === "all") return;
    var sh = kvShow(sp, S.kvView, pi), hasX = typeof x === "number";
    if (sh && !(hasX && sh.cut === "l" && x < sp.b) && !(hasX && sh.cut === "r" && x > sp.b)) return;
    var inQ = sp.q.indexOf(pi) >= 0 && !(pi === sp.mid && sp.b !== null && hasX && x > sp.b);
    kvSet(inQ ? "q" : "hon", "none");
  }
  /* 境目のページの画像を読んだら、境目より右に字があるかを見る。無ければそのページはまるごと設問にする */
  function kvCheck(eid, pg){
    var sp = S.kvSp, key = eid + "-" + sp.mid; if (sp.b === null || KVINK[key] != null) return;
    var img = pg.querySelector("img"), b = sp.b;
    function look(){
      if (S.kvSp !== sp || !img.naturalWidth) return;
      try {
        var w = 240, h = Math.max(1, Math.round(w * img.naturalHeight / img.naturalWidth)), c = document.createElement("canvas");
        c.width = w; c.height = h; var ctx = c.getContext("2d"); ctx.drawImage(img, 0, 0, w, h);
        KVINK[key] = inkRight(ctx.getImageData(0, 0, w, h).data, w, h, b);
      } catch (_) { return; }
      if (KVINK[key] === false && S.kvSp === sp) { S.kvSp = kvNoInk(sp); if (!S.kvSp) S.kvView = "all"; kvSet(S.kvView, "keep"); }
    }
    if (img.complete && img.naturalWidth) look(); else img.addEventListener("load", look, { once:true });
  }

  /* ---------- 冊子を並べる ---------- */
  function buildPaper(eid, pis, marks){
    var e = S.EX[eid]; setHz(e.s === "koku");
    if (e.kana) marks = [];   /* 数学・情報は冊子に空欄（ア・イウ…）の枠があるので、設問の印は重ねない */
    stack.innerHTML = pis.map(function(pi, i){
      var ar = e.pages[pi][2];
      var mk = (marks || []).filter(function(m){ return m.pi === pi; }).map(function(m){ return '<span class="qmark' + (m.est ? " est" : "") + (m.x != null ? " vx" : "") + '" style="' + (m.x != null ? "left:" + (m.x * 100).toFixed(2) + "%;" : "") + "top:" + (m.y * 100).toFixed(2) + '%">' + esc(m.t) + "</span>"; }).join("");
      return '<div class="pg" data-k="' + pi + '" data-ar="' + ar + '"><img alt="' + esc(exFull(e) + " 問題冊子 " + (i + 1) + "ページ目") + '" decoding="async" draggable="false">' + mk + '<span class="pnum">' + (i + 1) + "/" + pis.length + "</span></div>";
    }).join("");
    kvInit(e, pis, marks);
    $("empty").hidden = true; sc.hidden = false;
    awUpdate(); szUpdate(); ntUpdate();
    layout();
    if (S.hz) {   /* 1ページ目（右端）から。冊子がまるごと見えるように、はじめに一度だけ下へ合わせる */
      hzT = null; sc.scrollLeft = sc.scrollWidth;
      requestAnimationFrame(function(){ var r = stack.getBoundingClientRect(), lim = ($("tools").offsetHeight || 50) + 22; if (r.bottom > window.innerHeight || r.top < lim) window.scrollTo(window.scrollX, window.scrollY + r.top - lim); });
    }
    var token = (S.paperTok = (S.paperTok || 0) + 1);
    var sfs = {}; pis.forEach(function(pi){ sfs[pgSf(e.pages[pi])] = 1; });
    Object.keys(sfs).forEach(function(sf){
      pack(eid, sf).then(function(buf){
        if (token !== S.paperTok) return;
        pages().forEach(function(pg){ var k = +pg.dataset.k; if (pgSf(e.pages[k]) === sf) { pg.querySelector("img").src = pageURL(eid, k, buf); if (S.kvSp && k === S.kvSp.mid) kvCheck(eid, pg); } });
      }).catch(function(){ if (token === S.paperTok) { $("empty").textContent = "問題冊子の画像を読み込めませんでした。ページを開き直してください。"; $("empty").hidden = false; } });
    });
  }
  function scrollToPos(pi, y, smooth, x){
    kvReveal(pi, x);
    var pg = pageEl(pi); if (!pg) return;
    var r = pg.getBoundingClientRect(), th = $("tools").offsetHeight || 50;
    if (S.hz) {   /* 横並び：ページの右端（問の列）が見える所まで左右に動かす */
      hzT = null;
      var sr = sc.getBoundingClientRect(), cw = sc.clientWidth, L = sc.scrollLeft + r.left - sr.left - sc.clientLeft, tx;
      if (r.width <= cw - 16 || x == null) tx = L + r.width - cw + 8;
      else tx = Math.max(L - 8, Math.min(L + r.width - cw + 8, L + x * r.width - cw * 0.85));
      sc.scrollTo({ left:Math.max(0, tx), behavior:smooth ? "smooth" : "auto" });
    } else
    sc.scrollLeft = 0;
    window.scrollTo({ top:Math.max(0, window.scrollY + r.top + y * r.height - th - 22), behavior:smooth ? "smooth" : "auto" });
  }
  function scrollToQ(qid, smooth){ var q = S.Q[qid]; if (q) scrollToPos(q.pi, q.y, smooth, q.x); }

  /* ---------- 設問別（2021年以前） ---------- */
  function daiOf(eid, n){ var e = S.EX[eid]; return e ? e.dai.filter(function(x){ return x.n === n; })[0] : null; }
  function isB(e){ return !!e && (e.mode === "b" || !!e.bd); }   /* 大問別で解ける回：b（国語・英語・数学の2021年以前）と、通しの回で bd:1 のもの（国語・英語・数学・リスニング・情報の通しの回） */
  function isD(e){ return !!e && (e.mode === "d" || (!!e.qd && !isB(e))); }   /* 1問ずつ解ける回：d（物理・化学などの設問別）と、通しの回で qd:1 のもの（物理・化学・生物・日本史・公共，倫理の通しの回） */
  function isDrill(e){ return !!e && (isD(e) || isB(e)); }   /* d：物理・化学の設問別、b：国語などの大問別 */
  function drillExams(){ return S.data.exams.filter(function(e){ return e.s === S.subj && isDrill(e); }); }
  function hitQ(id){ return tyHit(id) && !(S.noOld && dhOf(id) && dhOf(id).k && !(S.sess && S.sess.qid === id)) && (!S.filt.length || S.Q[id].t.some(function(t){ return S.filt.indexOf(t) >= 0; })) && (!revOn() || !!RQ()[id] || !!(S.sess && S.sess.qid === id)); }

  /* ---------- 類題で復習（物理・化学）：点数は中だけで使い、画面には「復習」の印だけを出す ---------- */
  var REVP = [3, 2, 2, 1, 1, 1], REV_PTS = 4, REV_N = 2;
  var REV_W = { mis:1, pt:0.5 };   /* 答えが違った問（×）は1、根拠だけが怪しかった問（△）は半分として数える */
  function revOn(){ return !!S.revOnly; }
  /* 間違えた問：id → { d:間違えた日, w:重み（×は1、△は0.5） }。結果は、いちばん新しいもの（latestOf。通しも設問別・大問別も、選ばなかった選択問題を除くのも同じ決まり） */
  function wrongQs(){
    var W = {};
    S.QORD.forEach(function(id){
      var e = S.EX[S.Q[id].e]; if (e.s !== S.subj || !(e.mode === "t" || isDrill(e))) return;
      var h = latestOf(id), r = S.rec[id]; if (!h || !h.max) return;
      if (h.got < h.max) W[id] = { d:h.d || today(), w:REV_W.mis };
      else if (r && isDrill(e) && hasX(r)) W[id] = { d:h.d || today(), w:REV_W.pt };   /* 正解でも×の根拠があれば、半分の間違いとして数える */
    });
    return W;
  }
  function ordQ(a, b){ return S.QORD.indexOf(a) - S.QORD.indexOf(b); }
  function isPt(id){ var o = S.RW && S.RW[id]; return !!o && o.w < 1; }
  /* どの間違いの類題か：×を先、△を後に（それぞれ問の順） */
  function ordFrom(a, b){ return (isPt(a) ? 1 : 0) - (isPt(b) ? 1 : 0) || ordQ(a, b); }
  function revQ(){
    var out = {}; if (!S.REV || !S.data) return out;
    var W = wrongQs(), B = {};
    S.RW = W;
    /* 小問に分けた問（src/split.js）は類題の並びが元の問と同じなので、同じ元の問の小問をいくつ間違えても、点と数は1問分（重いほう）。
       類題が小問に分けた問なら、その小問ぜんぶに印を付ける（点は1問分） */
    var sum = function(m){ return Object.keys(m).reduce(function(s0, x){ return s0 + m[x]; }, 0); };
    Object.keys(W).forEach(function(qid){
      var w = W[qid].w, g = S.Q[qid].pa || qid;
      (S.REV[qid] || []).forEach(function(t, i){
        var ts = S.SPL[t] || [t], q = S.Q[ts[0]]; if (!q) return;
        var k = q.e + "-" + q.d, o = B[k] || (B[k] = { pv:{}, gw:{}, from:{}, qs:{} }), pk = g + ">" + t;
        o.pv[pk] = Math.max(o.pv[pk] || 0, (REVP[i] || 0) * w); o.gw[g] = Math.max(o.gw[g] || 0, w);
        o.from[qid] = w; ts.forEach(function(x){ (o.qs[x] || (o.qs[x] = [])).push(qid); });
      });
    });
    Object.keys(B).forEach(function(k){
      var o = B[k], n = sum(o.gw);
      if (n < REV_N || sum(o.pv) < REV_PTS) return;
      Object.keys(o.qs).forEach(function(t){
        var fr = o.qs[t], last = fr.reduce(function(m, x){ return W[x].d > m ? W[x].d : m; }, "");
        var r = S.rec[t], h = r && r.hist.length ? r.hist[r.hist.length - 1] : null;
        if (h && r.done && h.d >= last) return;   /* 間違えた日より後に解いた問は印を外す */
        var mis = fr.filter(function(x){ return W[x].w >= 1; }).length, wsum = fr.reduce(function(s0, x){ return s0 + W[x].w; }, 0);
        out[t] = { from:fr.slice().sort(ordFrom), n:n, mis:mis, w:wsum };
      });
    });
    return out;
  }
  /* 類題で復習の並び：つながる×の数 → 大問のつながる間違いの数 → この問につながる間違いの数 → 問の順 */
  function rvCmp(M){ return function(a, b){ return M[b].mis - M[a].mis || M[b].n - M[a].n || M[b].w - M[a].w || ordQ(a, b); }; }
  function RQ(){ if (!S.RQ) S.RQ = revQ(); return S.RQ; }
  function rqOf(id){ return RQ()[id] || null; }
  function fromText(from){ return from.slice(0, 3).map(function(id){ return qRef(S.Q[id]) + (isPt(id) ? "（△）" : ""); }).join("、") + (from.length > 3 ? " ほか" : ""); }
  /* 前後の問は同じ回の中だけ（絞り込み中はその分野の問だけ） */
  function examNav(){ var e = S.EX[S.sess.eid], L = []; e.dai.forEach(function(d){ d.qs.forEach(function(id){ if (hitQ(id)) L.push(id); }); }); return L; }
  function neighbor(dir){ var rn = runAt(dir); if (rn !== undefined) return rn ? "run" : null; var L = examNav(), i = L.indexOf(S.sess.qid), j = i + dir; return i >= 0 && j >= 0 && j < L.length ? L[j] : null; }
  function stepQ(dir){ var k = neighbor(dir); if (k === "run") runGo(dir); else if (k) openQ(k); }
  /* ---------- 復習の続き：復習の画面から開いた問は、前・次で復習の問だけを（回をまたいで）順に出す ----------
     並びは復習の画面と同じ（今日の解き直し → 類題で復習）。「解き直して正解した問」から開いたときは、その一覧の中だけで進む。
     開いた時点の並びを覚えておき、一覧や別の画面へ移ったら終わる。
     S.run = { list:[{ q:設問id } または { bd:"回-大問" }] } */
  function runItems(lists){
    var L = [], seen = {};
    lists.forEach(function(id){ $(id).querySelectorAll("[data-q],[data-bd]").forEach(function(b){ var k = b.dataset.q ? "q:" + b.dataset.q : "b:" + b.dataset.bd; if (seen[k]) return; seen[k] = 1; L.push(b.dataset.q ? { q:b.dataset.q } : { bd:b.dataset.bd }); }); });
    return L;
  }
  function runPos(){
    var s = S.sess, L = S.run && S.run.list; if (!s || !L || (s.type !== "d" && s.type !== "b")) return -1;
    function hit(it){ if (s.type === "d") return it.q === s.qid; var q = it.q ? S.Q[it.q] : null; return (q ? q.e + "-" + q.d : it.bd) === s.eid + "-" + s.d; }
    if (L[S.run.i] && hit(L[S.run.i])) return S.run.i;   /* 同じ大問に復習の問が2つあるときも、今の位置で数える */
    for (var i = 0; i < L.length; i++) if (hit(L[i])) return i;
    return -1;
  }
  /* 復習の続きの中なら、前・次の問（なければ null）。続きの中でなければ undefined */
  function runAt(dir){ var i = runPos(); if (i < 0) return undefined; var j = i + dir; return j >= 0 && j < S.run.list.length ? S.run.list[j] : null; }
  function runGo(dir){ var it = runAt(dir); if (!it) return; S.run.i = runPos() + dir; if (it.q) openQ(it.q); else openBKey(it.bd); }
  function runLabel(){ var i = runPos(); return i < 0 ? "" : '<span class="runpos">復習 ' + (i + 1) + " / " + S.run.list.length + "</span>"; }
  $("v-r").addEventListener("click", function(ev){
    var b = ev.target.closest("#rDue [data-q], #rDue [data-bd], #rRv [data-q], #rRv [data-bd], #rOk [data-q], #rOk [data-bd]");
    if (!b) return;
    var L = runItems(b.closest("#rOk") ? ["rOk"] : ["rDue", "rRv"]), k = b.dataset.q ? "q:" + b.dataset.q : "b:" + b.dataset.bd;
    S.run = { list:L, i:L.map(function(x){ return x.q ? "q:" + x.q : "b:" + x.bd; }).indexOf(k) };   /* このあと document の受け手が問を開く */
  });
  function openQ(qid){
    var q = S.Q[qid]; if (!q || recWait()) return;   /* 記録が届くまでは開かない（connect の上の recWait） */
    if (isB(S.EX[q.e])) { if (S.sess && S.sess.type === "b" && S.sess.eid === q.e && S.sess.d === q.d) bFocus(qid, true); else openB(q.e, q.d, qid); return; }   /* 国語・数学などは大問ごと開く */
    if (!isD(S.EX[q.e])) return;   /* 通しだけの回の問は1問ずつでは開かない（qd:1 の通しの回は開ける） */
    var e = S.EX[q.e], d = daiOf(q.e, q.d);
    leaveSession();
    if (e.s !== S.subj) setSubj(e.s, true);
    S.sess = { type:"d", eid:e.id, d:d.n, qid:qid };
    var r0 = S.rec[qid]; if (r0 && r0.done) S.sess.fresh = true;   /* 答え合わせ済み：前回を隠して白紙で出す（freshBar） */
    tmStart();
    kkLoad(e.id);
    setView("y", true);
    renderQHead();
    var marks = d.qs.map(function(id){ var x = S.Q[id]; return { pi:x.pi, y:x.y, est:x.est, t:dLab(x) + (x.est ? "（目安）" : "") }; });
    buildPaper(e.id, d.pages, marks); if (S.sess.fresh) noInk(); else loadInk("q-" + qid);
    renderDrawer(true); $("drBody").scrollTop = 0;
    setHash("q-" + qid);
    requestAnimationFrame(function(){ scrollToQ(qid, false); });
  }
  /* ---------- 判断の根拠（根拠ごとに○×、設問全体で○△×） ---------- */
  S.KK = {};
  function kkLoad(eid){
    if (S.KK[eid] !== undefined || !isDrill(S.EX[eid])) return;
    S.KK[eid] = null;   /* 読み込み中 */
    env.fetchPlain("data/kk/" + eid + ".json", { cache:"no-cache" }).then(function(r){ return r.ok ? r.json() : {}; }).catch(function(){ return {}; }).then(function(j){
      S.KK[eid] = j && typeof j === "object" ? j : {};
      if (S.sess && S.sess.type === "d" && S.Q[S.sess.qid].e === eid) { renderQHead(); renderDrawerD(true); }
      else if (S.sess && S.sess.type === "b" && S.sess.eid === eid) { var sy = $("drBody").scrollTop; renderBHead(); renderDrawerB(); $("drBody").scrollTop = sy; }
    });
  }
  /* 根拠：配列＝ある、false＝まだない、undefined＝読み込み中 */
  function kkOf(id){ var q = S.Q[id], m = S.KK[q.e]; if (!isDrill(S.EX[q.e])) return false; if (!m) return undefined; var x = m[id]; return x && Array.isArray(x.g) && x.g.length ? x : false; }
  function oxCount(r){ var c = { o:0, t:0, x:0 }; Object.keys(r.ox || {}).forEach(function(k){ c[r.ox[k]]++; }); return c; }
  function hasX(r){ return !!r && r.done && oxCount(r).x > 0; }
  /* 解き直しの予定（画面で使うもの）。前に答え合わせした△の問は、保存した予定がなくても入れる（src/redo.js） */
  function rsOf(r){ return r ? effRedo(r, oxCount(r).x, today(), addDays) : null; }
  /* 解き直しに入っている（前に入っていた）なら、入ったことがある印（wr）を付ける。「解き直して正解した問」に使う（src/redo.js） */
  function noteWr(r){ if (r && !r.wr && (rsOf(r) || wasRedo(r))) r.wr = true; }
  function okRedo(id){ var r = S.rec[id]; return !!r && clearedRedo(r, oxCount(r).x, rsOf(r)); }
  /* 根拠の○×を押したあと：答えも根拠も全部○になれば解き直しから外し、×があれば入れる（手で入れた・外した印があるときは変えない） */
  function oxRedo(id){
    var r = S.rec[id]; if (!r || !r.done || !r.sc || r.rsm) return;
    r.rs = nextRedo(r.sc.got, r.sc.max, today(), addDays, oxCount(r).x, r.rs); noteWr(r);
    var s = S.sess, ids = s && s.type === "b" ? daiOf(s.eid, s.d).qs : s ? [s.qid] : [], rs = ids.map(function(x){ return rsOf(S.rec[x]); }).filter(Boolean).sort(function(x, y){ return x.due < y.due ? -1 : 1; })[0];
    var f = $("rsf"); if (f) { f.hidden = !rs; f.textContent = rs ? "解き直し " + md(rs.due) + "〜" : ""; }
    var tb = $("toggleRs") || $("bRs"); if (tb) tb.textContent = rs ? "解き直しから外す" : "解き直しに入れる";
  }
  /* 問の番号のボタン（問題を開いたときの一覧）の状態。rok は「解き直して正解」：一度解き直しに入った問を
     解き直して（答え合わせが2回以上。src/redo.js の didRedo）、答えも根拠も全部○になったもの。はじめから正解の ok（薄い緑）と分けて、濃い緑で塗る
     （2026-12-16 尾田さん「問題開いた時の一覧表は復習済みはそれ用にまた別の色」。手で解き直しに入れた印 rsm があるあいだは ok のまま。
     はじめは wasRedo だけで見ていて、根拠に×を付けてから○に直しただけの、1回しか解いていない問も濃い緑になっていた。同日に直した） */
  var QST = { "new":"未着手", "prog":"途中", "ok":"○ 正解で根拠も全部○", "rok":"○ 解き直して正解（根拠も全部○）", "pt":"△ 正解だが根拠が怪しい", "mis":"× 答えが違う" };
  function qState(id){
    var r = S.rec[id]; if (!r || (!r.done && !Object.keys(r.pick).length && !r.hist.length)) return "new";
    if (!r.done) return "prog";
    if (r.sc && r.sc.got < r.sc.max) return "mis";
    var G = kkOf(id), c = oxCount(r);
    if (c.x) return "pt";
    if (G && c.o < G.g.length) return "prog";   /* 根拠にまだ印をつけていない */
    return didRedo(r) && !r.rsm ? "rok" : "ok";
  }
  var QLEG = '<div class="qlegend"><span><i class="s-ok"></i>○ 正解・根拠も全部○</span><span><i class="s-rok"></i>解き直して正解</span><span><i class="s-pt"></i>△ 正解だが根拠が怪しい</span><span><i class="s-mis"></i>× 答えが違う</span><span><i class="s-prog"></i>途中</span><span><i class="rv"></i>類題で復習</span></div>';
  function chipsHtml(q){
    var e = S.EX[q.e];
    return '<div class="qpanel qchips" id="qchips">' + e.dai.map(function(d){
      return '<div class="drow' + (d.n === q.d ? " cur" : "") + '"><span class="dl">第' + d.n + "問</span>" + d.qs.map(function(id){
        var x = S.Q[id], st = qState(id), rv = rqOf(id);
        return '<button type="button" class="qc s-' + st + '" data-q="' + id + '"' + (id === q.id ? ' aria-current="true"' : "") + ' title="第' + d.n + "問 " + esc(dLab(x)) + "（" + QST[st] + (rv ? "・類題で復習" : "") + '）" aria-label="第' + d.n + "問 " + esc(dLab(x)) + "、" + QST[st] + (rv ? "、類題で復習" : "") + '">' + esc(dShort(x)) + (rv ? '<i class="rvdot" aria-hidden="true"></i>' : "") + "</button>";
      }).join("") + "</div>";
    }).join("") + QLEG + "</div>";
  }
  /* ---------- 新課程の書き方での読み替え（化学の旧課程の熱化学方程式・旧用語） ----------
     data/dh.json：設問id → { eq:[{o:冊子の式, n:新課程の式}], w:[用語・量の読み替え], a:答えの対応, k:旧課程の形式の問 }。
     冊子の画像と正解はそのまま。a（答えの対応）は答え合わせ・採点のあとにだけ出す */
  S.DH = {};
  function dhOf(id){ return (S.DH && S.DH[id]) || null; }
  function dhHtml(ids, showA, label){
    var xs = ids.filter(dhOf); if (!xs.length) return "";
    var body = xs.map(function(id){
      var x = dhOf(id), h = '<div class="dhitem">';
      if (label) h += '<div class="dhq">' + esc(label(S.Q[id])) + (x.k ? '<span class="dhk">旧課程の形式</span>' : "") + "</div>";
      (x.eq || []).forEach(function(p){ h += '<div class="dheq"><div><span class="dhl">冊子</span><span class="dhf">' + esc(p.o) + '</span></div><div><span class="dhl nw">新課程</span><span class="dhf">' + esc(p.n) + "</span></div></div>"; });
      if ((x.w || []).length) h += '<ul class="dhw">' + x.w.map(function(t){ return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>";
      if (showA && x.a) h += '<p class="dha"><b>答えの対応</b>' + esc(x.a) + "</p>";
      return h + "</div>";
    }).join("");
    return '<details class="dhbox" id="dhbox"' + (lsGet("ktx:dhopen", true) ? " open" : "") + '><summary>新課程の書き方での読み替え' + (xs.length > 1 ? '<small>' + xs.length + "問</small>" : "") + "</summary>" + body + "</details>";
  }
  function dhBind(){ var b = $("dhbox"); if (b) b.addEventListener("toggle", function(){ lsSet("ktx:dhopen", b.open); }); }
  function renderQHead(){
    var q = S.Q[S.sess.qid], e = S.EX[q.e], d = daiOf(q.e, q.d), sm = qScore(q, {});
    var h = '<div class="eyebrow">' + esc(exFull(e)) + "</div>";
    h += "<h2>第" + d.n + "問 " + esc(dLab(q)) + (d.sel ? "（選択）" : "") + '<span class="mline">　' + sm.max + "点</span></h2>";
    var dx = dhOf(q.id), rq = S.rec[q.id];
    h += '<div class="tags">' + q.t.map(function(t){ return '<span class="tag">' + esc(fname(t)) + "</span>"; }).join("") + (dx && dx.k ? '<span class="tag dhk">旧課程の形式</span>' : "") + "</div>";
    S.RQ = null; var rv = rqOf(q.id); if (rv) h += '<div class="rvline">復習：' + esc(fromText(rv.from)) + " の類題</div>";
    h += dhHtml([q.id], !!(rq && rq.done) && !S.sess.fresh);
    h += chipsHtml(q);
    $("qhead").innerHTML = h; dhBind();
    $("navg").innerHTML = '<button type="button" class="btn small" id="dBack">← 一覧</button><button type="button" class="btn small" id="dPrev"' + (neighbor(-1) ? "" : " disabled") + '>← 前の問</button><button type="button" class="btn small" id="dNext"' + (neighbor(1) ? "" : " disabled") + '>次の問 →</button>' + runLabel();
  }
  /* 一覧・前の問・次の問・得点表へは、画面を下に動かしてもついてくる道具の帯に置く */
  $("navg").addEventListener("click", function(ev){
    var b = ev.target.closest("button"); if (!b || !S.sess) return;
    if (b.id === "dBack" || b.id === "xBack") { leaveSession(); setView("t"); }
    else if (b.id === "dPrev") stepQ(-1);
    else if (b.id === "dNext") stepQ(1);
    else if (b.id === "bPrev" || b.id === "bNext") bStep(b.id === "bPrev" ? -1 : 1);
  });
  /* 一覧のマスは大問ごとの得点（その大問の各問の結果を足したもの）。押すとまだ解いていない問から開く。
     足す結果は「点数」の切り替え（S.lb）に従う：初回なら各問をはじめて答え合わせした結果（src/redo.js の firstResult）、最新なら最後の結果。
     （2026-12-16 尾田さん「友達に2回目以降の結果しか出てない」。それまでは最新の結果だけで、解き直すと初回の点数が一覧から消えていた）
     通しの回（2022〜2026年）は、通しで解いた結果も入れる（記録の画面と同じ firstOf・latestOf。問ごとに、初回なら早い方、最新なら新しい方）。
     t は、数えた問がすべて通しの結果のとき（マスの下に「通し」と出す） */
  function daiScore(d){
    var got = 0, mx = 0, n = 0, nt = 0, last = "", first = S.lb !== "n";
    d.qs.forEach(function(id){ var h = first ? firstOf(id) : latestOf(id); if (!h) return; got += h.got; mx += h.max; n++; if (h.t) nt++; if (h.d > last) last = h.d; });
    return { got:Math.round(got * 10) / 10, max:mx, n:n, all:n === d.qs.length, last:last, t:n > 0 && nt === n };   /* 小問に分ける前の部分点の回は、配点で割った値（src/split.js）。大問の合計は整数に戻る */
  }
  /* 途中の大問：手を付けた問（答え合わせした・マークした）があり、点のある問の結果がまだそろっていない。一覧では得点率の色ではなく黄色1色にする
     （2026-12-28 尾田さん「やってて途中の大問は色つくように」「割合の色じゃなくて普通に黄色とかで」） */
  function daiMid(d, sc){
    if (sc.all || !(sc.n || d.qs.some(function(id){ return busyRec(S.rec[id]); }))) return false;
    var res = S.lb !== "n" ? firstOf : latestOf;
    return d.qs.some(function(id){ return !res(id) && qScore(S.Q[id], {}).max > 0; });
  }
  /* 設問別・大問別の一覧のマスの色と、点数の下の一言（解き終えた日・途中は解いた問の割合）。絞り込み中も同じで、どの問が当てはまるかは並べない
     （2026-12-28 尾田さん「何問目でしぼりこんでるか一覧のときにださなくていいよ、目に悪い」）。「復習」だけのときは残りの数だけ */
  function daiCls(sc, mid, rvc){ return sc.all ? shade(sc.got, sc.max) : (rvc ? "" : "empty") + (mid ? " mid" : ""); }
  function daiSub(d, sc, mid, rvc){
    var t = rvc ? "" : sc.all ? (sc.t ? "通し " : "") + md(sc.last) : sc.n ? Math.round(sc.n / d.qs.length * 100) + "%" : mid ? "途中" : "";
    return t ? '<span class="s' + (sc.all || mid ? "" : " faint") + '">' + esc(t) + "</span>" : "";
  }
  /* 1回分の合計：各大問の最新の結果を足したもの。満点は選択でない大問の配点＋選択問題1つ分（どの回も100点・国語英語は200点）。
     選択問題（sel）は、全部解いた方 → 点の高い方 → 解いた問の多い方 の1つだけを数える */
  function examTotal(e){
    var t = { tot:0, full:0, n:0, qn:0, all:true, last:"" }, picks = [];
    function add(d, sc){ t.tot += sc.got; t.full += d.pts; t.n += sc.n; t.qn += d.qs.length; if (!sc.all) t.all = false; if (sc.last > t.last) t.last = sc.last; }
    e.dai.forEach(function(d){
      var sc = daiScore(d);
      if (!d.sel) { add(d, sc); return; }
      picks.push({ d:d, sc:sc, k:[sc.all ? 1 : 0, sc.got, sc.n] });
    });
    /* 選択問題は seln 問（数学は 3問から2問・4問から3問） */
    picks.sort(function(a, b){ return b.k[0] - a.k[0] || b.k[1] - a.k[1] || b.k[2] - a.k[2]; }).slice(0, e.seln || 1).forEach(function(p){ add(p.d, p.sc); });
    return t;
  }
  /* 一覧の右端の「合計」のマス。全部の大問を解き終えたら得点率の色と解いた日、途中なら解いた問の割合 */
  function totalCell(e){
    if (revOn()) return revTotalCell(e);
    var t = examTotal(e), sub = t.all ? md(t.last) : t.n ? Math.round(t.n / t.qn * 100) + "%" : "";
    var lab = exLabel(e) + " 合計 " + (t.n ? t.tot + "点" : "記録なし") + "（" + t.full + "点満点" + (t.all ? "" : "、途中") + "）";
    return '<td><span class="cell ' + (t.all ? shade(t.tot, t.full) : "empty") + '" aria-label="' + esc(lab) + '"><span class="n">' + (t.n ? t.tot : "") + "<small>/" + t.full + "</small></span>" + (sub ? '<span class="s' + (t.all ? "" : " faint") + '">' + esc(sub) + "</span>" : "") + "</span></td>";
  }
  /* 「復習」の印が付いた問だけを出しているときは、マスに大問の点数（「8/20」「/20」）ではなく、残っている復習の問の数を出す
     （2026-12-13 ユーザーの希望「復習モードの残り個数が点数換算なんやけど問題数表示にできん？」）。
     印は間違えた日より後に解き直すと外れるので、この数がそのまま残りの数になる。マスの色はそのまま大問の得点率 */
  function revNum(n){ return n + "<small>問</small>"; }
  function revTotalCell(e){
    var n = e.dai.reduce(function(a, d){ return a + d.qs.filter(hitQ).length; }, 0);
    return '<td><span class="cell" aria-label="' + esc(exLabel(e) + " 合計 復習の問 残り" + n + "問") + '"><span class="n">' + revNum(n) + "</span></span></td>";
  }
  /* ---------- 課程ごとの区切り（一覧の表・記録の進み具合） ----------
     行には年と本試・追試だけを出し、課程が変わるところで区切って、左の列に「現行課程」「旧課程」「以前の課程」を出す（2026-12-09 ユーザーの希望）。
     現行課程＝2025年から（「（旧課程）」と付いた回を除く）。旧課程＝2016〜2024年の回と同じ科目名の回（物理・化学の2015年の新課程の回もここ）。
     以前の課程＝それより前の科目名の回（物理Ⅰ・物理ⅠB・国語Ⅰ・Ⅱなど）。
     科目の中で科目名がいくつかある（倫理と公共，倫理など）ときは、科目名ごとに区切り、区切りに科目名も小さく出す。 */
  var ERA_LAB = ["現行課程", "旧課程", "以前の課程"], ERA_OLD = {}, ERA_MULTI = {};
  function courseOf(e){ return String(e.course || "").replace("（旧課程）", ""); }
  function eraOf(e){
    if (e.y >= 2025 && String(e.course || "").indexOf("旧課程") < 0) return 0;
    var o = ERA_OLD[e.s];
    if (!o) { o = ERA_OLD[e.s] = {}; S.data.exams.forEach(function(x){ if (x.s === e.s && x.y >= 2016 && x.y <= 2024) o[courseOf(x)] = 1; }); }
    return o[courseOf(e)] ? 1 : 2;
  }
  function multiCourse(s){
    if (ERA_MULTI[s] === undefined) { var c = {}; S.data.exams.forEach(function(x){ if (x.s === s) c[courseOf(x)] = 1; }); ERA_MULTI[s] = Object.keys(c).length > 1; }
    return ERA_MULTI[s];
  }
  /* list：回の並び（または { e } の並び）。課程ごとのまとまり [{ era, sub, items }] を、新しい課程から順に返す（同じ課程の中は元の順） */
  function eraGroups(list){
    var keys = [], G = {};
    list.forEach(function(it){
      var e = it.e || it, multi = multiCourse(e.s), era = eraOf(e), sub = multi ? courseOf(e) : "", k = era + "|" + sub;
      if (!G[k]) { G[k] = { era:era, sub:sub, items:[] }; keys.push(k); }
      G[k].items.push(it);
    });
    var ord = keys.slice();
    return keys.sort(function(a, b){ return G[a].era - G[b].era || ord.indexOf(a) - ord.indexOf(b); }).map(function(k){ return G[k]; });
  }
  /* 区切りを出すか：まとまりが2つ以上か、1つでも科目名を出すとき（倫理・政経の通しは「現行課程 公共，倫理」） */
  function eraShow(gs){ return gs.length > 1 || (gs.length === 1 && !!gs[0].sub); }
  /* 表：rows は [{ e, h：<tr> の中身（行の見出しの <th> から） }]、n は大問と合計の列の数。thead の頭に足す <th> と tbody の中身を返す。
     cols：列の幅を先に決める <colgroup>。大問と合計の列は、点数や時間の長さによらずどれも同じ幅にする（2026-12-25 尾田さんの希望。幅は app.css の .grid） */
  function eraTable(tbl, rows, n){
    var gs = eraGroups(rows), show = eraShow(gs);
    $(tbl).classList.toggle("hasg", show);
    n = Math.max(1, n); $(tbl).style.setProperty("--n", n);
    var body = gs.map(function(g, gi){
      return g.items.map(function(r, i){
        var lab = !show || i ? "" : '<th scope="rowgroup" class="kgrp" rowspan="' + g.items.length + '"><div class="gv"><span>' + ERA_LAB[g.era] + "</span>" + (g.sub && g.items.length > 1 ? "<small>" + esc(g.sub) + "</small>" : "") + "</div></th>";
        return "<tr" + (show && gi && !i ? ' class="gtop"' : "") + ">" + lab + r.h + "</tr>";   /* 課程の変わり目に線 */
      }).join("");
    }).join("");
    return { cols:"<colgroup>" + (show ? '<col class="ck">' : "") + '<col class="cy"><col span="' + n + '"></colgroup>', head:show ? '<th scope="col" class="kgrp" aria-label="課程"></th>' : "", body:body };
  }
  function renderDGrid(){
    if (bSubj(S.subj)) return renderDGridK();
    S.RQ = null;
    var ex = drillExams(), nd = Math.max.apply(null, ex.map(function(e){ return e.dai.length; }).concat([1]));
    var h = '<th scope="col">回</th>';
    for (var i = 1; i <= nd; i++) h += '<th scope="col">第' + i + "問</th>";
    h += '<th scope="col">合計</th></tr></thead><tbody>';
    var R = [];
    ex.forEach(function(e){
      var cells = "", any = false;
      for (var n = 1; n <= nd; n++) {
        var d = daiOf(e.id, n);
        if (!d) { cells += "<td></td>"; continue; }
        var ids = d.qs.filter(hitQ);
        if (!ids.length) { cells += '<td><span class="cell off"></span></td>'; continue; }
        any = true;
        var rvn = d.qs.filter(function(id){ return rqOf(id); }).length;
        var sc = daiScore(d), rvc = revOn(), mid = daiMid(d, sc);
        cells += '<td><button type="button" class="cell ' + daiCls(sc, mid, rvc) + (d.sel ? " sel" : "") + '" data-dq="' + e.id + "-" + n + '" aria-label="' + esc(exLabel(e) + " 第" + n + "問" + (mid ? "、途中" : "") + (rvn ? "、類題で復習" : "") + (rvc ? " 残り" + ids.length + "問" : "")) + '">' + (rvn ? '<span class="rvmk">復習</span>' : "") + '<span class="n">' + (rvc ? revNum(ids.length) : (sc.n ? sc.got : "") + "<small>/" + d.pts + "</small>") + "</span>" + daiSub(d, sc, mid, rvc) + "</button></td>";
      }
      if (!any) return;
      R.push({ e:e, h:'<th scope="row"><span class="ylab"><b>' + esc(exLabel(e)) + "</b></span></th>" + cells + totalCell(e) });
    });
    var T = eraTable("dGrid", R, nd + 1);
    $("dGrid").innerHTML = T.cols + "<thead><tr>" + T.head + h + T.body + "</tbody>";
    $("dEmpty").hidden = R.length > 0;
  }
  function openDaiQ(key){
    var p = key.lastIndexOf("-"), d = daiOf(key.slice(0, p), +key.slice(p + 1)); if (!d) return;
    var ids = d.qs.filter(hitQ); if (!ids.length) return;
    var first = ids.filter(function(id){ var r = S.rec[id]; return !r || !r.done; })[0] || ids[0];
    openQ(first);
  }
  document.addEventListener("click", function(ev){ var b = ev.target.closest("[data-dq]"); if (b) openDaiQ(b.dataset.dq); });
  document.addEventListener("click", function(ev){ var b = ev.target.closest("[data-bd]"); if (b) openBKey(b.dataset.bd); });

  /* ---------- 国語：2021年以前は大問別 ---------- */
  var KCOLS_ALL = ["評論", "小説", "実用文", "古文", "漢文"], KCOLS = KCOLS_ALL;
  function dcol(d){ return S.subj === "koku" ? d.nm : "第" + d.n + "問"; }
  function kcolsOf(ex){
    if (S.subj !== "koku") { var ns = {}; ex.forEach(function(e){ e.dai.forEach(function(d){ ns[d.n] = 1; }); }); return Object.keys(ns).map(Number).sort(function(a, b){ return a - b; }).map(function(n){ return "第" + n + "問"; }); }
    return KCOLS_ALL.filter(function(c){ return ex.some(function(e){ return e.dai.some(function(d){ return d.nm === c; }); }); }); }
  function hitD(d){ return d.qs.some(hitQ); }
  function renderDGridK(){
    S.RQ = null;
    var ex = drillExams(); KCOLS = kcolsOf(ex); var h = '<th scope="col">回</th>' + KCOLS.map(function(c){ return '<th scope="col">' + c + "</th>"; }).join("") + '<th scope="col">合計</th></tr></thead><tbody>', R = [];
    ex.forEach(function(e){
      var cells = "", any = false;
      KCOLS.forEach(function(c){
        var d = e.dai.filter(function(x){ return dcol(x) === c; })[0];
        if (!d) { cells += "<td></td>"; return; }
        var ids = d.qs.filter(hitQ);
        if (!ids.length) { cells += '<td><span class="cell off"></span></td>'; return; }
        any = true;
        var rvn = d.qs.filter(function(id){ return rqOf(id); }).length, sc = daiScore(d), rvc = revOn(), mid = daiMid(d, sc);
        cells += '<td><button type="button" class="cell ' + daiCls(sc, mid, rvc) + '" data-bd="' + e.id + "-" + d.n + '" aria-label="' + esc(exLabel(e) + " " + daiName(e, d.n) + (mid ? "、途中" : "") + (rvn ? "、類題で復習" : "") + (rvc ? " 残り" + ids.length + "問" : "")) + '">' + (rvn ? '<span class="rvmk">復習</span>' : "") + '<span class="n">' + (rvc ? revNum(ids.length) : (sc.n ? sc.got : "") + "<small>/" + d.pts + "</small>") + "</span>" + daiSub(d, sc, mid, rvc) + "</button></td>";
      });
      if (!any) return;
      R.push({ e:e, h:'<th scope="row"><span class="ylab"><b>' + esc(exLabel(e)) + "</b></span></th>" + cells + totalCell(e) });
    });
    var T = eraTable("dGrid", R, KCOLS.length + 1);
    $("dGrid").innerHTML = T.cols + "<thead><tr>" + T.head + h + T.body + "</tbody>";
    $("dEmpty").hidden = R.length > 0;
  }
  /* 前・次の大問は一覧の並び（絞り込み中は当てはまる大問だけ） */
  function bNav(){ var L = []; drillExams().forEach(function(e){ e.dai.forEach(function(d){ if (hitD(d) || (S.sess && S.sess.eid === e.id && S.sess.d === d.n)) L.push(e.id + "-" + d.n); }); }); return L; }
  function bNeighbor(dir){ var rn = runAt(dir); if (rn !== undefined) return rn ? "run" : null; var L = bNav(), i = L.indexOf(S.sess.eid + "-" + S.sess.d), j = i + dir; return i >= 0 && j >= 0 && j < L.length ? L[j] : null; }
  function bStep(dir){ var k = bNeighbor(dir); if (k === "run") runGo(dir); else if (k) openBKey(k); }
  function openBKey(key, qid){ var p = key.lastIndexOf("-"); openB(key.slice(0, p), +key.slice(p + 1), qid); }
  function openB(eid, n, qid){
    var e = S.EX[eid], d = daiOf(eid, n); if (!e || !d || !isB(e) || recWait()) return;
    leaveSession();
    if (e.s !== S.subj) setSubj(e.s, true);
    S.sess = { type:"b", eid:eid, d:n, qid:qid || null };
    if (bDone(d)) S.sess.fresh = true;   /* 答え合わせ済み：前回を隠して白紙で出す（freshBar） */
    tmStart();
    kkLoad(eid);
    setView("y", true);
    renderBHead();
    var marks = d.qs.map(function(id){ var x = S.Q[id]; return { pi:x.pi, y:x.y, x:x.x, est:x.est, t:qLab(x) }; });
    buildPaper(eid, d.pages, marks); if (S.sess.fresh) noInk(); else loadInk("b-" + eid + "-" + n); auUpdate();
    renderDrawer(true); $("drBody").scrollTop = 0;
    setHash("b-" + eid + "-" + n);
    requestAnimationFrame(function(){ if (qid) bFocus(qid, false); else if (!S.hz) window.scrollTo(0, 0); });
  }
  /* 設問に合わせる：冊子をその設問の位置へ、マークの欄をその設問の区切りへ */
  function bFocus(qid, smooth){
    var s = S.sess; if (!s || s.type !== "b") return;
    s.qid = qid; scrollToQ(qid, smooth);
    document.querySelectorAll("#qchips .qc[data-q]").forEach(function(c){ if (c.dataset.q === qid) c.setAttribute("aria-current", "true"); else c.removeAttribute("aria-current"); });
    document.querySelectorAll("#drBody .bq").forEach(function(x){ x.classList.toggle("focus", x.id === "bq-" + qid); });
    var sec = $("bq-" + qid), body = $("drBody"), dt = sec && sec.closest("details");
    if (dt && !dt.open) dt.open = true;   /* たたんだ「ほかの問」の中の問なら開く */
    if (sec && body) body.scrollTo({ top:Math.max(0, sec.offsetTop - body.offsetTop - 8), behavior:smooth ? "smooth" : "auto" });
  }
  function bDone(d){ return d.qs.every(function(id){ var r = S.rec[id]; return !!r && r.done; }); }
  function bTry(d){ return d.qs.reduce(function(m, id){ var r = S.rec[id]; return Math.max(m, r ? r.a : 1); }, 1); }
  function chipsHtmlB(e, cur){
    return '<div class="qpanel qchips" id="qchips">' + e.dai.map(function(d){
      return '<div class="drow' + (d.n === cur.n ? " cur" : "") + '"><span class="dl">' + esc(daiName(e, d.n)) + "</span>" + d.qs.map(function(id){
        var x = S.Q[id], st = qState(id), rv = rqOf(id);
        return '<button type="button" class="qc s-' + st + '" data-q="' + id + '"' + (S.sess && S.sess.qid === id ? ' aria-current="true"' : "") + ' title="' + esc(qLab(x)) + "（" + QST[st] + (rv ? "・類題で復習" : "") + '）" aria-label="' + esc(daiName(e, d.n) + " " + qLab(x)) + "、" + QST[st] + (rv ? "、類題で復習" : "") + '">' + esc(qShort(x)) + (rv ? '<i class="rvdot" aria-hidden="true"></i>' : "") + "</button>";
      }).join("") + "</div>";
    }).join("") + QLEG + "</div>";
  }
  function renderBHead(){
    var s = S.sess, e = S.EX[s.eid], d = daiOf(s.eid, s.d);
    var h = '<div class="eyebrow">' + esc(exFull(e)) + "</div>";
    h += "<h2>" + esc(daiName(e, d.n)) + '<span class="mline">　' + d.pts + "点" + (d.src ? "　" + esc(d.src) : "") + "</span></h2>";
    var tg = {}; d.qs.forEach(function(id){ S.Q[id].t.forEach(function(t){ tg[t] = 1; }); });
    h += '<div class="tags">' + Object.keys(tg).map(function(t){ return '<span class="tag">' + esc(fname(t)) + "</span>"; }).join("") + "</div>";
    S.RQ = null;
    var rvs = d.qs.filter(function(id){ return rqOf(id); });
    if (rvs.length) h += '<div class="rvline">復習：' + esc(rvs.map(function(id){ return qLab(S.Q[id]); }).join("・")) + " が " + esc(fromText(rqOf(rvs[0]).from)) + " などの類題</div>";
    h += chipsHtmlB(e, d);
    $("qhead").innerHTML = h;
    var pv = bNeighbor(-1), nx = bNeighbor(1);
    $("navg").innerHTML = '<button type="button" class="btn small" id="dBack">← 一覧</button><button type="button" class="btn small" id="bPrev"' + (pv ? "" : " disabled") + '>' + (runPos() >= 0 ? "← 前の問" : "← 前の大問") + '</button><button type="button" class="btn small" id="bNext"' + (nx ? "" : " disabled") + ">" + (runPos() >= 0 ? "次の問 →" : "次の大問 →") + "</button>" + runLabel();
  }
  function bHistLine(d){
    var by = {}, nq = d.qs.filter(function(id){ return qScore(S.Q[id], {}).max > 0; }).length;
    d.qs.forEach(function(id){ var r = S.rec[id]; if (!r) return; r.hist.forEach(function(x){ var o = by[x.a] || (by[x.a] = { d:x.d, got:0, max:0, t:true, n:0 }); o.got += x.got; o.max += x.max; o.n++; if (x.d > o.d) o.d = x.d; if (x.src !== "t") o.t = false; }); });
    var ks = Object.keys(by).map(Number).sort(function(a, b){ return a - b; }).slice(-6);
    return ks.map(function(k){ return md(by[k].d) + (by[k].t ? " 通し " : " ") + by[k].got + "/" + by[k].max + (by[k].n < nq ? "（" + by[k].n + "問）" : ""); }).join("　");   /* 解き直しの問だけ解いた回は問の数も */
  }
  function renderDrawerB(){
    var s = S.sess, e = S.EX[s.eid], d = daiOf(s.eid, s.d), done = bDone(d) && !s.fresh, a = bTry(d) + (s.fresh ? 1 : 0);   /* 白紙で開いたときは新しい回のように描く */
    $("dr-title").textContent = daiName(e, d.n);
    $("drSub").textContent = exLabel(e) + (a > 1 ? "　" + a + "回目" : "");
    fab.textContent = "◀"; fab.title = (done ? "結果" : "マーク") + "の欄をひらく"; fab.setAttribute("aria-label", fab.title);
    /* 出す問：答え合わせ済みは最後の回に解いた問（ほかの問はたたむ）、まだなら今の回に解く問（解き直しの問だけのときはその問だけ） */
    var cur = done ? bTm(s) : bCur(s), part = cur.length < d.qs.length, P = daiPicks(s.eid, s.d);
    var h = archBar(s) + freshBar(s);
    if (done) {
      var t = { got:0, max:0 }, rs = d.qs.map(function(id){ return rsOf(S.rec[id]); }).filter(Boolean).sort(function(x, y){ return x.due < y.due ? -1 : 1; })[0];
      cur.forEach(function(id){ var r = S.rec[id]; if (r && r.sc) { t.got += r.sc.got; t.max += r.sc.max; } });
      h += '<div class="res"><span>得点 <span class="big">' + t.got + "／" + t.max + "</span></span>" + (part ? '<span class="mline">解き直した' + cur.length + "問</span>" : "") + '<span class="rsflag" id="rsf"' + (rs ? ">解き直し " + md(rs.due) + "〜" : " hidden>") + "</span></div>";
      var hr = S.rec[cur[0]], hl0 = hr && hr.hist.length ? hr.hist[hr.hist.length - 1] : null, tg0 = tgtIds(e, d, cur);
      if (hl0 && hl0.el) h += '<p class="mline tmres' + (hl0.el > tg0 ? " over" : "") + '">' + esc(tmLine(hl0.el, tg0)) + "</p>";
      h += '<p class="ghelp">' + GHELP + '</p>';   /* 大問別は根拠の説明をここに1回だけ（設問ごとには出さない。2026-12-21 説明文の点検） */
    }
    var rest = done ? d.qs.filter(function(id){ return cur.indexOf(id) < 0; }) : [];
    cur.concat(rest).forEach(function(id, i){
      if (rest.length && i === cur.length) h += '<details class="bmore"' + (rest.indexOf(s.qid) >= 0 ? " open" : "") + '><summary>ほかの問（' + rest.length + "問）</summary><div class=\"bmorein\">";
      var q = S.Q[id], r = (!s.fresh && getRec(id)) || newRec(), sm = qScore(q, {});
      h += '<section class="bq' + (i && i !== cur.length ? "" : " first") + (s.qid === id ? " focus" : "") + '" id="bq-' + id + '"><h3><button type="button" class="lnk" data-goq="' + id + '">' + esc(qLab(q)) + '</button><span class="cnt">' + sm.max + "点</span>";
      if (r.done && r.sc) h += r.sc.got >= r.sc.max ? '<span class="okm">○ 正解</span>' : r.sc.got > 0 ? '<span class="ptm">部分点 ' + r.sc.got + "／" + r.sc.max + "</span>" : '<span class="ngm">× 不正解</span>';
      h += "</h3>";
      q.k.forEach(function(k){ h += keyRow(e, k, r.done ? P : r.pick, r.done, fullRec(r)); });
      if (r.done) {
        var nt = noteOf(e, q.k); if (nt.length) h += '<p class="mline">' + esc(nt.join("。")) + "</p>";   /* 配点の注は答え合わせのあと（答えのヒントになるため） */
        h += groundsHtml(q, r);
        h += '<details class="bmemo"' + (r.memo.trim() ? " open" : "") + '><summary>メモ</summary><textarea class="lined" data-memo="' + id + '" spellcheck="false" aria-label="' + esc(qLab(q)) + 'のメモ"></textarea></details>';
      }
      h += "</section>";
    });
    if (rest.length) h += "</div></details>";
    if (!done) h += '<div class="acts"><button type="button" class="btn primary" id="bCheck">答え合わせ</button></div>';
    else {
      var nx = bNeighbor(1), anyRs = d.qs.some(function(id){ return !!rsOf(S.rec[id]); });
      h += '<div class="acts">' + (nx ? '<button type="button" class="btn primary" id="bNext2">' + (runPos() >= 0 ? "次の復習の問へ" : "次の大問へ") + "</button>" : runPos() >= 0 ? '<button type="button" class="btn primary" id="goRev">復習の画面へ（最後の問です）</button>' : '<button type="button" class="btn primary" id="goList">一覧へ</button>') + '<button type="button" class="btn" id="bRs">' + (anyRs ? "解き直しから外す" : "解き直しに入れる") + '</button><button type="button" class="btn" id="bRedo">解き直す</button></div>' + aiPkBtn();
    }
    var hl = done ? bHistLine(d) : ""; if (hl) h += '<p class="mline">これまで：' + esc(hl) + "</p>";   /* 解き直しの途中は前回の得点（部分点）を出さない */
    var bt = []; d.qs.forEach(function(id){ var r = S.rec[id]; if (r) r.hist.forEach(function(x){ bt.push(x.a); }); });
    h += archBtns(prevTries(bt, bTry(d)));   /* 白紙で開いたときの前回の書き込みは、まだしまっていないので「前回の結果を見る」から */
    if (d.qs.some(function(id){ return hasRec(S.rec[id]); })) h += '<div class="acts"><button type="button" class="btn small" id="bDel">記録を消す</button></div>';
    h += '<p class="status" id="status" aria-live="polite"></p>';
    $("drBody").innerHTML = h;
    $("drBody").querySelectorAll("textarea[data-memo]").forEach(function(t){ var r = S.rec[t.dataset.memo]; t.value = r ? r.memo : ""; });
  }
  function bGrade(){
    var s = S.sess; if (!s || s.type !== "b" || !daiOf(s.eid, s.d)) return;   /* 確かめの窓を開いたまま別の画面へ移ったとき */
    var tot = 0, mx = 0, el3 = tmFinish(), ids = bCur(s), P = daiPicks(s.eid, s.d, ids);   /* 解き直しの問だけ解いているときは、その問だけ（ほかの問の記録はそのまま） */
    ids.forEach(function(id, i){ var sc2 = gradeRec(id, P, i === 0 ? el3 : 0); tot += sc2.got; mx += sc2.max; });
    renderDrawer(true); renderBadge(); renderBHead(); $("drBody").scrollTop = 0; timerShow();
    toast("答え合わせ　" + tot + "／" + mx + "点");
  }
  document.addEventListener("click", function(ev){ var b = ev.target.closest("[data-q]"); if (b) openQ(b.dataset.q); });

  /* 絞り込み（分野・種類・ほか）。分野と種類は「すべて ▾」のボタンから窓で選ぶ（暗記カードの区分・定着度と同じ形で、複数選べる）。
     大問の中に当てはまる問があれば表に残す。種類は data/ty.json（問ごとに k 知識・c 計算・t 考察。理科・社会だけ）。
     数は、分野は科目全体で、種類は選んだ分野の中で数える（暗記カードの区分→定着度と同じ） */
  var TYN = { k:"知識", c:"計算", t:"考察" }, TYK = ["k", "c", "t"];
  var CHEV = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5"/></svg>';   /* 勉強ホームの choiceButton と同じ ▾ */
  var CHECK = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 4.5"/></svg>';
  function drillQs(){ return S.QORD.filter(function(id){ var e = S.EX[S.Q[id].e]; return e.s === S.subj && isDrill(e); }); }
  function fHit(id){ return !S.filt.length || S.Q[id].t.some(function(t){ return S.filt.indexOf(t) >= 0; }); }
  function tyHit(id){ return !S.tyf.length || (S.TY[id] || []).some(function(t){ return S.tyf.indexOf(t) >= 0; }); }
  function fieldCounts(){
    var c = { all:0 };
    drillQs().forEach(function(id){ c.all++; S.Q[id].t.forEach(function(t){ c[t] = (c[t] || 0) + 1; }); });
    return c;
  }
  function cntF(ids){ return drillQs().filter(function(id){ return S.Q[id].t.some(function(t){ return ids.indexOf(t) >= 0; }); }).length; }
  function tyCounts(){
    var c = { all:0 };
    drillQs().forEach(function(id){ if (!fHit(id)) return; c.all++; (S.TY[id] || []).forEach(function(t){ c[t] = (c[t] || 0) + 1; }); });
    return c;
  }
  function hasTy(){ return drillQs().some(function(id){ return !!S.TY[id]; }); }
  /* ボタンの文字：1つなら名前、2つ以上で10字以内なら「理論・無機」、長ければ「分野3つ」。大分類の中を全部選んだときは大分類の名前にまとめる */
  function fSelNames(){
    var rest = S.filt.slice(), names = [];
    S.data.subjects[S.subj].fields.forEach(function(g){
      var ids = g.items.map(function(x){ return x.id; });
      if (ids.length > 1 && ids.every(function(id){ return rest.indexOf(id) >= 0; })) { names.push(g.big); rest = rest.filter(function(id){ return ids.indexOf(id) < 0; }); }
    });
    return names.concat(rest.map(function(id){ return S.F[id].name; }));
  }
  function manyLabel(names, kind){ var j = names.join("・"); return names.length === 1 || j.length <= 10 ? j : kind + names.length + "つ"; }
  /* 「すべて ▾」のチップ（勉強ホームの暗記カードの choiceButton と同じ：絞っているときは選んだチップと同じ青、名前：中身（押すと選ぶ）） */
  function choiceBtn(kind, label, n){ var t = label ? label + "（" + n + "）" : "すべて"; return '<button type="button" class="chip pickbtn" data-open="' + kind + '" aria-haspopup="dialog" aria-pressed="' + !!label + '" aria-label="' + esc((kind === "ty" ? "種類" : "分野") + "：" + t + "（押すと選ぶ）") + '"><span>' + esc(t) + "</span>" + CHEV + "</button>"; }
  function renderFilter(){
    S.RQ = null;
    var fs = S.data.subjects[S.subj].fields, rows = [], no = nOld();
    if (fs.length) rows.push(["分野", choiceBtn("f", S.filt.length ? manyLabel(fSelNames(), "分野") : "", cntF(S.filt))]);
    if (hasTy()) rows.push(["種類", choiceBtn("ty", TYK.filter(function(t){ return S.tyf.indexOf(t) >= 0; }).map(function(t){ return TYN[t]; }).join("・"), drillQs().filter(function(id){ return fHit(id) && tyHit(id); }).length)]);
    rows.push(["ほか", '<button type="button" class="chip" data-rvonly="1" aria-pressed="' + revOn() + '">「復習」の印だけ（' + Object.keys(RQ()).length + "）</button>" +
      (no ? '<button type="button" class="chip" data-noold="1" aria-pressed="' + !!S.noOld + '" title="熱化学方程式の書き方や Q の符号など、旧課程の表記そのものを問う問">旧課程の形式を除く（' + no + "）</button>" : "")]);
    $("fRows").innerHTML = rows.map(function(r){ return '<div class="frow"><span class="flab">' + r[0] + '</span><div class="chips">' + r[1] + "</div></div>"; }).join("");
  }
  /* 分野・種類を選ぶ窓。行を押すと右に ✓ が付く・外れる（選んだ行の色は変えない。2026-12-26 尾田さん）。「すべて」で全部外す。
     大分類の行は中の分野をまとめて付け外しする。「決める」で切りかえて閉じ、「やめる」・窓の外・Esc は変えずに閉じる */
  function openChoiceF(kind){
    var m = $("cModal");
    if (!m) {
      m = document.createElement("div"); m.id = "cModal"; m.className = "win-bg"; m.hidden = true;
      m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-labelledby", "cModalT");
      document.body.appendChild(m);
    }
    var cur = (kind === "ty" ? S.tyf : S.filt).slice(), items = [];
    if (kind === "ty") {
      var tc = tyCounts(); items.push({ name:"すべて", n:tc.all, ids:[] });
      TYK.forEach(function(t){ items.push({ name:TYN[t], n:tc[t] || 0, ids:[t] }); });
    } else {
      var fc = fieldCounts(); items.push({ name:"すべて", n:fc.all, ids:[] });
      S.data.subjects[S.subj].fields.forEach(function(g){
        var ids = g.items.map(function(x){ return x.id; });
        if (ids.length > 1) items.push({ name:g.big, n:cntF(ids), ids:ids, cls:"big" });
        g.items.forEach(function(x){ items.push({ name:x.name, n:fc[x.id] || 0, ids:[x.id], cls:ids.length > 1 ? "sub" : "big" }); });
      });
    }
    function isOn(it){ return it.ids.length ? it.ids.every(function(id){ return cur.indexOf(id) >= 0; }) : !cur.length; }
    function rows(){
      return items.map(function(it, i){
        var on = isOn(it);
        return '<button type="button" class="pickrow' + (it.cls ? " " + it.cls : "") + '" role="checkbox" data-i="' + i + '" aria-checked="' + on + '"><span class="picklb">' + esc(it.name) + '</span><span class="pickn">' + it.n + '問</span><span class="pickck">' + (on ? CHECK : "") + "</span></button>";
      }).join("");
    }
    m.innerHTML = '<div class="win list"><h2 id="cModalT">' + (kind === "ty" ? "種類" : "分野") + "<small>" + esc(S.data.subjects[S.subj].name) + '</small></h2><div class="win-list">' + rows() + '</div><div class="win-acts"><button type="button" class="btn cno">やめる</button><button type="button" class="btn primary cok">決める</button></div></div>';
    var body = m.querySelector(".win-list");
    body.onclick = function(e){
      var b = e.target.closest(".pickrow"); if (!b) return;
      var it = items[+b.dataset.i];
      if (!it.ids.length) cur = [];
      else if (isOn(it)) cur = cur.filter(function(id){ return it.ids.indexOf(id) < 0; });
      else it.ids.forEach(function(id){ if (cur.indexOf(id) < 0) cur.push(id); });
      /* 行は作り直さず ✓ だけ付け外す（押した行のフォーカス・窓のスクロールをそのままに。勉強ホームの openChoice と同じ） */
      body.querySelectorAll(".pickrow").forEach(function(r){
        var on = isOn(items[+r.dataset.i]);
        r.setAttribute("aria-checked", String(on)); r.querySelector(".pickck").innerHTML = on ? CHECK : "";
      });
    };
    m.onclick = function(e){
      if (e.target === m || e.target.closest(".cno")) { m.hidden = true; return; }
      if (!e.target.closest(".cok")) return;
      if (kind === "ty") { S.tyf = cur; lsSet("ktx:tyf:" + S.subj, S.tyf); }
      else { S.filt = cur; lsSet("ktx:filt:" + S.subj, S.filt); }
      m.hidden = true; renderFilter(); renderDGrid();
    };
    m.onkeydown = function(e){ if (e.key === "Escape") { e.preventDefault(); m.hidden = true; } };
    m.hidden = false;
    m.querySelector(".cok").focus();
  }
  /* 今の科目で「旧課程の形式」の印が付いた問の数 */
  function nOld(){ return Object.keys(S.DH || {}).filter(function(id){ var q = S.Q[id]; return S.DH[id].k && q && S.EX[q.e].s === S.subj; }).length; }
  $("fRows").addEventListener("click", function(e){
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.open) { openChoiceF(b.dataset.open); return; }
    if (b.dataset.rvonly) { S.revOnly = !S.revOnly; lsSet("ktx:revonly", S.revOnly); }
    else if (b.dataset.noold) { S.noOld = !S.noOld; lsSet("ktx:noold", S.noOld); }
    else return;
    renderFilter(); renderDGrid();
  });

  /* ---------- 通し演習 ---------- */
  function timedExams(){ return S.data.exams.filter(function(e){ return e.s === S.subj && e.mode === "t"; }); }
  function scopeKey(eid, dais){ return eid + "-" + dais.join(""); }
  /* 国語（per）は大問1つずつ。目安の時間は大問ごとの min を足したもの。書き込みも大問ごとに分ける */
  function tgtMin(e, dais){ return e.per ? dais.reduce(function(s0, n){ var d = daiOf(e.id, n); return s0 + ((d && d.min) || 20); }, 0) : e.min; }
  function inkKeyT(e, dais){ return "t-" + e.id + (e.per ? "-" + dais.join("") : ""); }
  function startTimed(eid, again, dz){
    var e = S.EX[eid]; if (!e || e.mode !== "t" || recWait()) return;
    if (drWait()) { toast("記録を読み込んでいます。少し待ってからもう一度押してください"); return; }   /* 途中の記録が届く前に始めると、保存先の途中の記録を上書きするため */
    if (e.per && !(dz && dz.length)) return;
    leaveSession();
    var dais = e.per ? dz.slice() : e.dai.map(function(d){ return d.n; });
    var key = scopeKey(eid, dais), dr = S.dr[key];
    /* 新しく解き始めるとき（途中の記録がない）、前の結果の書き込みは消さずにしまってから白紙にする */
    var fresh = !dr || (dr.el === 0 && !Object.keys(dr.picks).length), prev = fresh ? latestAtt(eid, dais) : null, nw = !dr;
    var target = tgtMin(e, dais) * 60000;
    if (!dr) dr = S.dr[key] = { key:key, e:eid, dais:dais, picks:{}, el:0, tgt:target, upd:Date.now() };
    S.sess = { type:"t", eid:eid, dais:dais, key:key, run:true, last:Date.now(), att:null };
    if (e.s !== S.subj) setSubj(e.s, true);
    setView("x", true);
    var pis = []; e.dai.forEach(function(d){ if (dais.indexOf(d.n) >= 0) d.pages.forEach(function(p){ if (pis.indexOf(p) < 0) pis.push(p); }); });
    var marks = []; e.dai.forEach(function(d){ if (dais.indexOf(d.n) < 0) return; d.qs.forEach(function(id){ var x = S.Q[id]; marks.push({ pi:x.pi, y:x.y, x:x.x, est:x.est, t:(e.per ? "" : "第" + x.d + "問 ") + qLab(x) }); }); });
    renderXHead(); buildPaper(eid, pis, marks); auUpdate();
    var ik = inkKeyT(e, dais), ss = S.sess;
    /* 途中の記録も前の結果もないのに今のキーに書き込みがあれば、消した通しのときのもの：「x時刻」の名前でしまって、白紙から始める（2026-12-29） */
    if (prev || nw) { noInk(); startHold(ss, ik, prev ? prev.id : "x" + Date.now(), 0, nw); } else loadInk(ik);
    S.drOpen = true; renderDrawer(true); setDrawer(true);
    timerShow(); setHash("x-" + key);
    window.scrollTo(0, 0);
    if (dr.el === 0) saveDraft();   /* 始めたことをすぐ残す（すぐ閉じても、次に開いたときに今の書き込みを「消した通しのもの」とみなさないように） */
  }
  function openAttempt(id){
    var a = S.att[id]; if (!a || recWait()) return; var e = S.EX[a.e]; leaveSession();
    S.sess = { type:"t", eid:a.e, dais:a.dais, key:scopeKey(a.e, a.dais), run:false, att:id, locked:false };
    if (e.s !== S.subj) setSubj(e.s, true);
    setView("x", true);
    var pis = []; e.dai.forEach(function(d){ if (a.dais.indexOf(d.n) >= 0) d.pages.forEach(function(p){ if (pis.indexOf(p) < 0) pis.push(p); }); });
    var marks = []; e.dai.forEach(function(d){ if (a.dais.indexOf(d.n) < 0) return; d.qs.forEach(function(qid){ var x = S.Q[qid]; marks.push({ pi:x.pi, y:x.y, x:x.x, est:x.est, t:(e.per ? "" : "第" + x.d + "問 ") + qLab(x) }); }); });
    renderXHead(); buildPaper(a.e, pis, marks); auUpdate();
    /* その結果のときの書き込み：しまってあればそれを読むだけで出す。なければ、いちばん新しい結果で途中の記録もないときだけ今の書き込み */
    var ik = inkKeyT(e, a.dais), ss = S.sess, lat = latestAtt(a.e, a.dais), live = !!lat && lat.id === id && !S.dr[ss.key];
    noInk(); ss.locked = true;
    var hx = hGet(ik);
    readInk(hx && String(hx.tag) === id ? ik : archKey(ik, id)).then(function(body){   /* まだしまえていなければ、今のキーにある */
      if (S.sess !== ss || S.inkKey !== null) return;
      var pg = body ? cleanInk(body) : {};
      if (inkCount(pg)) { S.ink = pg; drawAll(false); ss.inkNote = "この結果のときの書き込みを出しています（読むだけ）"; }
      else if (live) { ss.locked = false; loadInk(ik); ss.inkNote = ""; }
      else ss.inkNote = "この結果のときの書き込みは残っていません";
      var st = $("inkNote"); if (st) st.textContent = ss.inkNote;
    });
    S.drOpen = true; renderDrawer(true); setDrawer(true);
    timerShow(); setHash("a-" + id); window.scrollTo(0, 0);
  }
  function renderXHead(){
    var s = S.sess, e = S.EX[s.eid];
    var scope = s.dais.length === e.dai.length && !e.per ? "通し（全大問）" : s.dais.map(function(n){ return daiName(e, n); }).join("・");
    var h = '<div class="eyebrow">' + esc(exFull(e) + "　" + scope) + "</div>";
    h += "<h2>" + esc(s.att ? "結果" : "演習中") + "</h2>";
    var ids = []; e.dai.forEach(function(d){ if (s.dais.indexOf(d.n) >= 0) ids = ids.concat(d.qs); });
    h += dhHtml(ids, !!s.att, function(x){ return (e.per ? "" : "第" + x.d + "問 ") + qLab(x); });
    $("xhead").innerHTML = h; dhBind();
    $("navg").innerHTML = '<button type="button" class="btn small" id="xBack">' + (e.per ? "← 一覧" : "← 得点表") + "</button>";
  }
  /* ---------- 設問別・大問別のタイマー ----------
     目安：試験時間（e.min 分）を配点で割り振る（化学 60分・100点なら 4点の問は 2分24秒）。大問別で大問に min があればそれ。
     かかった時間は、問を開いているあいだだけ進み（画面を離れる・一時停止で止まる）、記録の el に入れる
     （設問別はその問、大問別は大問の最初の問の記録）。答え合わせで止まり、hist の el にも残す。解き直すと 0 から */
  function fullPts(e){
    var t = 0, sel = []; e.dai.forEach(function(d){ if (d.sel) sel.push(d.pts); else t += d.pts; });
    sel.sort(function(a, b){ return b - a; }); sel.slice(0, e.seln || 1).forEach(function(x){ t += x; });
    return t || 100;
  }
  /* 設問別の目安：data/tm.json（問の重さ＝計算・資料の量などから見積もり、回の合計を試験時間にそろえた秒数）があればそれ。なければ配点で割り振る。
     どちらも、選択問題をいちばん重い組み合わせで選んでも、回の目安の合計が試験時間に収まる */
  S.TM = {};
  function tmOf(id){ var x = S.TM && S.TM[id]; return Array.isArray(x) && x[0] > 0 ? x : null; }   /* [秒, 目安の理由] */
  function tgtQ(q){ var x = tmOf(q.id); if (x) return x[0] * 1000; var e = S.EX[q.e]; return Math.floor(e.min * 60 * qScore(q, {}).max / fullPts(e)) * 1000; }   /* 秒は切り捨て（合計が試験時間を超えないように） */
  function tgtD(e, d){ return Math.floor((d.min || e.min * d.pts / fullPts(e)) * 60) * 1000; }
  function tmHolder(){ var s = S.sess; return !s ? null : s.type === "d" ? s.qid : s.type === "b" ? bTm(s)[0] : null; }
  /* 大問別で時間を数える問：答え合わせ済みなら最後の回に解いた問、ほかは今の回に解く問（解き直しの問だけ解くときはその問。bCur）。
     時間は最初の問の記録に入れ、目安は大問の目安を配点で割る */
  function bTm(s){ var d = daiOf(s.eid, s.d); if (!s.fresh && bDone(d)) { var L = lastTry(d.qs, getRec); return L.length ? L : d.qs; } return bCur(s); }
  function tgtIds(e, d, ids){
    var t = tgtD(e, d); if (ids.length >= d.qs.length) return t;
    var m = 0, p = 0; d.qs.forEach(function(id){ var x = qScore(S.Q[id], {}).max; p += x; if (ids.indexOf(id) >= 0) m += x; });
    return p ? Math.floor(t * m / p / 1000) * 1000 : t;
  }
  function tmDone(){
    var s = S.sess; if (!s || (s.type !== "d" && s.type !== "b") || s.fresh) return false;   /* 白紙で開いたときは新しい回として時間を数える */
    var ids = s.type === "d" ? [s.qid] : daiOf(s.eid, s.d).qs;
    return ids.every(function(id){ var r = S.rec[id]; return !!(r && r.done); });
  }
  function tmStart(){
    var s = S.sess; if (!s || (s.type !== "d" && s.type !== "b")) return;
    var hid = tmHolder(), r = S.rec[hid], done = tmDone(), h = r && r.hist.length ? r.hist[r.hist.length - 1] : null;
    var tgt = s.type === "d" ? tgtQ(S.Q[s.qid]) : tgtIds(S.EX[s.eid], daiOf(s.eid, s.d), bTm(s));
    s.tm = { hid:hid, tgt:tgt, el:done ? ((h && h.el) || 0) : s.fresh ? 0 : ((r && r.el) || 0), run:!done, last:Date.now(), saved:Date.now(), kept:0 };
    s.tm.kept = s.tm.el;
    timerShow();
  }
  /* かかった時間を記録に書く（変わったときだけ。答え合わせのあとは書かない） */
  function tmSave(){
    var s = S.sess; if (!s || !s.tm || s.fresh || tmDone() || s.tm.el === s.tm.kept || s.tm.el <= 0) return;   /* 白紙で開いて見ているだけのあいだは記録に書かない */
    var r = ensureRec(s.tm.hid); r.el = s.tm.el; s.tm.kept = s.tm.el; s.tm.saved = Date.now(); queueSave(s.tm.hid);
  }
  /* 答え合わせ・解き直しのとき */
  function tmFinish(){ var s = S.sess; if (!s || !s.tm) return 0; tickFn(); s.tm.run = false; var r = ensureRec(s.tm.hid); r.el = s.tm.el; s.tm.kept = s.tm.el; return s.tm.el; }
  function tmReset(){ var s = S.sess; if (!s || !s.tm) return; var r = ensureRec(s.tm.hid); r.el = 0; s.tm.el = 0; s.tm.kept = 0; s.tm.run = true; s.tm.last = Date.now(); timerShow(); }
  function tmLine(el, tgt){ return el ? "かかった時間 " + fmtT(el) + "（目安 " + fmtT(tgt) + (el > tgt ? "、+" + fmtT(el - tgt) : "") + "）" : ""; }

  /* タイマー：開いているあいだだけ進む。画面を離れたら止める */
  var tick = null;
  function curDraft(){ var s = S.sess; return s && s.type === "t" && !s.att ? S.dr[s.key] : null; }
  function timerShow(){
    var dr = curDraft(), s = S.sess;
    if (s && s.tm && (s.type === "d" || s.type === "b")) {
      var dn = tmDone();
      $("timer").hidden = false; $("tmPause").hidden = dn;
      $("tmv").textContent = dn && !s.tm.el ? "—" : fmtT(s.tm.el); $("tmt").textContent = "／目安 " + fmtT(s.tm.tgt);
      $("timer").classList.toggle("over", s.tm.el > s.tm.tgt);
      $("timer").classList.toggle("paused", !dn && !s.tm.run);
      $("timer").title = (dn ? "答え合わせまでにかかった時間" : "この" + (s.type === "d" ? "問" : "大問") + "を開いているあいだの時間") +
        (s.type === "d" && tmOf(s.qid) ? "。目安は問の重さ（計算・資料の読み取りの量など）から見積もり、回の合計を試験時間にそろえた時間" : "。目安は試験時間を配点で割り振った時間");
      $("tmPause").textContent = s.tm.run ? "一時停止" : "再開";
      return;
    }
    $("timer").hidden = !s || s.type !== "t"; $("tmPause").hidden = !dr;
    if (!s || s.type !== "t") return;
    var el = dr ? dr.el : (S.att[s.att] ? S.att[s.att].el : 0), tgt = dr ? dr.tgt : 0;
    $("tmv").textContent = fmtT(el); $("tmt").textContent = dr ? "／" + fmtT(tgt) : "かかった時間";
    $("timer").classList.toggle("over", !!dr && el > tgt);
    $("timer").classList.toggle("paused", !!dr && !s.run);
    $("tmPause").textContent = s.run ? "一時停止" : "再開";
  }
  function tickFn(){
    var s = S.sess, now0 = Date.now();
    if (s && s.tm && (s.type === "d" || s.type === "b")) {
      if (s.tm.run && !document.hidden && !tmDone()) s.tm.el += Math.min(5000, now0 - s.tm.last);
      s.tm.last = now0; timerShow();
      if (now0 - s.tm.saved > 30000) tmSave();
      return;
    }
    var dr = curDraft(); if (!dr) return;
    var now = Date.now();
    if (s.run && !document.hidden) { dr.el += Math.min(5000, now - s.last); }
    s.last = now; timerShow();
    if (now - (dr.saved || 0) > 15000) saveDraft();
  }
  tick = setInterval(function(){ tickFn(); dayTurn(); }, 1000);
  /* 開いたまま日付が変わったら、今日の解き直しの数・一覧などを描き直す */
  var dayNow = today();
  function dayTurn(){ if (!S.data || document.hidden || dayNow === today()) return; dayNow = today(); S.RQ = null; refreshAll(); }
  $("tmPause").addEventListener("click", function(){ var s = S.sess; if (!s) return;
    if (s.tm && (s.type === "d" || s.type === "b")) { tickFn(); s.tm.run = !s.tm.run; s.tm.last = Date.now(); tmSave(); timerShow(); if (!s.tm.run) AU.el.pause(); return; }
    tickFn(); s.run = !s.run; s.last = Date.now(); timerShow(); saveDraft(); if (!s.run) AU.el.pause(); });
  /* リスニングの音声：回の au があれば、暗号化した audio/<回>.mp3 を復号して再生する。
     大問別は大問の at:[始め, 終わり]（秒）の部分だけ、通しは最初から最後まで。通しでタイマーを止めると音声も止まり、再生するとタイマーも進む */
  var AU = { el:new Audio(), eid:null, url:null, a:0, b:0, tok:0 };
  AU.el.preload = "auto";
  function auRange(){
    var s = S.sess, e = s && S.EX[s.eid]; if (!e || !e.au) return null;
    var ds = s.type === "b" ? [daiOf(s.eid, s.d)] : e.dai.filter(function(d){ return (s.dais || []).indexOf(d.n) >= 0; });
    var at = ds.filter(function(d){ return d && d.at; });
    if (s.type === "b" && at.length) return { eid:e.id, a:at[0].at[0], b:at[0].at[1] };
    if (s.type === "t" && at.length && at.length === ds.length && ds.length < e.dai.length) return { eid:e.id, a:Math.min.apply(null, at.map(function(d){ return d.at[0]; })), b:Math.max.apply(null, at.map(function(d){ return d.at[1]; })) };
    return { eid:e.id, a:0, b:0 };   /* b:0 は最後まで */
  }
  function auEnd(){ return AU.b || (isFinite(AU.el.duration) ? AU.el.duration : 0); }
  function auShow(){
    var bar = $("auBar"); if (bar.hidden) return;
    var ready = AU.url && AU.el.src === AU.url && AU.el.readyState >= 1, len = Math.max(0, auEnd() - AU.a), t = Math.max(0, Math.min(len, AU.el.currentTime - AU.a));
    ["auPlay", "auBack", "auFwd", "auSeek"].forEach(function(id){ $(id).disabled = !ready; });
    if (!ready) return;
    var pz = AU.el.paused; $("auIcPlay").hidden = !pz; $("auIcPause").hidden = pz;
    $("auPlay").setAttribute("aria-label", pz ? "再生" : "一時停止"); $("auPlay").title = pz ? "再生" : "一時停止";
    var sk = $("auSeek"); sk.max = String(len.toFixed(1)); if (!AU.drag) sk.value = String(t.toFixed(1));
    $("auTime").textContent = fmtT(t * 1000) + "／" + fmtT(len * 1000);
  }
  function auUpdate(){
    var r = auRange(), bar = $("auBar");
    AU.el.pause();
    if (!r) { bar.hidden = true; return; }
    var same = AU.eid === r.eid && AU.a === r.a && AU.b === r.b;
    bar.hidden = false; AU.a = r.a; AU.b = r.b;
    if (AU.eid === r.eid && AU.url) { if (AU.el.readyState >= 1 && !same) AU.el.currentTime = AU.a; auShow(); return; }   /* 同じ回・同じ部分に戻ったときは続きから */
    var tok = ++AU.tok; AU.eid = r.eid;
    if (AU.url) { AU.el.removeAttribute("src"); AU.el.load(); URL.revokeObjectURL(AU.url); AU.url = null; }
    $("auTime").textContent = "音声を読み込んでいます…"; auShow();
    env.fetchPlain("audio/" + r.eid + ".mp3", { cache:"no-cache" }).then(function(res){ if (!res.ok) throw new Error(res.status); return res.arrayBuffer(); }).then(function(buf){
      if (tok !== AU.tok) return;
      AU.url = URL.createObjectURL(new Blob([buf], { type:"audio/mpeg" })); AU.el.src = AU.url; AU.el.load();
    }).catch(function(){ if (tok !== AU.tok) return; AU.eid = null; $("auTime").textContent = "音声を読み込めませんでした（開き直してください）"; });
  }
  /* 速度（0.8〜1.5倍。東大リスニングと同じ段。この端末に覚える） */
  var AU_SPD = [0.8, 0.9, 1, 1.1, 1.25, 1.5];
  function auSpeed(v){
    v = AU_SPD.indexOf(+v) >= 0 ? +v : 1; AU.spd = v; AU.el.defaultPlaybackRate = v; AU.el.playbackRate = v;
    [].forEach.call($("auSpd").querySelectorAll("button"), function(b){ b.setAttribute("aria-pressed", String(+b.dataset.v === v)); });
  }
  auSpeed(lsGet("ktx:auSpd", 1));
  $("auSpd").addEventListener("click", function(e){ var b = e.target.closest("button"); if (!b) return; auSpeed(b.dataset.v); lsSet("ktx:auSpd", AU.spd); });
  AU.el.addEventListener("loadedmetadata", function(){ AU.el.currentTime = AU.a; AU.el.playbackRate = AU.spd || 1; auShow(); });
  AU.el.addEventListener("timeupdate", function(){ if (AU.b && AU.el.currentTime >= AU.b) { AU.el.pause(); AU.el.currentTime = AU.b; } auShow(); });
  ["play", "pause", "ended", "seeked"].forEach(function(ev){ AU.el.addEventListener(ev, auShow); });
  $("auPlay").addEventListener("click", function(){
    if (!AU.el.paused) { AU.el.pause(); return; }
    var end = auEnd(); if (AU.el.currentTime < AU.a || (end && AU.el.currentTime >= end - 0.05)) AU.el.currentTime = AU.a;
    AU.el.play().catch(function(){});
    var s = S.sess; if (s && s.type === "t" && !s.att && !s.run) { tickFn(); s.run = true; s.last = Date.now(); timerShow(); saveDraft(); }
  });
  $("auBack").addEventListener("click", function(){ AU.el.currentTime = Math.max(AU.a, AU.el.currentTime - 10); });
  $("auFwd").addEventListener("click", function(){ var end = auEnd(); AU.el.currentTime = end ? Math.min(end, AU.el.currentTime + 10) : AU.el.currentTime + 10; });
  $("auSeek").addEventListener("input", function(){ AU.drag = true; var t = Number(this.value) || 0; $("auTime").textContent = fmtT(t * 1000) + "／" + fmtT(Math.max(0, auEnd() - AU.a) * 1000); });
  $("auSeek").addEventListener("change", function(){ AU.drag = false; AU.el.currentTime = AU.a + (Number(this.value) || 0); });
  function saveDraft(){ var dr = curDraft(); if (!dr) return; dr.upd = Date.now(); dr.saved = Date.now(); var body = { key:dr.key, e:dr.e, dais:dr.dais, picks:dr.picks, el:dr.el, tgt:dr.tgt, upd:dr.upd }; dbSet("dr", dr.key, body); }
  function leaveSession(){
    var s = S.sess; if (!s) return;
    if (s.type === "t" && !s.att) { tickFn(); saveDraft(); }
    if (s.tm) { tickFn(); tmSave(); }
    if (S.inkDirty) flushInk(); flushAll(); cancelStroke();
    S.sess = null; S.paperTok = (S.paperTok || 0) + 1; stack.innerHTML = ""; S.kvSp = null; kvUi(); awUpdate(); szUpdate(); ntUpdate(); auUpdate();
    timerShow();
  }
  function dGrade(){
    var s = S.sess; if (!s || s.type !== "d" || !S.rec[s.qid] || S.rec[s.qid].done) return;   /* 確かめの窓を開いたまま別の画面へ移ったとき */
    gradeRec(s.qid, daiPicks(s.eid, s.d, [s.qid]), tmFinish()); liftRecs(S.rec);   /* この問の答えで、先に解いた問の点が決まることがある（alts の if） */
    renderDrawer(true); renderBadge(); renderQHead(); timerShow();
  }
  /* 解答番号 ks のうちマークしていないもののお知らせ（通し・設問別・大問別で共通）。全部マークしてあれば空 */
  function missText(e, ks, P){ var n = ks.filter(function(k){ return P[k] == null; }).length; return n ? "マークしていない" + (e.kana ? "空欄" : "解答番号") + "が" + n + "個あります。" : ""; }
  function submitTimed(){
    var s = S.sess, dr = curDraft(); if (!dr) return;
    var e = S.EX[s.eid];
    tickFn();
    var ks = e.rows.filter(function(r){ return s.dais.indexOf(r.d) >= 0 && !(e.sel && e.sel.indexOf(r.d) >= 0); }).map(function(r){ return r.k; });
    confirmBox(missText(e, ks, dr.picks) + "採点しますか？（かかった時間 " + fmtT(dr.el) + "）", [{ t:"採点する", f:finishTimed }, { t:"続ける", sub:true }]);
  }
  function finishTimed(){
    var s = S.sess, dr = curDraft(); if (!dr) return;   /* 確かめの窓を開いたまま別の画面へ移ったとき */
    var e = S.EX[s.eid];
    var ts = Date.now(), id = s.eid + "-" + ts;
    var a = { id:id, e:s.eid, dais:s.dais.slice(), picks:Object.assign({}, dr.picks), el:dr.el, at:today(), ts:ts };
    if (isDrill(e)) a.cp = 1;
    S.att[id] = a;
    if (a.cp) { copyAtt(e, a); S.RQ = null; renderBadge(); }
    dbSet("t", id, a);   /* 写す前の控え（a.bk）を付けてから保存する */
    delete S.dr[s.key]; dbDel("dr", s.key);
    var g = grade(e, a.picks, a.dais);
    S.sess.att = id; S.sess.run = false;
    renderXHead(); renderDrawer(true); $("drBody").scrollTop = 0; timerShow(); setHash("a-" + id, true);
    toast("採点しました　" + g.tot + "／" + g.max + "点");
  }

  /* 通しの結果を設問別・大問別の記録（q）にも写す（決まりは src/redo.js の applyTimed。2026-12-22 利用者の声「通しって解きなおし演習に入らなくないすか」）。
     通しの得点（t）はそのまま。写すのは採点で数えた大問の問（選ばなかった選択問題は写さない）。返り値は点を落として解き直しに入れた問の数。
     設問別・大問別で今の回を使っている問（大問別の科目は大問の中のどれか）は、その回の書き込みを archKey(今のキー, 今の回数) へしまってから
     回数を1つ進めて写す。しまえるまでのあいだ（しまえなかったときも）、点を落とした問は先に解き直しへ入れておく。
     old：公開より前の通しを写すとき（backfillAtt）。大問ごとにいちばん新しい通しだけ、設問別・大問別で同じ日かそれより後に解いた問（大問）は写さない。
     今の回を使っている問は回数を進めず（書き込みもしまわず）、点を落とした問を解き直しに入れるだけ */
  function copyAtt(e, a, old){
    var B = isB(e), n = 0;
    e.dai.forEach(function(d){
      if (!attHas(e, a, d.n)) return;
      if (old && attemptsOf(e.id).filter(function(x){ return attHas(e, x, d.n); })[0] !== a) return;
      (B ? [d.qs.slice()] : d.qs.map(function(id){ return [id]; })).forEach(function(ids){
        ids = ids.filter(function(id){ return qScore(S.Q[id], {}).max > 0; }); if (!ids.length) return;
        if (old && ids.some(function(id){ var r = S.rec[id]; return !!r && r.hist.some(function(h){ return (h.d || "") >= a.at; }); })) return;
        if (!old) { a.bk = a.bk || {}; ids.forEach(function(id){ a.bk[id] = snapTimed(S.rec[id]); }); }   /* 写す前の控え（消すときに戻す。undoAtt） */
        var sc = function(id){ return qScore(S.Q[id], a.picks); };
        var put = function(id, tryNo){ var q = S.Q[id], P = {}; q.k.forEach(function(k){ if (a.picks[k] != null) P[k] = a.picks[k]; }); applyTimed(ensureRec(id), P, sc(id), a.at, addDays, tryNo); queueSave(id); };
        if (!ids.some(function(id){ return busyRec(S.rec[id]); })) {
          var t0 = B ? bTry(d) : 0; ids.forEach(function(id){ put(id, t0); if (sc(id).got < sc(id).max) n++; }); return;
        }
        ids.forEach(function(id){ if (markTimedMiss(ensureRec(id), sc(id), a.at, addDays)) { queueSave(id); n++; } });
        if (old) return;
        var key = B ? "b-" + e.id + "-" + d.n : "q-" + ids[0], tag = B ? bTry(d) : ensureRec(ids[0]).a;
        var sig = function(){ return ids.map(function(id){ return recSig(S.rec[id]); }).join("|"); }, sig0 = sig();
        /* 書き込みは画面に出ていないので、読めなければ「書き込みなし」とみなさずにやめる（電波がないときに採点すると、しまわずに消していた。2026-12-29 に直した） */
        stashInk(key, tag).then(function(ok){
          if (!ok || S.attGone[a.id] || sig() !== sig0) return;   /* しまえなかった・そのあいだに通しの結果を消した・解いた：解き直しに入れただけにしておく */
          if (S.sess && (S.sess.type === "d" || S.sess.type === "b") && inkKeyOf(S.sess) === key) return;   /* そのあいだに開いた */
          ids.forEach(function(id){ put(id, tag + 1); });
          clearInkDoc(key, ok.b, ok.v); S.RQ = null; refreshAll(); renderBadge();
        });
      });
    });
    return n;
  }
  /* 公開より前に採点した通し（cp なし）を一度だけ写す（2026-12-22 尾田さんがカードで「前の通しの間違いも入れて公開」を選んだ）。
     写したら、その回の写していない通しにはすべて cp を付けて保存する（もう写さない。古い通しを消しても、その前の通しは写さない）。
     記録が保存先から届いて少したってから（届いたばかりの記録は、この端末に残っていた古いものの場合があるため）、
     写す前にその通しを保存先から読み直し、別の端末ですでに写していれば（cp）写さない。読めないとき（電波がないなど）は次に開いたときに。
     見るだけモード（src/spectate.js）では何もしない */
  function backfillAtt(){
    if (S.bf || spectating() || !S.data) return;
    var cand = {};
    Object.keys(S.att).forEach(function(k){ var a = S.att[k], e = S.EX[a.e]; if (e && e.mode === "t" && isDrill(e) && !a.cp && a.at) (cand[a.e] = cand[a.e] || []).push(a); });
    var eids = Object.keys(cand); if (!eids.length) return;
    S.bf = true;
    var db = S.mode === "db" ? S.db : null;
    Promise.all(eids.map(function(eid){
      if (!db) return eid;
      return db.collection("t").doc(cand[eid][0].id).get().then(function(snap){ var v = snap.exists ? snap.data() : null; return v && !v.cp ? eid : null; }, function(){ return null; });
    })).then(function(ok){
      if (db && S.mode !== "db") { S.bf = false; return; }   /* そのあいだにこの端末の保存に切り替わった */
      var n = 0;
      ok.filter(Boolean).forEach(function(eid){
        var e = S.EX[eid], as = attemptsOf(eid).filter(function(a){ return !a.cp && a.at; });   /* 読み直すあいだに記録が届き直していてもよいように、今の記録から選び直す */
        as.forEach(function(a){ n += copyAtt(e, a, true); });
        as.forEach(function(a){ a.cp = 1; dbSet("t", a.id, a); });
      });
      S.RQ = null; refreshAll(); renderBadge();
      if (n) toast("前の通しで点を落とした" + n + "問を、解き直しに入れました");
    });
  }

  /* 通しの結果 a を消す前に、その通しから設問別・大問別の記録（q）へ写した分を外す（2026-12-28 利用者の声「ふざけてやって戻ったら消せなくなった」。
     決まりは src/redo.js の undoTimed）。写したあと答え合わせしていない問は、写す前の控え（a.bk）のとおりに戻す。
     回数を進めて写した問（設問別・大問別で解いていた問）は、しまった書き込み（archKey(キー, 前の回数)）を今のキーへ戻してから前の回数に戻す。
     今のキーに別の書き込みがあるときと、控えがないときは「解き直す」を押したあとの白紙にする（しまった書き込みは消さない）。
     先に書き込みを全部戻し、戻せてから記録をまとめて変える。読めない・書けない（電波がないなど）ときは記録を何も変えずに false。
     同じ大問をあとの通しからも写していれば、写した1回を外すだけ。返り値は Promise（変えられたら true） */
  S.attGone = {};
  function undoAtt(e, a){
    if (!a.cp || !isDrill(e)) return Promise.resolve(true);
    var B = isB(e), G = [];
    S.attGone[a.id] = 1;   /* 書き込みをしまい終わるのを待っている分（copyAtt）は、もう写さない */
    e.dai.forEach(function(d){
      if (!attHas(e, a, d.n)) return;
      (B ? [d.qs.slice()] : d.qs.map(function(id){ return [id]; })).forEach(function(ids){
        ids = ids.filter(function(id){ return qScore(S.Q[id], {}).max > 0; });
        if (ids.length) G.push({ d:d.n, ids:ids, key:B ? "b-" + e.id + "-" + d.n : "q-" + ids[0] });
      });
    });
    var bk = function(id){ return a.bk && Object.prototype.hasOwnProperty.call(a.bk, id) ? a.bk[id] : undefined; };
    var sc = function(id){ return qScore(S.Q[id], a.picks); };
    var newer = function(g){ return attemptsOf(e.id).filter(function(x){ return x.id !== a.id && x.cp && x.ts > a.ts && attHas(e, x, g.d); }); };
    var live = function(g){ return !newer(g).length && g.ids.every(function(id){ var r = S.rec[id]; return !!r && timedLive(r, a.at, sc(id)) && r.a === g.tag + 1; }); };
    return Promise.all(G.map(function(g){
      var bs = g.ids.map(bk);
      g.tag = Math.max.apply(null, bs.map(function(b){ return b ? b.a : 1; }));
      g.adv = bs.some(function(b){ return !!b && busyRec(b); });   /* 回数を進めて写した（copyAtt が前の書き込みをしまった） */
      if (!g.adv || !live(g)) { g.back = !g.adv; return true; }
      return inkBack(g.key, g.tag).then(function(v){ g.back = v !== "keep"; if (typeof v === "function") g.put = v; return v !== "ng"; });
    })).then(function(oks){   /* 全部読めてから書く（読めないものがあれば、どれも戻さない） */
      return oks.indexOf(false) >= 0 ? oks : Promise.all(G.map(function(g){ return g.put ? g.put() : true; }));
    }).then(function(oks){
      if (oks.indexOf(false) >= 0) { delete S.attGone[a.id]; return false; }
      G.forEach(function(g){
        var nw = newer(g), back = g.back && (!g.adv || live(g));   /* 待っているあいだに記録が変わっていないか、もう一度見る */
        g.ids.forEach(function(id){
          var s0 = sc(id), skip = nw.filter(function(x){ var t = qScore(S.Q[id], x.picks); return x.at === a.at && t.got === s0.got && t.max === s0.max; }).length;
          var v = undoTimed(S.rec[id], bk(id), a.at, s0, addDays, { back:back, keep:nw.length > 0, skip:skip });
          if (v === "del") { clearTimeout(saveT[id]); saveT[id] = null; delete S.pending[id]; delete S.rec[id]; dbDel("q", id); spGone([id]); }
          else if (v) queueSave(id);
        });
      });
      liftRecs(S.rec); S.RQ = null;   /* 控えに残っていた前の採点の点も直す */
      return true;
    });
  }
  /* しまった書き込み archKey(key, tag) を今のキー key へ戻す（写す前の回数に戻すとき）。しまった方は消さずに残す。
     "ok"：もう戻してある・しまったものがない、関数：それを呼ぶと戻す（戻せたら true）、"keep"：今のキーに別の書き込みがあるので戻さない、
     "ng"：読めない・時間がかかりすぎる（何も決められないので、記録も変えない） */
  function inkBack(key, tag){
    if (S.inkKey === key || hGet(key)) return Promise.resolve("keep");
    var job = Promise.all([readInk(key, true), readInk(archKey(key, tag), true)]).then(function(v){
      var cur = cleanInk(v[0]), old = cleanInk(v[1]);
      if (inkCount(cur)) return JSON.stringify(cur) === JSON.stringify(old) ? "ok" : "keep";
      if (!inkCount(old)) return "ok";
      var out = inkBody(old, v[0] && v[0].v, v[0] ? +v[0].upd || 0 : BASE_NONE);
      return function(){
        if (S.mode === "db" && S.db && cpSet("ktx:ink:" + key, out)) { inkMine[key] = 1; sendInk(key); return true; }   /* この端末に控えられれば、送り終わるのは待たない（電波がなくても、戻ったら送る。入りきらない分は端末に残す） */
        dropCopy(key);
        return writeInk(key, { pages:old, upd:out.upd, v:out.v });
      };
    }).catch(function(){ return "ng"; });
    return Promise.race([job, new Promise(function(res){ setTimeout(function(){ res("ng"); }, 10000); })]);
  }

  /* ---------- マークの欄 ---------- */
  var drawer = $("drawer"), fab = $("openAns");
  function setDrawer(open){
    S.drOpen = open; var show = !!S.sess && (S.view === "y" || S.view === "x");
    drawer.hidden = !open || !show; fab.hidden = open || !show;
    document.body.classList.toggle("ans-open", open && show);
    document.body.classList.toggle("dr-bottom", open && show);
    lsSet("ktx:drawer", open ? 1 : 0);
    if (!open || !show) document.documentElement.style.setProperty("--dr-h", "0px");
    setTimeout(layout, 0);
  }
  fab.addEventListener("click", function(){ setDrawer(true); });
  $("closeAns").addEventListener("click", function(){ setDrawer(false); });
  if (window.ResizeObserver) new ResizeObserver(function(){ document.documentElement.style.setProperty("--dr-h", (drawer.hidden ? 0 : drawer.offsetHeight) + "px"); }).observe(drawer);

  function bubbles(e, k, P, showAns){
    var R = itemsOf(e).R[k];
    var ms = marksOf(e);
    return '<div class="bub"' + (e.mk && ms.length > 10 ? ' style="grid-template-columns:repeat(' + Math.ceil(ms.length / 2) + ',minmax(0,32px))"' : "") + ' role="group" aria-label="' + (e.kana ? "空欄" : "解答番号") + esc(keyLabel(e, k)) + 'のマーク">' + ms.map(function(c){
      return '<button type="button" class="opt' + (showAns && okv(R.a, c) ? " is-ans" : "") + '" data-k="' + k + '" data-c="' + esc(c) + '" aria-pressed="' + (P[k] === c) + '" aria-label="' + esc(symName(c)) + '">' + esc(symLab(c)) + "</button>";
    }).join("") + "</div>";
  }
  /* full：その問の点が満点（ほかの問をあとで解き直しても、この問の色は変えない） */
  function keyRow(e, k, P, done, full){
    var R = itemsOf(e).R[k], st = done ? (full ? "o" : keyState(e, k, P)) : "";
    var h = '<div class="mrow' + (st ? " r-" + st : "") + '"><button type="button" class="no" data-goto="' + k + '">' + esc(keyLabel(e, k)) + "</button>" + bubbles(e, k, P, done);
    if (done) h += '<div class="rv"><span>あなた <b>' + (P[k] != null ? esc(symLab(P[k])) : "—") + "</b></span><span>正解 <b>" + esc(String(R.a).split("|").map(symLab).join("・")) + "</b></span>" + (R.p ? "<span>" + R.p + "点</span>" : "") + "</div>";
    return h + "</div>";
  }
  function noteOf(e, keys){
    var I = itemsOf(e), out = [];
    function vtxt(v){ return v.map(symLab).join(""); }
    I.list.forEach(function(it){
      if (it.keys.length < 2 && !(it.r && (it.r.alt || it.r.req)) && !(it.g && (it.g.req || it.g.alts || it.g.one))) return;
      if (!it.keys.some(function(k){ return keys.indexOf(k) >= 0; })) return;
      var L = it.keys.map(function(k){ return keyLabel(e, k); }).join(e.kana ? "" : "・");
      if (it.t === "set") out.push(L + "は順序を問わない（各" + I.R[it.keys[0]].p + "点）");
      else if (it.t === "g") {
        var g = it.g, rq = (g.req || []).filter(function(k){ return typeof k === "string"; });
        /* 数学・情報で、空欄がいくつかあって全部正解で点、というふつうの決まりは書かない */
        if (e.kana && !g.order && !g.one && !g.alts && !rq.length) return;
        var alt = "";
        if (g.alts && e.kana) alt = "（" + g.alts.map(function(a){ return vtxt(a.v) + (a.p < g.p ? "なら" + a.p + "点" : "も正解") + (a.if ? "（" + keyLabel(e, a.if[0]) + "が" + symLab(a.if[1]) + "のとき）" : ""); }).join("、") + "）";
        else if (g.alts && g.alts.every(function(a){ return a.p >= g.p && !a.if; })) alt = "（" + g.alts.map(function(a){ return a.v.map(symLab).join("と"); }).join("、") + "の組合せも正解）";
        else if (g.alts) alt = "（ほかに部分点のある組合せあり）";
        out.push(L + "は" + (g.order ? "順序を問わず、" : "") + (it.keys.length > 1 ? "全部正解で" : "正解で") + g.p + "点" + (g.one ? "（1つだけ正解なら" + g.one + "点）" : "") + alt +
          (rq.length ? "（" + rq.map(function(k){ return keyLabel(e, k); }).join(e.kana ? "" : "・") + (!e.kana ? "も" : rq.length > 1 ? "が全部" : "が") + "正解のときのみ）" : ""));
      }
      else if (it.r.alt) out.push(L + "は" + Object.keys(it.r.alt).map(function(v){ return v + "なら" + it.r.alt[v] + "点"; }).join("、"));
      else if (it.r.req) out.push(L + "は" + keyLabel(e, it.r.req[0]) + "で" + it.r.req[1] + "を答えたときのみ点");
    });
    return out;
  }
  function renderDrawer(full){
    var s = S.sess; if (!s) return;
    if (s.type === "d") return renderDrawerD(full);
    if (s.type === "b") return renderDrawerB(full);
    var e = S.EX[s.eid], a = s.att ? S.att[s.att] : null, dr = curDraft(), P = a ? a.picks : dr.picks, done = !!a;
    $("dr-title").textContent = done ? "結果" : "マークシート";
    $("drSub").textContent = exLabel(e) + " " + e.course;
    fab.textContent = "◀"; fab.title = (done ? "結果" : "マーク") + "の欄をひらく"; fab.setAttribute("aria-label", fab.title);
    var h = "";
    if (done) {
      var g = grade(e, P, a.dais);
      h += '<div class="res"><span>得点 <span class="big">' + g.tot + "／" + g.max + "</span></span><span>時間 " + fmtT(a.el) + "</span><span>" + esc(md(a.at)) + "</span></div>";
      h += '<table class="rtab"><thead><tr><th>大問</th><th>得点</th><th>配点</th><th>得点率</th></tr></thead><tbody>' + a.dais.map(function(n){
        return "<tr><td>第" + n + "問" + ((e.sel || []).indexOf(n) >= 0 ? "（選択）" : "") + "</td><td>" + g.sc[n] + "</td><td>" + g.mx[n] + "</td><td>" + Math.round(g.sc[n] / (g.mx[n] || 1) * 100) + "%</td></tr>";
      }).join("") + "</tbody></table>";
      var wrong = []; e.dai.forEach(function(d){ if (a.dais.indexOf(d.n) < 0) return; d.qs.forEach(function(qid){ var r = qScore(S.Q[qid], P); if (r.got < r.max && !(d.sel && !S.Q[qid].k.some(function(k){ return P[k] != null; }))) wrong.push(qid); }); });
      h += '<p class="note">' + (wrong.length ? "点を落とした問" : "全問正解") + "</p>";
      if (wrong.length) h += '<div class="acts">' + wrong.map(function(qid){ var q = S.Q[qid]; return '<button type="button" class="btn small" data-goq="' + qid + '">' + (e.per ? "" : "第" + q.d + "問 ") + esc(qLab(q)) + "</button>"; }).join("") + "</div>";
      if (wrong.length && a.cp) h += '<p class="mline">解き直しの予定に入れました（' + esc(md(addDays(a.at, RS_DAYS))) + "〜）</p>";   /* copyAtt */
      h += aiPkBtn();
    }
    e.dai.forEach(function(d){
      if (s.dais.indexOf(d.n) < 0) return;
      h += '<div class="dsec"><span>' + esc(daiName(e, d.n)) + (d.sel ? "（選択）" : "") + "</span><span class=\"mline\">配点" + d.pts + "</span></div>";
      e.rows.filter(function(r){ return r.d === d.n; }).sort(function(x, y){ return x.n - y.n; }).forEach(function(r){ h += keyRow(e, r.k, P, done); });
      var nt = done ? noteOf(e, e.rows.filter(function(r){ return r.d === d.n; }).map(function(r){ return r.k; })) : [];   /* 配点の注は採点のあと */
      if (nt.length) h += '<p class="mline">' + esc(nt.join("。")) + "</p>";
    });
    if (!done) h += '<div class="acts"><button type="button" class="btn primary" id="tSubmit">採点する</button></div>';   /* 中断は上の「← 得点表」で（途中の記録は残る） */
    else h += '<div class="acts"><button type="button" class="btn primary" id="tAgain">' + (e.per ? "この大問をもう一度、時間を測って解く" : "この回をもう一度、通しで解く") + '</button></div>';
    if ((e.note || []).length) h += '<p class="mline">' + esc(e.note.join("。")) + "</p>";
    if (done) h += '<p class="mline" id="inkNote">' + esc(s.inkNote || "") + "</p>";
    if (done) h += '<div class="acts"><button type="button" class="btn small" id="tDel">この結果を消す</button></div>';   /* 設問別・大問別の「記録を消す」と同じ所・同じ見た目（2026-12-29 尾田さん「今の設問別リセットとそろえた場所において」） */
    h += '<p class="status" id="status" aria-live="polite"></p>';
    $("drBody").innerHTML = h;
  }
  var GHELP = "同じ根拠で判断できたら○、できなかった・怪しかったら×";   /* 判断の根拠の○×の説明（設問別・大問別で同じ1行） */
  function groundsHtml(q, r){
    var sf = S.sess && S.sess.type === "b" ? "-" + q.id : "";   /* 大問別では1画面に設問がいくつも並ぶので id を分ける */
    var G = kkOf(q.id), h = '<section class="blk" id="gblk' + sf + '"><h3>判断の根拠';
    if (G === undefined) return h + '</h3><p class="ghelp">読み込んでいます…</p></section>';
    if (!G) return h + '</h3><p class="ghelp">' + (S.EX[q.e] && S.EX[q.e].s === "listen" ? "リスニングの根拠は、放送文（スクリプト）が手に入ったら足します。" : "この問の根拠はまだ準備中です。") + '</p></section>';
    var c = oxCount(r);
    var st = qState(q.id);
    h += '<span class="gcnt" id="gcnt' + sf + '">印 ' + (c.o + c.x) + " / " + G.g.length + '</span><span class="gres s-' + st + '" id="gres' + sf + '">この問 ' + esc(QST[st]) + "</span></h3>";
    if (!sf) h += '<p class="ghelp">' + GHELP + '</p>';   /* 大問別（sf あり）は上に1回だけ出している */
    h += '<ol class="gl">';
    var ex = S.EX[q.e], mcCtx = { ref:exFull(ex) + " 第" + q.d + "問 " + qLab(q), h:isB(ex) ? "b-" + q.e + "-" + q.d : "q-" + q.id };   /* ×を付けた根拠の「カードにする」（src/mcard.js） */
    G.g.forEach(function(t, i){
      var m = r.ox[i] || "";
      h += '<li class="gi' + (m ? " m-" + m : "") + '"><div class="gt">' + esc(t) + '</div><div class="ox" role="group" aria-label="根拠' + (i + 1) + '">' +
        [["o", "○", "同じ根拠で判断できた"], ["x", "×", "できなかった・怪しかった"]].map(function(b){ return '<button type="button" class="' + b[0] + '" data-oxq="' + q.id + '" data-oxi="' + i + '" data-oxm="' + b[0] + '" aria-pressed="' + (m === b[0]) + '" aria-label="' + b[1] + " " + b[2] + '" title="' + b[2] + '">' + b[1] + "</button>"; }).join("") + "</div>" + mcBtnHtml(q.id, i, mcCtx) + "</li>";
    });
    h += "</ol>";
    if (G.p) h += '<p class="gp"><b>要点</b>' + esc(G.p) + "</p>";
    return h + "</section>";
  }
  function renderDrawerD(){
    var q = S.Q[S.sess.qid], e = S.EX[q.e], r0 = getRec(q.id) || newRec(), r = r0;
    if (S.sess.fresh) { r = newRec(); r.a = r0.a + 1; }   /* 白紙で開いたときは新しい回のように描く（記録は変えない） */
    $("dr-title").textContent = dLab(q);
    $("drSub").textContent = exLabel(e) + (e.course.length > 2 ? " " + e.course : "") + "　第" + q.d + "問" + (r.a > 1 ? "　" + r.a + "回目" : "");
    fab.textContent = "◀"; fab.title = (r.done ? "結果" : "マーク") + "の欄をひらく"; fab.setAttribute("aria-label", fab.title);
    var h = archBar(S.sess) + freshBar(S.sess) + '<section class="blk">';
    q.k.forEach(function(k){ h += keyRow(e, k, r.done ? daiPicks(q.e, q.d) : r.pick, r.done, fullRec(r)); });
    var nt = r.done ? noteOf(e, q.k) : []; if (nt.length) h += '<p class="mline">' + esc(nt.join("。")) + "</p>";   /* 配点の注は答え合わせのあと（答えのヒントになるため） */
    h += "</section>";
    if (!r.done) h += '<div class="acts"><button type="button" class="btn primary" id="dCheck">答え合わせ</button></div>';
    else {
      var cls = r.sc.got >= r.sc.max ? "okm" : r.sc.got > 0 ? "ptm" : "ngm", lab = r.sc.got >= r.sc.max ? "○ 正解" : r.sc.got > 0 ? "部分点" : "× 不正解";   /* △は「正解だが根拠が怪しい」に使うので部分点には付けない */
      h += '<div class="res"><span class="' + cls + '">' + lab + '</span><span><span class="big">' + r.sc.got + "／" + r.sc.max + "</span>点</span>" + '<span class="rsflag" id="rsf"' + (rsOf(r) ? ">解き直し " + md(rsOf(r).due) + "〜" : " hidden>") + "</span></div>";
      var lh = r.hist[r.hist.length - 1]; if (lh && lh.el) h += '<p class="mline tmres' + (lh.el > tgtQ(q) ? " over" : "") + '">' + esc(tmLine(lh.el, tgtQ(q))) + "</p>";
      h += groundsHtml(q, r);
      h += '<section class="blk"><h3><label for="memo">メモ</label></h3><textarea id="memo" class="lined" spellcheck="false"></textarea></section>';
      h += '<div class="acts">' + (neighbor(1) ? '<button type="button" class="btn primary" id="goNext">' + (runPos() >= 0 ? "次の復習の問へ" : "次の問へ") + "</button>" : runPos() >= 0 ? '<button type="button" class="btn primary" id="goRev">復習の画面へ（最後の問です）</button>' : '<button type="button" class="btn primary" id="goList">一覧へ</button>') + '<button type="button" class="btn" id="toggleRs">' + (rsOf(r) ? "解き直しから外す" : "解き直しに入れる") + '</button><button type="button" class="btn" id="redoQ">解き直す</button></div>' + aiPkBtn();
    }
    if (r.done && r.hist.length) h += '<p class="mline">これまで：' + esc(r.hist.slice(-6).map(function(x){ return md(x.d) + (x.src === "t" ? " 通し " : " ") + histText(x, "問" + q.q + "全体"); }).join("　")) + "</p>";   /* 小問に分ける前の回は、まとめた問の点（src/split.js） */
    h += archBtns(prevTries(r0.hist.map(function(x){ return x.a; }), r0.a));   /* 白紙で開いたときの前回の書き込みは、まだしまっていないので「前回の結果を見る」から */
    if (recIds(q.e).some(function(id){ return hasRec(S.rec[id]); })) h += '<div class="acts"><button type="button" class="btn small" id="dDel">記録を消す</button></div>';
    h += '<p class="status" id="status" aria-live="polite"></p>';
    $("drBody").innerHTML = h;
    if ($("memo")) $("memo").value = r.memo;
  }
  $("drBody").addEventListener("click", function(ev){
    var b = ev.target.closest("button"); if (!b) return;
    var s = S.sess; if (!s) return;
    if (b.dataset.goq) { scrollToQ(b.dataset.goq, true); return; }
    if (b.id === "aiPkBtn") { aiPkOpen(); return; }
    if (b.id === "gSee") {   /* 白紙で開いた問で、前回のマーク・結果・書き込みを出す（解き直しは始めない） */
      if (!s.fresh) return;
      s.fresh = false; s.arch = null; s.locked = false; loadInk(inkKeyOf(s)); tmStart();
      if (s.type === "d") renderQHead(); else renderBHead();
      renderDrawer(true); $("drBody").scrollTop = 0; return;
    }
    if (b.dataset.whole && s.type === "b") {   /* 白紙で開いた大問：解き直しの問だけ ⇔ 大問ぜんぶ */
      if (!s.fresh) return;
      s.whole = b.dataset.whole === "1"; tmStart();
      renderDrawer(true); $("drBody").scrollTop = 0; return;
    }
    if (b.dataset.arch && s.hold) { toast("前回の書き込みをしまっています。少し待ってから押してください"); return; }
    if (b.dataset.arch && (s.type === "d" || s.type === "b")) {
      var tag = +b.dataset.arch; s.arch = tag; s.locked = true; renderDrawer(true); $("drBody").scrollTop = 0;
      showArch(archKey(inkKeyOf(s), tag)).then(function(found){ if (!found && S.sess === s && s.arch === tag) toast(tag + "回目の書き込みは残っていません"); });
      return;
    }
    if (b.id === "archBack") { s.arch = null; s.locked = false; noInk(); if (!s.fresh) loadInk(inkKeyOf(s)); renderDrawer(true); return; }   /* 白紙で開いたままなら白紙に戻る */
    if (b.dataset.oxm && s.type === "b") {
      var oq = b.dataset.oxq, rb = ensureRec(oq); if (!rb.done) return;
      var ib = b.dataset.oxi, mb = b.dataset.oxm;
      if (rb.ox[ib] === mb) delete rb.ox[ib]; else rb.ox[ib] = mb;
      var lib = b.closest(".gi"), cb = rb.ox[ib] || "";
      lib.className = "gi" + (cb ? " m-" + cb : "");
      lib.querySelectorAll("button").forEach(function(x){ x.setAttribute("aria-pressed", String(x.dataset.oxm === cb)); });
      var cc = oxCount(rb), Gb = kkOf(oq), stb = qState(oq);
      if ($("gcnt-" + oq) && Gb) $("gcnt-" + oq).textContent = "印 " + (cc.o + cc.x) + " / " + Gb.g.length;
      if ($("gres-" + oq)) { $("gres-" + oq).className = "gres s-" + stb; $("gres-" + oq).textContent = "この問 " + QST[stb]; }
      oxRedo(oq); queueSave(oq); renderBadge();
      var qcb = document.querySelector('#qchips [data-q="' + oq + '"]'); if (qcb) qcb.className = "qc s-" + stb;
      return;
    }
    if (b.dataset.oxm && s.type === "d") {
      var r5 = ensureRec(s.qid); if (!r5.done) return;
      var i5 = b.dataset.oxi, m5 = b.dataset.oxm;
      if (r5.ox[i5] === m5) delete r5.ox[i5]; else r5.ox[i5] = m5;
      var li = b.closest(".gi"), cur = r5.ox[i5] || "";
      li.className = "gi" + (cur ? " m-" + cur : "");
      li.querySelectorAll("button").forEach(function(x){ x.setAttribute("aria-pressed", String(x.dataset.oxm === cur)); });
      var c5 = oxCount(r5), G5 = kkOf(s.qid), st5 = qState(s.qid); if ($("gcnt") && G5) $("gcnt").textContent = "印 " + (c5.o + c5.x) + " / " + G5.g.length;
      if ($("gres")) { $("gres").className = "gres s-" + st5; $("gres").textContent = "この問 " + QST[st5]; }
      oxRedo(s.qid); queueSave(s.qid); renderBadge();
      var qc = document.querySelector('#qchips [data-q="' + s.qid + '"]'); if (qc) qc.className = "qc s-" + st5;
      return;
    }
    if (b.dataset.goto) { var e0 = S.EX[s.eid], k0 = b.dataset.goto, q0 = S.QORD.filter(function(id){ var x = S.Q[id]; return x.e === e0.id && x.k.indexOf(k0) >= 0; })[0]; if (q0) scrollToQ(q0, true); return; }
    if (b.classList.contains("opt")) {
      var k = b.dataset.k, c = b.dataset.c;
      if (s.fresh) freshStart();   /* 白紙で開いた問に最初にマークしたら解き直しを始める */
      if (s.type === "t") {
        var dr = curDraft(); if (!dr) return;
        if (dr.picks[k] === c) delete dr.picks[k]; else dr.picks[k] = c;
        b.parentNode.querySelectorAll(".opt").forEach(function(o){ o.setAttribute("aria-pressed", String(dr.picks[k] === o.dataset.c)); });
        clearTimeout(S.drT); S.drT = setTimeout(saveDraft, 800);
      } else if (s.type === "b") {
        var bq = daiOf(s.eid, s.d).qs.filter(function(id){ return S.Q[id].k.indexOf(k) >= 0; })[0]; if (!bq) return;
        var rk = ensureRec(bq); if (rk.done) return;
        if (rk.pick[k] === c) delete rk.pick[k]; else rk.pick[k] = c;
        b.parentNode.querySelectorAll(".opt").forEach(function(o){ o.setAttribute("aria-pressed", String(rk.pick[k] === o.dataset.c)); });
        queueSave(bq);
        var qck = document.querySelector('#qchips [data-q="' + bq + '"]'); if (qck) qck.className = "qc s-" + qState(bq);
      } else {
        var r = ensureRec(s.qid); if (r.done) return;
        if (r.pick[k] === c) delete r.pick[k]; else r.pick[k] = c;
        b.parentNode.querySelectorAll(".opt").forEach(function(o){ o.setAttribute("aria-pressed", String(r.pick[k] === o.dataset.c)); });
        queueSave(s.qid);
      }
      return;
    }
    if (b.id === "tSubmit") { submitTimed(); return; }
    if ((b.id === "tAgain" || b.id === "tDel") && !S.att[s.att]) { leaveSession(); setView("t"); toast("この結果は、ほかの端末で消されています"); return; }
    if (b.id === "tAgain") { var a = S.att[s.att], ea = S.EX[a.e]; confirmBox("もう一度" + tgtMin(ea, a.dais) + "分で解きますか？（前回の書き込みは消さずにしまっておきます）", [{ t:"始める", f:function(){ startTimed(a.e, true, ea.per ? a.dais : null); } }, { t:"やめる", sub:true }]); return; }
    if (b.id === "tDel") {
      var id = s.att, at0 = S.att[id], et = S.EX[at0.e]; if (s.delBusy) return;
      confirmBox("この結果を消しますか？元に戻せません。" + (at0.cp ? (isB(et) ? "大問別" : "設問別") + "に写した結果と解き直しの予定も、通しの前に戻します。" : ""), [{ t:"消す", ng:true, f:function(){
        if (s.delBusy) return;
        s.delBusy = true; setStatus("消しています");
        undoAtt(et, at0).then(function(ok){
          s.delBusy = false;
          if (!ok) { if (S.sess === s) setStatus(""); toast("消せませんでした。電波のよい所でもう一度押してください"); return; }
          flushAll();   /* 戻した記録を先に保存してから、通しの結果を消す */
          delete S.att[id]; dbDel("t", id); renderBadge();
          if (S.sess === s) { leaveSession(); setView("t"); } else refreshAll();
          toast("消しました");
        });
      } }, { t:"やめる", sub:true }]);
      return;
    }
    if ((b.id === "dCheck" || b.id === "bCheck") && s.fresh) { toast("マークしてから押してください"); return; }   /* 白紙で開いたまま：記録には前回のマークが残っている */
    if (b.id === "dCheck") {
      if (!Object.keys(ensureRec(s.qid).pick).length) { toast("マークしてから押してください"); return; }
      var md0 = missText(S.EX[s.eid], S.Q[s.qid].k, S.rec[s.qid].pick);
      if (md0) confirmBox(md0 + "答え合わせをしますか？", [{ t:"答え合わせ", f:dGrade }, { t:"続ける", sub:true }]); else dGrade();
      return;
    }
    if (b.id === "goNext") { stepQ(1); return; }
    if (b.id === "bCheck") {
      var dc = bCur(s), keys = [], PB = {};   /* 解き直しの問だけ解いているときは、その問の解答番号だけ数える */
      dc.forEach(function(id){ keys = keys.concat(S.Q[id].k); if (S.rec[id]) Object.assign(PB, S.rec[id].pick); });
      if (!Object.keys(PB).length) { toast("マークしてから押してください"); return; }
      var ms = missText(S.EX[s.eid], keys, PB);
      if (ms) confirmBox(ms + "答え合わせをしますか？", [{ t:"答え合わせ", f:bGrade }, { t:"続ける", sub:true }]); else bGrade();
      return;
    }
    if (b.id === "bNext2") { bStep(1); return; }
    if (b.id === "bRs") {
      var dr2 = daiOf(s.eid, s.d), on = dr2.qs.some(function(id){ return !!rsOf(S.rec[id]); });
      var tg = dr2.qs.filter(function(id){ var r = S.rec[id]; return r && r.sc && (r.sc.got < r.sc.max || hasX(r)); });
      if (!tg.length) tg = dr2.qs.slice();
      dr2.qs.forEach(function(id){ var r = ensureRec(id); if (on) { r.rsm = true; r.rs = null; queueSave(id); } else if (tg.indexOf(id) >= 0) { r.rsm = true; r.rs = { due:today() }; r.wr = true; queueSave(id); } });
      renderDrawer(true); renderBadge(); return;
    }
    if (b.id === "bRedo") {
      if (!b.dataset.arm) { b.dataset.arm = "1"; b.textContent = "もう一度押すと白紙から（書き込みはしまう）"; b.classList.add("danger"); setTimeout(function(){ if (b.isConnected) { delete b.dataset.arm; b.textContent = "解き直す"; b.classList.remove("danger"); } }, 4000); return; }
      redoNow(); return;
    }
    if (b.id === "bDel") {
      var e6 = S.EX[s.eid], all6 = recIds(e6.id);
      askDel([[all6.filter(function(id){ return S.Q[id].d === s.d; }), daiName(e6, s.d)], [all6, exLabel(e6) + "の全部"]]);
      return;
    }
    if (b.id === "goList") { leaveSession(); setView("t"); return; }
    if (b.id === "goRev") { leaveSession(); setView("r"); window.scrollTo(0, 0); return; }
    if (b.id === "toggleRs") { var r3 = ensureRec(s.qid); r3.rsm = true; r3.rs = rsOf(r3) ? null : { due:today() }; noteWr(r3); queueSave(s.qid); renderDrawer(true); renderBadge(); return; }
    if (b.id === "dDel") {
      /* 記録を消す：この問・この大問・この回のどれかを選んで消す（元に戻せない） */
      var q5 = S.Q[s.qid], all5 = recIds(q5.e);
      askDel([[all5.filter(function(id){ return id === q5.id; }), "この問"], [all5.filter(function(id){ return S.Q[id].d === q5.d; }), "第" + q5.d + "問"], [all5, exLabel(S.EX[q5.e]) + "の全部"]]);
      return;
    }
    if (b.id === "redoQ") {
      if (!b.dataset.arm) { b.dataset.arm = "1"; b.textContent = "もう一度押すと白紙から（書き込みはしまう）"; b.classList.add("danger"); setTimeout(function(){ if (b.isConnected) { delete b.dataset.arm; b.textContent = "解き直す"; b.classList.remove("danger"); } }, 4000); return; }
      redoNow(); return;
    }
  });
  $("drBody").addEventListener("input", function(e){ if (e.target.id === "memo" && S.sess && S.sess.type === "d") { var r = ensureRec(S.sess.qid); r.memo = e.target.value; queueSave(S.sess.qid); }
    else if (e.target.dataset && e.target.dataset.memo && S.sess && S.sess.type === "b") { var rm = ensureRec(e.target.dataset.memo); rm.memo = e.target.value; queueSave(e.target.dataset.memo); } });

  /* ---------- 得点表 ---------- */
  function shade(got, max){
    if (!max) return "";
    var r = got / max; if (r < 0.5) return "scpk";   /* 得点の色（共通の部品 src/parts.css の .sc0〜.sc5・.scpk） */
    return r >= 1 ? "sc5" : r >= 0.9 ? "sc4" : r >= 0.8 ? "sc3" : r >= 0.7 ? "sc2" : r >= 0.6 ? "sc1" : "sc0";
  }
  function attemptsOf(eid){ return Object.keys(S.att).map(function(k){ return S.att[k]; }).filter(function(a){ return a.e === eid; }).sort(function(a, b){ return b.ts - a.ts; }); }
  /* 通しの表のマスに出す結果：「点数」の切り替え（S.lb）が初回ならいちばん古い通し、最新ならいちばん新しい通し（as は attemptsOf の新しい順） */
  function pickAtt(as){ return (S.lb !== "n" ? as[as.length - 1] : as[0]) || null; }
  /* 通しの表で、まだ通しで解いていない大問を設問別・大問別で解き終えていれば、その点数（daiScore）。なければ null */
  function drillSc(d){ var sc = daiScore(d); return sc.all && !sc.t ? sc : null; }
  function drillNm(){ return bSubj(S.subj) ? "大問別" : "設問別"; }
  /* そのマス。押すと、時間を測って解くか設問別・大問別の結果を見るかを選ぶ（drillPick。いきなり計測を始めない） */
  function drillTd(e, d, ds){
    return '<td><button type="button" class="cell ' + shade(ds.got, ds.max) + '" data-tds="' + e.id + "-" + d.n + '" aria-label="' + esc(exLabel(e) + " " + daiName(e, d.n) + " " + drillNm() + "で" + ds.got + "点") + '"><span class="n">' + ds.got + "<small>/" + d.pts + '</small></span><span class="s">' + esc(drillNm() + " " + md(ds.last)) + "</span></button></td>";
  }
  function drillPick(key){
    var p = key.lastIndexOf("-"), e = S.EX[key.slice(0, p)], n = +key.slice(p + 1), d = e && daiOf(e.id, n); if (!d) return;
    confirmBox(exLabel(e) + "　" + daiName(e, n), [
      { t:e.per ? "時間を測って解く" : "この回を通しで解く", f:function(){ startTimed(e.id, false, e.per ? [n] : null); } },
      { t:drillNm() + "の結果を見る", sub:true, f:function(){ if (isB(e)) openB(e.id, n); else openQ(d.qs[0]); var g = $("gSee"); if (g) g.click(); } },
      { t:"やめる", sub:true }
    ]);
  }
  function renderGrid(){
    syncBasis();
    if (perSubj(S.subj)) return renderGridK();
    var ex = timedExams(), nd = Math.max.apply(null, ex.map(function(e){ return e.dai.length; }));
    var h = '<th scope="col">回</th>';
    for (var i = 1; i <= nd; i++) h += '<th scope="col">第' + i + "問</th>";
    h += '<th scope="col">合計</th></tr></thead><tbody>';
    var allAtt = 0, sum = 0, sumMax = 0;
    var R = [];
    ex.forEach(function(e){
      var at = attemptsOf(e.id), drFull = S.dr[scopeKey(e.id, e.dai.map(function(d){ return d.n; }))];
      allAtt += at.length;
      var rh = '<th scope="row"><button type="button" class="ybtn" data-full="' + e.id + '"><b>▶ ' + esc(exLabel(e)) + '</b>' + (drFull ? "<span>途中 " + fmtT(drFull.el) + "</span>" : "") + "</button></th>";
      var tot = 0, tmax = 0, all = true, mix = false;
      for (var n = 1; n <= nd; n++) {
        var d = e.dai.filter(function(x){ return x.n === n; })[0];
        if (!d) { rh += "<td></td>"; continue; }
        var a = pickAtt(at);
        if (a && e.sel && e.sel.indexOf(n) >= 0 && !attHas(e, a, n)) {   /* 選ばなかった選択問題（数学など）は0点のマスにせず、合計にも入れない */
          rh += '<td><button type="button" class="cell empty" data-att="' + a.id + '" aria-label="' + esc(exLabel(e) + " 第" + n + "問 選ばなかった選択問題、結果を見る") + '"><span class="n">/' + d.pts + '</span><span class="s faint">未選択</span></button></td>';
        } else if (a) {
          var g = grade(e, a.picks, [n]);
          tot += g.sc[n]; tmax += g.mx[n];
          rh += '<td><button type="button" class="cell ' + shade(g.sc[n], g.mx[n]) + '" data-att="' + a.id + '" aria-label="' + esc(exLabel(e) + " 第" + n + "問 " + g.sc[n] + "点、結果を見る") + '"><span class="n">' + g.sc[n] + "<small>/" + g.mx[n] + '</small></span><span class="s">' + esc(md(a.at)) + "</span></button></td>";
        } else {
          var ds = drillSc(d); all = false;
          if (ds) mix = true;
          rh += ds ? drillTd(e, d, ds) : '<td><span class="cell empty" aria-label="' + esc("第" + n + "問 記録なし（" + d.pts + "点満点）") + '"><span class="n">/' + d.pts + '</span></span></td>';
        }
      }
      if (mix) {   /* 1回分を設問別・大問別で解き終えた：合計は設問別・大問別の表と同じ（選択問題は seln 問だけ数える） */
        var xt = examTotal(e); all = xt.all && !e.dai.some(function(x){ return daiScore(x).t; }); tot = xt.tot; tmax = xt.full;
      }
      if (all && tmax) { sum += tot; sumMax += tmax; }
      var full100 = fullPts(e);
      rh += '<td>' + (all ? '<span class="cell ' + shade(tot, tmax) + '"><span class="n">' + tot + "<small>/" + tmax + '</small></span><span class="s">' + (mix ? drillNm() + "込み" : at.length + "回") + "</span></span>" : '<span class="cell empty"><span class="n">/' + full100 + "</span></span>") + "</td>";
      R.push({ e:e, h:rh });
    });
    var T = eraTable("tGrid", R, nd + 1);
    $("tGrid").innerHTML = T.cols + "<thead><tr>" + T.head + h + T.body + "</tbody>";
    $("tLegend").innerHTML = LEGEND;
    /* 上の「解いた回数・通しの平均・まだ解いていない回」は出さない */
    var hist = Object.keys(S.att).map(function(k){ return S.att[k]; }).filter(function(a){ return S.EX[a.e].s === S.subj; }).sort(function(a, b){ return b.ts - a.ts; }).slice(0, 40);
    $("tHist").innerHTML = hist.length ? hist.map(function(a){
      var e = S.EX[a.e], g = grade(e, a.picks, a.dais);
      return '<li class="rrow"><button type="button" class="rref" data-att="' + a.id + '">' + esc(exLabel(e)) + '</button><span class="rt">' + esc("通し　" + g.tot + "／" + g.max + "点") + '</span><span class="rd">' + esc(md(a.at) + "　" + fmtT(a.el)) + "</span></li>";
    }).join("") : "";
    $("tHistH").hidden = !hist.length;
  }
  /* 1回分の満点：選択でない大問の配点＋選択問題 seln 問分（配点の高い順） */
  function fullPts(e){ var f = 0, sp = []; e.dai.forEach(function(x){ if (x.sel) sp.push(x.pts); else f += x.pts; }); sp.sort(function(a, b){ return b - a; }).slice(0, e.seln || 1).forEach(function(v){ f += v; }); return f; }
  /* 国語の2022〜2026年：大問ごとに時間を測る。マスは大問ごとの結果（点数とかかった時間。初回か最新かは「点数」の切り替え） */
  function attD(eid, n){ return pickAtt(attemptsOf(eid).filter(function(a){ return a.dais.indexOf(n) >= 0; })); }
  function renderGridK(){
    var ex = timedExams(); KCOLS = kcolsOf(ex); var h = '<th scope="col">回</th>' + KCOLS.map(function(c){ return '<th scope="col">' + c + "</th>"; }).join("") + '<th scope="col">合計</th></tr></thead><tbody>';
    var R = [];
    ex.forEach(function(e){
      var tot = 0, tmax = 0, tel = 0, all = true, full = 0, mix = false;
      var rh = '<th scope="row"><span class="ylab"><b>' + esc(exLabel(e)) + "</b></span></th>";
      KCOLS.forEach(function(c){
        var d = e.dai.filter(function(x){ return dcol(x) === c; })[0];
        if (!d) { rh += "<td></td>"; return; }
        full += d.pts;
        var dr = S.dr[scopeKey(e.id, [d.n])], a = attD(e.id, d.n), lab = exLabel(e) + " " + daiName(e, d.n);
        if (dr) { all = all && !!a; if (a) { var g0 = grade(e, a.picks, [d.n]); tot += g0.sc[d.n]; tmax += g0.mx[d.n]; tel += a.el; }
          rh += '<td><button type="button" class="cell empty mid" data-tx="' + e.id + "-" + d.n + '" aria-label="' + esc(lab + "、途中から続ける") + '"><span class="n">/' + d.pts + '</span><span class="s">途中 ' + fmtT(dr.el) + "</span></button></td>"; return; }
        if (a) {
          var g = grade(e, a.picks, [d.n]); tot += g.sc[d.n]; tmax += g.mx[d.n]; tel += a.el;
          rh += '<td><button type="button" class="cell ' + shade(g.sc[d.n], g.mx[d.n]) + '" data-att="' + a.id + '" title="' + esc(md(a.at)) + '" aria-label="' + esc(lab + " " + g.sc[d.n] + "点、" + fmtT(a.el) + "、結果を見る") + '"><span class="n">' + g.sc[d.n] + "<small>/" + g.mx[d.n] + '</small></span><span class="tm">' + fmtT(a.el) + (a.el > (d.min || 20) * 60000 ? "（+" + fmtT(a.el - (d.min || 20) * 60000) + "）" : "") + "</span></button></td>";
        } else {
          var ds = drillSc(d);
          if (ds) { mix = true; tot += ds.got; tmax += d.pts; rh += drillTd(e, d, ds); return; }
          all = false;
          rh += '<td><button type="button" class="cell empty" data-tx="' + e.id + "-" + d.n + '" aria-label="' + esc(lab + "、目安" + (d.min || 20) + "分で解く") + '"><span class="n">/' + d.pts + '</span><span class="s faint">目安' + (d.min || 20) + "分</span></button></td>";
        }
      });
      rh += "<td>" + (all && tmax ? '<span class="cell ' + shade(tot, tmax) + '"><span class="n">' + tot + "<small>/" + tmax + '</small></span>' + (mix ? '<span class="s">' + drillNm() + "込み</span>" : '<span class="tm">' + fmtT(tel) + "</span>") + "</span>" : '<span class="cell empty"><span class="n">/' + full + "</span></span>") + "</td>";
      R.push({ e:e, h:rh });
    });
    var T = eraTable("tGrid", R, KCOLS.length + 1);
    $("tGrid").innerHTML = T.cols + "<thead><tr>" + T.head + h + T.body + "</tbody>";
    $("tLegend").innerHTML = LEGEND + '<span>マスの下はかかった時間（目安を超えた分）</span>';
    var hist = Object.keys(S.att).map(function(k){ return S.att[k]; }).filter(function(a){ return S.EX[a.e].s === S.subj; }).sort(function(a, b){ return b.ts - a.ts; }).slice(0, 40);
    $("tHist").innerHTML = hist.map(function(a){
      var e = S.EX[a.e], g = grade(e, a.picks, a.dais);
      return '<li class="rrow"><button type="button" class="rref" data-att="' + a.id + '">' + esc(exLabel(e)) + '</button><span class="rt">' + esc(a.dais.map(function(n){ return daiName(e, n); }).join("・") + "　" + g.tot + "／" + g.max + "点") + '</span><span class="rd">' + esc(md(a.at) + "　" + fmtT(a.el)) + "</span></li>";
    }).join("");
    $("tHistH").hidden = !hist.length;
  }
  function setHeads(){
    var k = perSubj(S.subj), b = bSubj(S.subj);
    /* 通しの回がない科目は、通しの表を出さない（今はどの科目にもある） */
    var hasT = !S.data || timedExams().length > 0, ys = S.data ? drillExams().map(function(e){ return e.y; }) : [];
    $("tFold").parentNode.hidden = !hasT;
    $("tGridW").hidden = !hasT || $("tFold").getAttribute("aria-expanded") !== "true";
    var tx = S.data ? timedExams() : [], tys = tx.filter(function(e){ return e.ses !== "試作問題"; }).map(function(e){ return e.y; });
    var mins = []; tx.forEach(function(e){ if (mins.indexOf(e.min) < 0) mins.push(e.min); }); mins.sort(function(a, c){ return a - c; });
    /* 数学・情報は年の範囲と時間を回から作る（試作問題があれば足す） */
    var tRange = tys.length ? Math.min.apply(null, tys) + "〜" + Math.max.apply(null, tys) + "年" + (tx.some(function(e){ return e.ses === "試作問題"; }) ? "・試作問題" : "") : "2022〜2026年";
    var dRange = ys.length ? Math.min.apply(null, ys) + "〜" + Math.max.apply(null, ys) + "年" : "";
    /* 通しの見出しの年は、どの科目も通しに入っている回から作る（倫理・政経は 2025〜2026年） */
    /* 年の範囲とかっこの中をそれぞれ1かたまりにして、かっこの前で折り返す（スマホで「（大」「問ごと…」と途中で切れないように。2026-12-17） */
    var tParts = [tRange, k ? "（大問ごとに時間を測る）" : "（" + (mins.length ? mins.join("・") : "60") + "分通し）"].map(function(t){
      var sp = document.createElement("span"); sp.className = "nobr"; sp.textContent = t; return sp;
    });
    $("tFoldT").replaceChildren(tParts[0], tParts[1]);
    /* 通しの回も設問別・大問別で解けるので、見出しの年は設問別・大問別の回から作る */
    $("dH").textContent = S.subj === "joho" ? "大問別（判断の根拠つき）" : (dRange || "2021年以前") + (b ? "（大問別）" : "（設問別）");
    $("tHistH").textContent = k ? "時間を測った結果" : "通しの結果";
    $("lProgH").textContent = b ? "回ごとの進み具合（大問別）" : "回ごとの進み具合（設問別）";
  }

  /* 通し（2022〜2026年）の表は見出しを押して閉じておける。閉じた状態を覚えておく */
  function setFold(open, init){
    $("tGridW").hidden = !open; $("tFold").setAttribute("aria-expanded", String(open));
    if (!init) lsSet("ktx:tfold", open);
  }
  setFold(!!lsGet("ktx:tfold", false), true);
  $("v-t").addEventListener("click", function(e){
    var b = e.target.closest("button"); if (!b) return;
    if (b.id === "tFold") { setFold($("tGridW").hidden); return; }
    if (b.dataset.full) startTimed(b.dataset.full);
    else if (b.dataset.tx) { var p = b.dataset.tx.lastIndexOf("-"); startTimed(b.dataset.tx.slice(0, p), false, [+b.dataset.tx.slice(p + 1)]); }
    else if (b.dataset.tds) drillPick(b.dataset.tds);
    else if (b.dataset.att) openAttempt(b.dataset.att);
  });

  /* ---------- 復習（問ごと） ---------- */
  function drillQ(id){ var q = S.Q[id]; return !!q && isDrill(S.EX[q.e]); }
  function revKeys(later){
    var t = today();
    return Object.keys(S.rec).filter(function(k){ var rs = drillQ(k) && S.EX[S.Q[k].e].s === S.subj && rsOf(S.rec[k]); return !!rs && (later ? rs.due > t : rs.due <= t); })
      .sort(function(a, b){ return later ? (rsOf(S.rec[a]).due < rsOf(S.rec[b]).due ? -1 : 1) : S.QORD.indexOf(a) - S.QORD.indexOf(b); });
  }
  /* 今日解き直す数を科目ごとに数える。数え方は復習の画面の「今日」と同じ（大問別の科目は大問の数、ほかは問の数）。
     「復習」には今の科目の数、科目・教科のボタンにはそれぞれの数を出す */
  function dueBySubj(){
    var n = {}, seen = {}, t = today();
    Object.keys(S.rec).forEach(function(k){
      var rs = drillQ(k) && rsOf(S.rec[k]); if (!rs || rs.due > t) return;
      var q = S.Q[k], s = S.EX[q.e].s;
      if (bSubj(s)) { var g = q.e + "-" + q.d; if (seen[g]) return; seen[g] = 1; }
      n[s] = (n[s] || 0) + 1;
    });
    return n;
  }
  function setBadge(btn, n, cls){
    var b = btn.querySelector("." + cls);
    if (!n) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement("span"); b.className = "badge " + cls; btn.appendChild(b); }
    b.textContent = n;
  }
  function renderBadge(){
    var n = dueBySubj(), cn = {}, b = $("rvBadge"), m = n[S.subj] || 0;
    b.hidden = !m; b.textContent = m;
    document.querySelectorAll("#subj button").forEach(function(x){ var v = n[x.dataset.s] || 0; cn[x.dataset.c] = (cn[x.dataset.c] || 0) + v; setBadge(x, v, "sbadge"); });
    document.querySelectorAll("#cat button").forEach(function(x){ setBadge(x, cn[x.dataset.c] || 0, "sbadge"); });
  }
  function rrowQ(id, right){
    var q = S.Q[id], e = S.EX[q.e], r = S.rec[id], h = latestOf(id);   /* 右は最新の結果（通しの方が新しければ通し） */
    return '<li class="rrow"><button type="button" class="rref" data-q="' + id + '">' + esc(exLabel(e) + (e.course.length > 2 ? " " + e.course : "") + " 第" + q.d + "問 " + qLab(q)) + '</button><span class="rt">' + esc(q.t.map(fname).join("・")) + (r && r.memo.trim() ? '<br><span class="mline">メモ：' + esc(r.memo.trim().slice(0, 80)) + "</span>" : "") + '</span><span class="rd">' + esc(right || (h ? (h.t ? "通し " : "") + histText(h, "全体") : "")) + "</span></li>";
  }
  /* 国語は大問ごとにまとめて出す（押すと大問を開く） */
  function rrowB(key, ids, right, extra){
    var p = key.lastIndexOf("-"), e = S.EX[key.slice(0, p)], n = +key.slice(p + 1);
    var memo = ids.map(function(id){ var r = S.rec[id]; return r && r.memo.trim() ? qLab(S.Q[id]) + "：" + r.memo.trim().slice(0, 40) : ""; }).filter(Boolean).join("　");
    return '<li class="rrow"><button type="button" class="rref" data-bd="' + key + '">' + esc(exLabel(e) + " " + daiName(e, n)) + '</button><span class="rt">' + esc(ids.map(function(id){ return qLab(S.Q[id]); }).join("・")) + (extra ? '<span class="rvfrom">' + esc(extra) + "</span>" : "") + (memo ? '<br><span class="mline">メモ：' + esc(memo) + "</span>" : "") + '</span><span class="rd">' + esc(right || "") + "</span></li>";
  }
  /* 解き直して正解した問（今の科目）。新しく正解した順（同じ日は問の順） */
  function okLast(id){ var h = S.rec[id].hist; return h[h.length - 1].d || ""; }
  function okKeys(){
    return Object.keys(S.rec).filter(function(k){ return drillQ(k) && S.EX[S.Q[k].e].s === S.subj && okRedo(k); })
      .sort(function(a, b){ var da = okLast(a), db = okLast(b); return da !== db ? (da > db ? -1 : 1) : S.QORD.indexOf(a) - S.QORD.indexOf(b); });
  }
  function okText(d){ return d ? md(d) + " 正解" : "正解"; }
  function groupB(ids){ var G = {}, order = []; ids.forEach(function(id){ var q = S.Q[id], k = q.e + "-" + q.d; if (!G[k]) { G[k] = []; order.push(k); } G[k].push(id); }); return order.map(function(k){ return [k, G[k].sort(ordQ)]; }); }
  function renderReviewK(){
    var due = groupB(revKeys(false)), later = groupB(revKeys(true));
    $("rStats").innerHTML = '<div class="stat"><div class="k">今日</div><div class="v">' + due.length + '<small>大問</small></div></div><div class="stat"><div class="k">予定</div><div class="v">' + later.length + "<small>大問</small></div></div>";
    $("rDue").innerHTML = due.length ? due.map(function(g){ return rrowB(g[0], g[1]); }).join("") : '<li class="note">まだありません。</li>';
    $("rLater").innerHTML = later.length ? later.map(function(g){ var dd = g[1].map(function(id){ return rsOf(S.rec[id]).due; }).sort()[0]; return rrowB(g[0], g[1], md(dd) + "〜"); }).join("") : '<li class="note">まだありません。</li>';
    $("rvH").hidden = false; $("rvNote").hidden = false; $("rRv").hidden = false;
    S.RQ = null; var M = RQ(), gs = groupB(Object.keys(M).sort(rvCmp(M)));   /* 大問の並びは、いちばん×につながる問の順 */
    $("rRv").innerHTML = !S.REV ? '<li class="note">読み込んでいます…</li>' : gs.length ? gs.map(function(g){ var fr = []; g[1].forEach(function(id){ M[id].from.forEach(function(f){ if (fr.indexOf(f) < 0) fr.push(f); }); }); return rrowB(g[0], g[1], "", fromText(fr.sort(ordFrom)) + " の類題"); }).join("") : '<li class="note">まだありません。</li>';
    var ok = groupB(okKeys());   /* 大問の並びは、その大問でいちばん新しく正解した順 */
    $("rOk").innerHTML = ok.length ? ok.map(function(g){ return rrowB(g[0], g[1], okText(g[1].map(okLast).sort().pop())); }).join("") : '<li class="note">まだありません。</li>';
  }
  function renderReview(){
    if (bSubj(S.subj)) return renderReviewK();
    var due = revKeys(false), later = revKeys(true);
    $("rStats").innerHTML = '<div class="stat"><div class="k">今日</div><div class="v">' + due.length + '<small>問</small></div></div><div class="stat"><div class="k">予定</div><div class="v">' + later.length + "<small>問</small></div></div>";
    $("rDue").innerHTML = due.length ? due.map(function(k){ return rrowQ(k); }).join("") : '<li class="note">まだありません。</li>';
    $("rLater").innerHTML = later.length ? later.map(function(k){ return rrowQ(k, md(rsOf(S.rec[k]).due) + "〜"); }).join("") : '<li class="note">まだありません。</li>';
    $("rvH").hidden = false; $("rvNote").hidden = false; $("rRv").hidden = false;
    {
      S.RQ = null; var M = RQ(), ks = Object.keys(M).sort(rvCmp(M));
      $("rRv").innerHTML = !S.REV ? '<li class="note">読み込んでいます…</li>' : ks.length ? ks.map(function(k){ return rrowQ(k, "").replace('</span><span class="rd">', '<span class="rvfrom">' + esc(fromText(M[k].from)) + " の類題</span></span><span class=\"rd\">"); }).join("") : '<li class="note">まだありません。</li>';
    }
    var ok = okKeys();
    $("rOk").innerHTML = ok.length ? ok.map(function(k){ return rrowQ(k, okText(okLast(k))); }).join("") : '<li class="note">まだありません。</li>';
  }

  /* ---------- 記録 ---------- */
  /* 通し a でその大問を解いたか。選択問題は、採点で数えた大問だけ（選ばなかった大問を0点として数えない。数学の通しなど） */
  var SELC = {};
  function attHas(e, a, n){
    if (a.dais.indexOf(n) < 0) return false;
    if (!e.sel || e.sel.indexOf(n) < 0) return true;
    var k = a.id + ":" + a.ts; if (!SELC[k]) SELC[k] = grade(e, a.picks, a.dais).ch;
    return SELC[k].indexOf(n) >= 0;
  }
  /* 問ごとの最新の結果：通しの回は最後の通し、それ以外は設問別の最新 */
  function latestOf(id){
    var q = S.Q[id], e = S.EX[q.e];
    var r = S.rec[id], hd = r && r.hist.length ? r.hist[r.hist.length - 1] : null;
    if (hd && hd.src === "t") hd = Object.assign({ t:1 }, hd);   /* 通しから写した結果（copyAtt）も「通し」として数える */
    if (e.mode === "t") {   /* 通しの回は最後の通し。設問別・大問別でも解ける回（qd・bd）は、そちらの記録の方が新しければそちら */
      var a = attemptsOf(e.id).filter(function(x){ return attHas(e, x, q.d); })[0];
      var r0 = a ? qScore(q, a.picks) : null, ht = r0 && r0.max ? { got:r0.got, max:r0.max, d:a.at, t:1 } : null;
      if (hd && isDrill(e) && (!ht || (hd.d || "") >= (ht.d || ""))) return hd;
      return ht;
    }
    return hd;
  }
  /* 問ごとの初回の結果（2026-12-14 利用者の声「復習して正解になった問は、もともと合っていた問と同じ扱い？初回正解率は見られる？」）：
     設問別・大問別ははじめて答え合わせした結果（src/redo.js の firstResult）。通しの回は最初の通しと、設問別・大問別の初回の古い方
     （同じ日なら通し。latestOf が同じ日なら設問別・大問別を新しいとみなすのと合わせる） */
  function firstOf(id){
    var q = S.Q[id], e = S.EX[q.e], r = S.rec[id], hf = r ? firstResult(r) : null;
    if (e.mode === "t") {
      var as = attemptsOf(e.id).filter(function(x){ return attHas(e, x, q.d); }), a = as[as.length - 1];
      var r0 = a ? qScore(q, a.picks) : null, ht = r0 && r0.max ? { got:r0.got, max:r0.max, d:a.at, t:1 } : null;
      if (hf && isDrill(e) && (!ht || (hf.d || "") < (ht.d || ""))) return hf;
      return ht;
    }
    return hf;
  }
  function fullOk(h){ return !!h && h.got >= h.max; }
  /* 記録の画面の分野ごとの正答率・回ごとの進み具合を、初回の結果と最新の結果のどちらで数えるか（"f" 初回・"n" 最新。この端末に ktx:lb）。
     はじめは初回の結果（2026-12-14 尾田さんがカードで選んだ：同じ問の解き直しは答えを覚えている分だけ正解しやすいので、本番の力に近い初回を基本にする）。
     演習の一覧の表（大問の点数・合計・マスの色）も同じ設定に従い、一覧の上の「点数」でも切り替えられる（2026-12-16 尾田さんがカードで選んだ） */
  S.lb = lsGet("ktx:lb", "f") === "n" ? "n" : "f";
  function syncBasis(){
    document.querySelectorAll("#lBasis [data-lb], #tBasis [data-lb]").forEach(function(b){ b.setAttribute("aria-pressed", String(b.dataset.lb === (S.lb === "n" ? "n" : "f"))); });
  }
  function setBasis(v){
    v = v === "n" ? "n" : "f"; if (v === S.lb) return;
    S.lb = v; lsSet("ktx:lb", v); syncBasis();
    if (S.view === "l") renderLog();
    else if (S.view === "t") { renderGrid(); renderDGrid(); }
  }
  function renderLog(){
    if (!$("aiBox").hidden) aiOpen();   /* 開いている学習記録も、記録が変わったら作り直す */
    var ids = S.QORD.filter(function(id){ return S.EX[S.Q[id].e].s === S.subj; });
    var dq = ids.filter(drillQ), dn = dq.filter(function(id){ return latestOf(id); }), ok = dn.filter(function(id){ return fullOk(latestOf(id)); }).length;
    var fo = dn.filter(function(id){ return fullOk(firstOf(id)); }).length;
    var up = dn.filter(function(id){ return fullOk(latestOf(id)) && !fullOk(firstOf(id)); }).length;   /* 初回は正解でなく、最新が正解 */
    var pc = function(v){ return dn.length ? Math.round(v / dn.length * 100) + "<small>%</small>" : "—"; };
    $("lStats").innerHTML = '<div class="stat"><div class="k">解いた問<span>（' + (bSubj(S.subj) ? "大問別" : "設問別") + '）</span></div><div class="v">' + dn.length + "<small>/ " + dq.length + "</small></div></div>" +
      '<div class="stat"><div class="k">初回で正解</div><div class="v">' + pc(fo) + "</div></div>" +
      '<div class="stat"><div class="k">最新が正解</div><div class="v">' + pc(ok) + "</div></div>";
    $("lNote").textContent = dn.length ? "初回は正解でなく、解き直して正解した問：" + up + "問" : "";   /* 「初回で正解」「最新が正解」の説明は出さない（2026-12-21 説明文の点検） */
    $("lNote").hidden = !dn.length;
    var first = S.lb === "f", resOf = first ? firstOf : latestOf;
    syncBasis();
    $("lFieldsH").textContent = "分野ごとの正答率（" + (first ? "初回" : "最新") + "の結果）";
    $("lProgH").textContent = "回ごとの進み具合（" + (bSubj(S.subj) ? "大問別" : "設問別") + "・" + (first ? "初回" : "最新") + "の結果）";
    var by = {}, total = {};
    ids.forEach(function(id){
      S.Q[id].t.forEach(function(t){ total[t] = (total[t] || 0) + 1; });
      var h = resOf(id); if (!h) return;
      S.Q[id].t.forEach(function(t){ var a = by[t] = by[t] || { o:0, p:0, x:0 }; if (h.got >= h.max) a.o++; else if (h.got > 0) a.p++; else a.x++; });
    });
    $("lFields").innerHTML = S.data.subjects[S.subj].fields.map(function(g){
      return '<div class="bh">' + esc(g.big) + "</div>" + g.items.map(function(x){
        var a = by[x.id] || { o:0, p:0, x:0 }, n = a.o + a.p + a.x, tot = total[x.id] || 0;
        var po = n ? a.o / n * 100 : 0, pp = n ? a.p / n * 100 : 0, px = n ? a.x / n * 100 : 0;
        return '<div class="brow"><button type="button" class="lnk bn" data-fopen="' + x.id + '">' + esc(x.name) + '</button><span class="btrack" role="img" aria-label="' + esc(x.name + (first ? " 初回の結果" : " 最新の結果") + " 正解" + a.o + "・部分点" + a.p + "・不正解" + a.x) + '"><span class="bo" style="width:' + po.toFixed(1) + '%"></span><span class="bp" style="width:' + pp.toFixed(1) + '%"></span><span class="bx" style="width:' + px.toFixed(1) + '%"></span></span><span class="bv">' + (n ? Math.round(po) + "%（" + a.o + "/" + n + "）" : "—") + " 全" + tot + "</span></div>";
      }).join("");
    }).join("");
    var LG = eraGroups(drillExams()), lshow = eraShow(LG);   /* 課程ごとに区切る（表と同じ） */
    $("lProg").innerHTML = LG.map(function(g){ return (lshow ? '<div class="bh">' + ERA_LAB[g.era] + (g.sub ? "　" + esc(g.sub) : "") + "</div>" : "") + g.items.map(function(e){
      var qs = ids.filter(function(id){ return S.Q[id].e === e.id; }), o = 0, p = 0, x = 0;
      qs.forEach(function(id){ var h = resOf(id); if (!h) return; if (h.got >= h.max) o++; else if (h.got > 0) p++; else x++; });
      var n = qs.length || 1, w = function(v){ return (v / n * 100).toFixed(1); };
      return '<div class="brow"><span class="bn">' + esc(exLabel(e)) + '</span><span class="btrack"><span class="bo" style="width:' + w(o) + '%"></span><span class="bp" style="width:' + w(p) + '%"></span><span class="bx" style="width:' + w(x) + '%"></span></span><span class="bv">' + (o + p + x) + " / " + qs.length + "問</span></div>";
    }).join(""); }).join("");
  }
  /* ---------- AIに渡す学習記録（全科目。文章にするのは src/report.js） ---------- */
  var SUBJ_NAME = { eigo:"英語リーディング", listen:"英語リスニング", rinri:"倫理（公共，倫理を含む）", seikei:"政治・経済（公共，政治・経済を含む）" };
  function reportModel(){
    var byE = {}; S.QORD.forEach(function(id){ var e = S.Q[id].e; (byE[e] = byE[e] || []).push(id); });
    var t = today(), subs = [], empty = [];
    document.querySelectorAll("#subj button").forEach(function(btn){
      var s = btn.dataset.s, b = bSubj(s), ex = S.data.exams.filter(function(e){ return e.s === s; });
      if (!ex.length) return;
      var lab = function(e){ return exLabel(e) + (multiCourse(s) ? " " + courseOf(e) : ""); };
      var tex = ex.filter(function(e){ return e.mode === "t"; });
      var atts = Object.keys(S.att).map(function(k){ return S.att[k]; }).filter(function(a){ return S.EX[a.e].s === s; }).sort(function(x, y){ return y.ts - x.ts; }).map(function(a){
        var e = S.EX[a.e], g = grade(e, a.picks, a.dais), whole = e.dai.every(function(d){ return a.dais.indexOf(d.n) >= 0; });
        return { label:lab(e), date:a.at, got:g.tot, max:g.max, el:a.el, part:whole ? "" : a.dais.map(function(n){ return daiName(e, n); }).join("・") };
      });
      var dex = ex.filter(isDrill).map(function(e){
        var ids = byE[e.id] || [], done = 0, ok = 0, fst = 0;
        ids.forEach(function(id){ var hs = drillHist(S.rec[id]), h = hs.length ? hs[hs.length - 1] : null; if (!h) return; done++; if (h.got >= h.max) ok++; if (fullOk(firstResult(S.rec[id]))) fst++; });   /* 通しから写した結果は通しの方で数える */
        return { label:lab(e), y:e.y, total:ids.length, done:done, ok:ok, first:fst };
      });
      var ids = []; ex.forEach(function(e){ ids = ids.concat(byE[e.id] || []); });
      var by = {}, total = {}, pt = 0, xf = {}, due = 0, later = 0, seen = {};
      ids.forEach(function(id){
        var q = S.Q[id]; q.t.forEach(function(f){ total[f] = (total[f] || 0) + 1; });
        var h = latestOf(id), f0 = h && fullOk(firstOf(id));
        if (h) q.t.forEach(function(f){ var a = by[f] = by[f] || { o:0, p:0, x:0, fo:0 }; if (h.got >= h.max) a.o++; else if (h.got > 0) a.p++; else a.x++; if (f0) a.fo++; });
        var r = S.rec[id]; if (!r || !isDrill(S.EX[q.e])) return;
        if (hasX(r)) { q.t.forEach(function(f){ var n = fname(f); xf[n] = (xf[n] || 0) + 1; }); if (r.sc && r.sc.got >= r.sc.max) pt++; }
        var rs = rsOf(r); if (!rs) return;
        if (b) { var g = q.e + "-" + q.d + (rs.due <= t ? "" : "~"); if (seen[g]) return; seen[g] = 1; }
        if (rs.due <= t) due++; else later++;
      });
      var fields = [];
      ((S.data.subjects[s] || {}).fields || []).forEach(function(g){ g.items.forEach(function(x){ var a = by[x.id] || { o:0, p:0, x:0, fo:0 }; fields.push({ big:g.big, name:x.name, o:a.o, p:a.p, x:a.x, fo:a.fo, total:total[x.id] || 0 }); }); });
      var sj = { name:SUBJ_NAME[s] || btn.textContent.replace(/\d+$/, "").trim(), unit:b ? "大問" : "問", timed:{ total:tex.length, attempts:atts }, drill:{ kind:b ? "大問別" : "設問別", exams:dex }, fields:fields, ox:{ pt:pt, byField:xf }, redo:{ due:due, later:later } };
      subs.push(sj);
    });
    subs.forEach(function(sj){ if (!(sj.timed.attempts.length || sj.drill.exams.some(function(e){ return e.done; }) || sj.redo.due + sj.redo.later)) empty.push(sj.name); });
    return { date:t, subjects:subs, empty:empty };
  }
  /* ---------- 勉強ホームの「今日やること」に渡すまとめ（src/home-sum.js。本人の希望・2026-12-11） ----------
     記録が変わるたびに、少し待ってから env.saveHome に渡す（中身が同じなら書かない）。保存先は src/main.js が決める。
     記録が保存先から届くまで（S.recReady）は書かない（空のまとめで上書きしないため）。 */
  /* 大問ごとの目安の分と、解いたか（w いつか・t 今日）。勉強ホームが「入れた時間に見合う大問数」を出すのに使う（2026-12-11 ユーザーの希望）。
     目安は解く画面と同じ：設問別は問の目安の合計、大問別・通しは大問の目安（tgtD） */
  function daiSum(e, st, timed){
    return e.dai.map(function(d){
      var ms = !timed && isD(e) ? d.qs.reduce(function(a, id){ return a + tgtQ(S.Q[id]); }, 0) : tgtD(e, d);
      var x = st(d);
      return { n:d.n, m:Math.max(1, Math.round(ms / 60000)), w:x.w, t:x.t };
    });
  }
  /* 今日の解き直し（2026-12-11 ユーザーの希望「解き直しも」）：今日が予定日までの問と、今日解き直した問。
     n は問の順（S.QORD）の番号なので、復習の画面の「今日の解き直し」と同じ並び。国語など大問別の科目は大問ごとにまとめる。
     今日解き直した問＝今日の記録があり、それより前の日の記録もあって、解き直しに入っていた（入っている）問。
     解き終えた問も今日のうちは数に残すので、解き進めても選ぶ問は変わらない */
  function redoSum(s, b, t){
    var units = {}, order = [];
    S.QORD.forEach(function(id, i){
      if (!drillQ(id) || S.EX[S.Q[id].e].s !== s) return;
      var r = S.rec[id]; if (!r) return;
      var rs = rsOf(r), due = !!rs && rs.due <= t;
      var dh = drillHist(r), td = dh.some(function(h){ return h.d === t; }) && r.hist.some(function(h){ return (h.d || "") < t; }) && (!!rs || wasRedo(r));   /* 今日の通しは解き直しに数えない */
      if (!due && !td) return;
      var q = S.Q[id], key = b ? q.e + "-" + q.d : id;
      var u = units[key]; if (!u) { u = units[key] = { n:i + 1, ms:0, t:true }; order.push(key); }
      u.ms += tgtQ(q); if (!td) u.t = false;
    });
    return order.map(function(k){ var u = units[k]; return { n:u.n, m:Math.max(1, Math.round(u.ms / 60000)), w:false, t:u.t }; });
  }
  function homeSumModel(){
    var byE = {}; S.QORD.forEach(function(id){ var e = S.Q[id].e; (byE[e] = byE[e] || []).push(id); });
    var t = today(), subs = [];
    document.querySelectorAll("#subj button").forEach(function(btn){
      var s = btn.dataset.s, b = bSubj(s), ex = S.data.exams.filter(function(e){ return e.s === s; });
      if (!ex.length) return;
      var lab = function(e){ return exLabel(e) + (multiCourse(s) ? " " + courseOf(e) : ""); };
      var drill = ex.filter(isDrill).map(function(e){
        var ids = byE[e.id] || [], done = 0, td = 0, last = "";
        ids.forEach(function(id){ var hs = drillHist(S.rec[id]); if (!hs.length) return; done++;   /* 通しから写した結果は timed の方で数える */
          if (hs.some(function(h){ return h.d === t; })) td++;
          hs.forEach(function(h){ if (h.d > last) last = h.d; }); });
        return { id:e.id, label:lab(e), y:e.y, total:ids.length, done:done, today:td, last:last, dais:daiSum(e, function(d){
          var hs = d.qs.map(function(id){ var h = drillHist(S.rec[id]); return h.length ? h : null; });
          return { w:hs.every(function(h){ return !!h; }), t:hs.every(function(h){ return h && h.some(function(x){ return x.d === t; }); }) };
        }) };
      });
      var timed = ex.filter(function(e){ return e.mode === "t"; }).map(function(e){
        var all = {}, td = {}, last = "";
        attemptsOf(e.id).forEach(function(a){ a.dais.forEach(function(n){ all[n] = 1; if (a.at === t) td[n] = 1; }); if (a.at > last) last = a.at; });
        return { id:e.id, label:lab(e), y:e.y, total:e.dai.length, done:e.dai.length > 0 && e.dai.every(function(d){ return all[d.n]; }), today:e.dai.filter(function(d){ return td[d.n]; }).length, last:last,
          dais:daiSum(e, function(d){ return { w:!!all[d.n], t:!!td[d.n] }; }, true) };
      });
      subs.push({ code:s, name:SUBJ_NAME[s] || btn.textContent.replace(/\d+$/, "").trim(), kind:b ? "大問別" : "設問別", drill:drill, timed:timed, redo:redoSum(s, b, t) });
    });
    return { day:t, subjects:subs };
  }
  var homeSumT = null, homeSumLast = "";
  function homeSumNow(){
    clearTimeout(homeSumT); homeSumT = null;
    if (!env.saveHome || S.mode !== "db" || !S.recReady || !S.data || !(S.srv && S.srv.q && S.srv.t)) return;   /* 保存先で確かめた記録が届いてから（connect の SRV） */
    var sum, md;
    try { sum = buildHomeSum(homeSumModel()); md = buildReport(reportModel()); } catch (_) { return; }
    var sig = JSON.stringify(sum) + md;
    if (sig === homeSumLast) return;
    homeSumLast = sig;
    Promise.resolve(env.saveHome(sum, md)).catch(function(){ homeSumLast = ""; });
  }
  function homeSumLater(){ if (!env.saveHome) return; clearTimeout(homeSumT); homeSumT = setTimeout(homeSumNow, 3000); }
  /* ---------- 勉強ホームの「今日やること」の共通テストの項目（src/today.js。本人の希望・2026-12-12） ----------
     演習・復習の画面のいちばん上に、今日のリスト（users/{uid}/today/{学習日}。勉強ホームと同じ所）のうち共通テストの回・解き直しと
     「共テ」で始まる自分で書いた項目を、ホームと同じノルマと済みの印で出す。
     「＋ 追加」で、勉強ホームの「＋ 追加」の共通テストと同じ選び方で項目を足せる。共通テストの項目は、ここでも時間を入れて（ノルマが出る）外せる
     （本人の希望・2026-12-12「共通テストのほうでも今日やることリストを追加できるようにできんかな」）。書くのは同じリストなので、勉強ホームにもそのまま出る。
     自分で書いた項目の丸は勉強ホームで。
     毎朝の Claude の案のうち共通テストの行は、ここでも○×と時間を選んで「決める」で今日のリストに入れられる（本人の希望・2026-12-13
     「共テ側でも決められるように」「こっちにちゃんと共通テストの内容は全部出て時間決定したりするのもこっちでできるようにして」。src/today.js の todayDecide）。
     ここで答えた行は勉強ホームの案から消え、勉強ホームで決めたあとはここにも出ない。
     進みはこのページの記録から作るまとめ（buildHomeSum）で数えるので、解いたらすぐ反映される。
     見出しを押すと閉じたり開いたりできる（この端末だけに ktx:tdyopen で覚える）。 */
  var TDY = { day:"", raw:null, off:null, add:false, sel:"", mode:"d", edit:"", rv:{}, busy:false, catLast:{}, offer:null, kyo:null, offWatch:false, pick:{}, kmin:{} };
  function tdySync(){
    if (!env.today) return;
    if (!TDY.offWatch && env.today.watchOffer) { TDY.offWatch = true; try { env.today.watchOffer(function(raw){ TDY.offer = readOffer(raw); renderToday(); }); } catch (_) {}
      if (env.today.watchKyOffer) { try { env.today.watchKyOffer(function(raw){ TDY.kyo = readKyOffer(raw); renderToday(); }); } catch (_) {} } }
    var d = studyDay(Date.now()); if (d === TDY.day) return;
    if (TDY.off) { try { TDY.off(); } catch (_) {} TDY.off = null; }
    TDY.day = d; TDY.raw = null; TDY.edit = ""; TDY.rv = {};
    try { TDY.off = env.today.watch(d, function(raw){ if (TDY.day !== d) return; TDY.raw = raw; renderToday(); }); } catch (_) { TDY.off = null; }
    renderToday();
  }
  /* 「＋ 追加」の窓（勉強ホームの「今日やることに追加」の共通テストと同じ部品・並び：題名 → 科目 → おすすめ → 年度から選ぶ → 横いっぱいの「閉じる」。
     窓の外・Esc でも閉じる）。科目は、はじめは今開いている科目 */
  function tdyAddHtml(sum){
    var ps = pickSum(sum), have = Array.isArray(TDY.raw && TDY.raw.items) ? TDY.raw.items.map(function(e){ return e && e.id; }) : [];
    var B = kyotsuBrowse(ps, have);
    var h = '<div class="win-bg" id="tdyAddBg"><div class="win today-sheet" id="tdyAdd" role="dialog" aria-modal="true" aria-label="今日やることに追加"><div class="today-sheet-head"><h2>今日やることに追加</h2></div><div class="today-part">',
      X = '</div><button type="button" class="btn block" id="tdyAddX">閉じる</button></div></div>';
    if (!B.length) return h + '<span class="today-hint">一度解くと選べます。</span>' + X;
    var cur = B.filter(function(b){ return b.s === TDY.sel; })[0] || B.filter(function(b){ return b.s === S.subj; })[0] || B.filter(function(b){ return b.pick.length; })[0] || B[0];
    var mc = cur.modes.filter(function(m){ return m.g === TDY.mode; })[0] || cur.modes[0];
    S.tdyPick = { pick:cur.pick, list:mc ? mc.list : [] };
    /* 教科 → 科目（このページの上の段と同じまとめ方。科目が2つ以上ある教科だけ下の段を出す） */
    var CG = kyCatGroups(B), cg = CG.filter(function(g){ return g.subs.some(function(x){ return x.s === cur.s; }); })[0];
    if (cg) TDY.catLast[cg.c] = cur.s;
    h += '<span class="today-part-title">科目</span><div class="chips">' + CG.map(function(g){ var on = g === cg; var go = g.subs.some(function(x){ return x.s === TDY.catLast[g.c]; }) ? TDY.catLast[g.c] : g.subs[0].s;   /* 教科を押すと、その教科で最後に選んだ科目（なければ最初の科目） */
      return '<button type="button" class="chip big" aria-pressed="' + on + '" data-tdyc="' + esc(go) + '">' + esc(g.n) + "</button>"; }).join("") + "</div>";
    if (cg && cg.subs.length > 1) h += '<div class="chips">' + cg.subs.map(function(x){ return '<button type="button" class="chip big" aria-pressed="' + (x.s === cur.s) + '" data-tdys="' + esc(x.s) + '">' + esc(x.n) + "</button>"; }).join("") + "</div>";
    if (cur.pick.length) h += '<span class="today-part-title">おすすめ</span><div class="chips">' + cur.pick.map(function(c, i){ return '<button type="button" class="chip big add" data-tdyp="' + i + '"><span class="plus" aria-hidden="true">＋</span>' + esc(pickText(c)) + "</button>"; }).join("") + "</div>";
    if (mc) {
      h += '<div class="today-yearhead"><span class="today-part-title">年度から選ぶ</span>' + (cur.modes.length > 1 ? '<span class="seg">' + cur.modes.map(function(m){ return '<button type="button" aria-pressed="' + (m.g === mc.g) + '" data-tdyg="' + m.g + '">' + esc(m.tag) + "</button>"; }).join("") + "</span>" : "") + "</div>";
      h += kyYearGroups(mc.list).map(function(grp){
        return '<div class="today-kygroup"><span class="today-kytag">' + esc(grp.tag) + '</span><div class="today-years is-ky">' + grp.cells.map(function(c){ var it = c.it, sub = c.sub;
          return '<button type="button" class="today-year' + (it.w === 2 ? " done" : "") + '" data-tdyy="' + c.i + '"' + (it.have ? " disabled" : "") + ' aria-label="' + esc([it.e != null ? it.e : it.l, yearState(it)].filter(Boolean).join(" ・ ")) + '"><span>' + esc(c.year) + "</span>" + (sub ? "<small>" + esc(sub) + "</small>" : "") + "</button>"; }).join("") + "</div></div>"; }).join("");
    }
    return h + X;
  }
  /* 行の時間：共通テストの済んでいない項目は、時間の札（押すと入れ直せる）か、時間の欄と「決める」（勉強ホームの KyTime と同じ 1〜480分）。
     ほかの行は決めた目安の分だけ */
  function tdyTimeHtml(r, i){
    if (r.k !== "kyotsu" || r.done) return r.mins ? '<span class="today-mins">' + esc(fmtMins(r.mins)) + "</span>" : "";
    if (r.mins && TDY.edit !== r.id) return '<button type="button" class="today-mins today-mins-btn" data-tdyt="' + i + '" aria-label="' + esc(r.label + "の時間を変える（今は" + fmtMins(r.mins) + "）") + '">' + esc(fmtMins(r.mins)) + "</button>";
    var v = TDY.rv[r.id] !== undefined ? TDY.rv[r.id] : r.mins ? String(r.mins) : "";
    return '<form class="today-kytime" data-tdyf="' + i + '" novalidate><input type="text" data-tdyri="' + i + '" inputmode="numeric" pattern="[0-9]*" maxlength="3" placeholder="分" aria-label="' + esc(r.label) + 'に使う時間（分）" value="' + esc(v) + '"><button type="submit" class="btn small"' + (minsOk(v) ? "" : " disabled") + ">決める</button></form>";
  }
  var TDY_CHECK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
  /* 毎朝の Claude の案のうち、まだ答えていない共通テストの行（○×・時間・ノルマ・決める）。勉強ホームの「Claudeの案」と同じ並び */
  function tdyOffQuota(o, r){
    var m = minsOk(TDY.kmin[r.t] || "");
    if (!m) return "時間を入れるとノルマが出ます";
    var q = kyOfferQuota(o.sum, r.it, m, TDY.day);
    return q ? "今日のノルマ " + q : r.it ? "一度解くとノルマが出ます" : fmtMins(m) + "（時間で区切ります）";
  }
  function tdyOffTotal(o){ return o.rows.reduce(function(a, r){ return a + (TDY.pick[r.t] === true ? (minsOk(TDY.kmin[r.t] || "") || 0) : 0); }, 0); }
  function tdyOffHtml(o){
    var all = o.rows.every(function(r){ return TDY.pick[r.t] !== undefined; });
    var h = '<div class="today-offer" role="group" aria-label="AI案"><b class="today-offer-title">AI案</b><ol class="today-plan">';
    h += o.rows.map(function(r, i){
      var v = TDY.pick[r.t];
      var k = v === false ? "" : '<span class="today-plan-ky"><input type="text" data-tdyom="' + i + '" inputmode="numeric" pattern="[0-9]*" maxlength="3" placeholder="分" aria-label="' + esc(r.t) + 'に使う時間（分）" value="' + esc(TDY.kmin[r.t] || "") + '"><span class="today-plan-quota" id="tdyoq' + i + '">' + esc(tdyOffQuota(o, r)) + "</span></span>";
      return '<li class="today-plan-row' + (v === false ? " is-off" : "") + '"><span class="order">' + (i + 1) + '</span><span class="today-plan-text">' + esc(r.t) + k + '</span><span class="ox skip" role="group" aria-label="' + esc(r.t) + '">' +
        '<button type="button" class="o" data-tdyo="' + i + '" data-v="1" aria-pressed="' + (v === true) + '" aria-label="やる">○</button>' +
        '<button type="button" class="x" data-tdyo="' + i + '" data-v="0" aria-pressed="' + (v === false) + '" aria-label="やらない">×</button></span></li>';
    }).join("") + "</ol>";
    h += '<div class="today-offer-acts"><span class="today-plan-sum" id="tdyoT">合計 <b>' + esc(fmtMins(tdyOffTotal(o))) + '</b></span><button type="button" class="btn small primary" id="tdyOffGo"' + (all ? "" : " disabled") + ">決める</button></div>";
    return h + (o.other ? '<div class="today-offer-foot">共通テスト以外の案は勉強ホームで決めます。</div>' : "") + "</div>";   /* ほかの説明は出さない（「決める」は全部選ぶまで押せない。2026-12-21 説明文の点検） */
  }
  function renderToday(){
    var box = $("tdy"); if (!box) return;
    if (!env.today || !S.data || S.mode !== "db" || (S.view !== "t" && S.view !== "r")) { box.hidden = true; return; }
    // 時間を打っている途中で描き直しても、打った分（TDY.rv）と入力の場所を残す。窓の中のスクロールも残す
    var ae = document.activeElement, fri = ae && ae.dataset && ae.dataset.tdyri !== undefined && S.tdyRows && S.tdyRows[+ae.dataset.tdyri] ? S.tdyRows[+ae.dataset.tdyri].id : "";
    var w0 = box.querySelector(".today-sheet"), wst = w0 ? w0.scrollTop : 0;
    var list = readTodayKy(TDY.raw);
    var sum = null;
    // 共通テスト専用の案（kyoffer）がその日の分ならそれだけを出す。ない日は勉強ホームの案の共テの行（前からの形）
    var own = !!(TDY.kyo && TDY.kyo.day === TDY.day);
    if (TDY.add || TDY.offer || own || list.some(function(e){ return e.k === "kyotsu"; })) { try { sum = buildHomeSum(homeSumModel()); } catch (_) { sum = null; } }
    var ps = (own || TDY.offer) && sum ? pickSum(sum) : null;
    var orows = !ps ? [] : own ? kyOwnRows(TDY.kyo, TDY.raw, TDY.day, ps) : kyOfferRows(TDY.offer, TDY.raw, TDY.day, ps);
    if (own) orows.forEach(function(r){ if (TDY.kmin[r.t] === undefined && r.m) TDY.kmin[r.t] = String(r.m); });
    var off = orows.length ? { rows:orows, sum:sum, ps:ps, own:own, other:!own && TDY.offer.items.length > orows.length } : null;
    S.tdyOff = off;
    var ofo = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.tdyom : undefined;
    var rows = todayRows(list, sum, TDY.day, function(eid){ return S.EX[eid] ? S.EX[eid].s : ""; });
    if (TDY.edit && !rows.some(function(r){ return r.id === TDY.edit && r.k === "kyotsu" && !r.done; })) TDY.edit = "";
    var done = rows.filter(function(r){ return r.done; }).length, open = lsGet("ktx:tdyopen", true) !== false;
    var mins = rows.reduce(function(a, r){ return a + (r.mins || 0); }, 0);
    var h = '<div class="today-head"><h2><button type="button" class="fold" id="tdyFold" aria-expanded="' + open + '" aria-controls="tdyBody" title="' + (open ? "閉じる" : "開く") + '"><span class="chev" aria-hidden="true">▽</span>今日やること（共通テスト）</button></h2>' +
      (rows.length ? '<span class="today-count">' + done + "/" + rows.length + " 済み" + (mins ? " ・ " + esc(fmtMins(mins)) : "") + "</span>" : off ? '<span class="note">AI案から選べます</span>' : "") +
      '<span class="today-head-acts"><button type="button" class="btn small" id="tdyAddB" aria-haspopup="dialog" aria-expanded="' + TDY.add + '">＋ 追加</button></span></div>';
    if (open) {
      h += '<div class="today-body" id="tdyBody">';
      if (off) h += tdyOffHtml(off);
      // 共テ専用の案があるのに出す行がないとき、わけを一行出す（全部×にした・候補と合わない）。何もないときの一言は勉強ホームの今日やることと同じ
      if (!off && !rows.length) {
        var kst = own ? kyOwnState(TDY.kyo, TDY.raw, TDY.day, ps) : "";
        h += '<p class="note today-empty">' + (kst === "skip" ? "今日の共通テストの案は、全部×にしました。「＋ 追加」から追加できます。" : kst === "nomatch" ? "今日の共通テストの案の行が、いまの候補と合いませんでした。「＋ 追加」から選べます。" : "まだありません。「追加」から今日やることを入れられます。") + "</p>";
      }
      /* 行は勉強ホームの今日やることと同じ：済みの丸・名前とノルマ・時間・「開く →」・×（外せるのは共通テストの項目だけ。自分で書いた項目の丸は勉強ホームで） */
      if (rows.length) h += '<ul class="today-list">' + rows.map(function(r, i){
        return '<li class="today-row' + (r.done ? " is-done" : "") + '"><span class="today-mark" role="img" aria-label="' + (r.done ? "済み" : "まだ") + '">' + (r.done ? TDY_CHECK : "") + "</span>" +
          '<span class="today-text"><span class="today-label">' + (r.p ? '<span class="order" aria-label="' + r.p + '番目">' + r.p + "</span>" : "") + esc(r.label) + '</span><span class="today-sub">' + esc(r.sub) + "</span></span>" +
          tdyTimeHtml(r, i) +
          (r.open && !r.done ? '<button type="button" class="today-open" data-tdy="' + i + '" aria-label="' + esc(r.label + (r.open.review ? "の復習の画面を開く" : "を開く")) + '">開く →</button>' : "") +
          (r.k === "kyotsu" ? '<button type="button" class="xbtn" data-tdyx="' + i + '" aria-label="' + esc(r.label) + 'を外す" title="外す">×</button>' : '<span class="xbtn" aria-hidden="true"></span>') + "</li>";
      }).join("") + "</ul>";
      h += "</div>";
    }
    if (TDY.add) h += tdyAddHtml(sum);
    box.innerHTML = h; box.hidden = false; S.tdyRows = rows;
    var w1 = box.querySelector(".today-sheet"); if (w1 && wst) w1.scrollTop = wst;
    var fid = TDY.editFocus ? TDY.edit : fri, fix = fid ? rows.map(function(r){ return r.id; }).indexOf(fid) : -1;
    TDY.editFocus = false;
    if (fix >= 0) { var ni = box.querySelector('[data-tdyri="' + fix + '"]'); if (ni) { ni.focus(); var NL = ni.value.length; try { ni.setSelectionRange(NL, NL); } catch (_) {} } }
    if (ofo !== undefined) { var oi = box.querySelector('[data-tdyom="' + ofo + '"]'); if (oi) { oi.focus(); var L = oi.value.length; try { oi.setSelectionRange(L, L); } catch (_) {} } }
  }
  /* 今日のリストを書く（src/today.js の todayAdd・todaySetMins・todayRemove を、読んだその時の中身に当てる） */
  function tdyWrite(fn, ok){
    if (!env.today || TDY.busy) return;
    var d = TDY.day; TDY.busy = true;
    Promise.resolve(env.today.change(d, fn)).then(function(w){ TDY.busy = false; if (w && ok) toast(ok); }, function(){ TDY.busy = false; toast("今日やることに書けませんでした。通信を確かめてもう一度押してください"); });
  }
  function tdyAdd(it){
    if (!it) return;
    var en = kyotsuEntry(it);
    tdyWrite(function(raw){ return todayAdd(raw, en); }, "今日やることに追加しました：" + en.label);
  }
  /* 行を押したとき：解き直しはその科目の復習の画面、回は今日まだ解いていないノルマの大問（通しの回は時間を測り始めないよう、その科目の一覧） */
  function tdyGo(r){
    var o = r && r.open; if (!o || !S.data) return;
    if (o.s !== S.subj) setSubj(o.s);
    if (o.review) { setView("r"); window.scrollTo(0, 0); return; }
    var e = S.EX[o.eid];
    if (e && !o.timed && isDrill(e) && o.dai && daiOf(e.id, o.dai)) {
      if (isB(e)) { openB(e.id, o.dai); return; }
      var d = daiOf(e.id, o.dai), ids = d.qs.slice();
      var first = ids.filter(function(id){ var x = S.rec[id]; return !x || !x.done; })[0] || ids[0];
      if (first) { openQ(first); return; }
    }
    setView("t");
    if (e && e.mode === "t" && $("tGridW").hidden) $("tFold").click();
    var tg = e && e.mode === "t" ? $("tGridW") : null; if (tg) tg.scrollIntoView({ block:"start" });
  }
  document.addEventListener("click", function(ev){
    var t = ev.target; if (!t.closest || !t.closest("#tdy")) return;
    if (t.id === "tdyAddBg") { TDY.add = false; renderToday(); return; }   // 窓の外
    var f = t.closest("#tdyFold"); if (f) { lsSet("ktx:tdyopen", f.getAttribute("aria-expanded") !== "true"); renderToday(); return; }
    if (t.closest("#tdyAddB")) { TDY.add = !TDY.add; renderToday(); return; }
    if (t.closest("#tdyAddX")) { TDY.add = false; renderToday(); return; }
    var x = t.closest("[data-tdys]"); if (x) { TDY.sel = x.dataset.tdys; renderToday(); return; }
    x = t.closest("[data-tdyc]"); if (x) { TDY.sel = x.dataset.tdyc; renderToday(); return; }
    x = t.closest("[data-tdyg]"); if (x) { TDY.mode = x.dataset.tdyg; renderToday(); return; }
    x = t.closest("[data-tdyp]"); if (x && S.tdyPick) { tdyAdd(S.tdyPick.pick[+x.dataset.tdyp]); return; }
    x = t.closest("[data-tdyy]"); if (x && S.tdyPick) { if (!x.disabled) tdyAdd(S.tdyPick.list[+x.dataset.tdyy]); return; }
    x = t.closest("[data-tdyt]"); if (x && S.tdyRows) { var rt = S.tdyRows[+x.dataset.tdyt]; if (rt) { TDY.edit = rt.id; TDY.rv[rt.id] = rt.mins ? String(rt.mins) : ""; TDY.editFocus = true; renderToday(); } return; }
    x = t.closest("[data-tdyx]"); if (x && S.tdyRows) { var rx = S.tdyRows[+x.dataset.tdyx]; if (rx) { if (TDY.edit === rx.id) TDY.edit = ""; tdyWrite(function(raw){ return todayRemove(raw, rx.id); }, "今日やることから外しました：" + rx.label); } return; }
    x = t.closest("[data-tdyo]"); if (x && S.tdyOff) { var ro = S.tdyOff.rows[+x.dataset.tdyo]; if (ro) { TDY.pick[ro.t] = x.dataset.v === "1"; renderToday(); } return; }
    if (t.closest("#tdyOffGo") && S.tdyOff) { tdyDecide(S.tdyOff); return; }
    var b = t.closest("[data-tdy]"); if (b && S.tdyRows) tdyGo(S.tdyRows[+b.dataset.tdy]);
  });
  /* 案を決める（src/today.js の todayDecide を、読んだその時のリストに当てる） */
  function tdyDecide(o){
    if (!o.rows.every(function(r){ return TDY.pick[r.t] !== undefined; })) return;
    var picks = o.rows.map(function(r){ return { t:r.t, yes:TDY.pick[r.t] === true, mins:TDY.kmin[r.t] || "" }; });
    var offer = o.own ? TDY.kyo : TDY.offer, d = TDY.day, ps = o.ps;
    var n = picks.filter(function(p){ return p.yes; }).length;
    tdyWrite(function(raw){ return o.own ? todayDecideKy(raw, offer, picks, d, ps) : todayDecide(raw, offer, picks, d, ps); }, n ? "今日やることに決めました（" + n + "つ）" : "今日の共通テストの案は入れないことにしました");
  }
  document.addEventListener("input", function(ev){
    var oi = ev.target && ev.target.dataset && ev.target.dataset.tdyom;
    if (oi !== undefined && S.tdyOff) {
      var ro = S.tdyOff.rows[+oi]; if (!ro) return;
      var v0 = minsDigits(ev.target.value); if (v0 !== ev.target.value) ev.target.value = v0;
      TDY.kmin[ro.t] = v0;
      var q = $("tdyoq" + oi); if (q) q.textContent = tdyOffQuota(S.tdyOff, ro);
      var tt = $("tdyoT"); if (tt) tt.innerHTML = "合計 <b>" + esc(fmtMins(tdyOffTotal(S.tdyOff))) + "</b>";
      return;
    }
    var ri = ev.target && ev.target.dataset && ev.target.dataset.tdyri;
    if (ri !== undefined && S.tdyRows && S.tdyRows[+ri]) {
      var v = minsDigits(ev.target.value); if (v !== ev.target.value) ev.target.value = v;
      TDY.rv[S.tdyRows[+ri].id] = v;
      var sb = ev.target.form && ev.target.form.querySelector('button[type="submit"]'); if (sb) sb.disabled = !minsOk(v);   // 「決める」は 1〜480分のときだけ押せる（勉強ホームと同じ）
    } });
  document.addEventListener("submit", function(ev){
    var fm = ev.target; if (!fm || !fm.dataset || fm.dataset.tdyf === undefined) return;
    ev.preventDefault();
    var r = S.tdyRows && S.tdyRows[+fm.dataset.tdyf], inp = fm.querySelector("input"), m = minsOk(inp ? inp.value : "");
    if (!r || !m) return;
    TDY.edit = ""; renderToday();
    tdyWrite(function(raw){ return todaySetMins(raw, r.id, m); });
  });
  document.addEventListener("keydown", function(ev){
    if (ev.key !== "Escape") return;
    if (TDY.add) { TDY.add = false; renderToday(); return; }   // 「＋ 追加」の窓を閉じる
    var ri = ev.target && ev.target.dataset && ev.target.dataset.tdyri;   // 時間の入れ直しをやめる
    if (ri !== undefined && TDY.edit && S.tdyRows && S.tdyRows[+ri] && S.tdyRows[+ri].id === TDY.edit) { delete TDY.rv[TDY.edit]; TDY.edit = ""; renderToday(); }
  });
  setInterval(tdySync, 60000);
  document.addEventListener("visibilitychange", function(){ if (!document.hidden) tdySync(); });
  function aiOpen(){
    var txt; try { txt = buildReport(reportModel()); } catch (err) { toast("学習記録を作れませんでした"); return; }
    $("aiText").value = txt; $("aiBox").hidden = false; aiBtnShow(true);
  }
  /* 勉強ホームの学習状況と同じく、閉じているときは青い「作る」、開いているときは白い「閉じる」 */
  function aiBtnShow(open){ var b = $("aiBtn"); b.setAttribute("aria-expanded", String(open)); b.textContent = open ? "閉じる" : "作成"; b.classList.toggle("primary", !open); }
  $("aiBtn").addEventListener("click", function(){ if ($("aiBox").hidden) aiOpen(); else { $("aiBox").hidden = true; aiBtnShow(false); } });
  $("aiCopy").addEventListener("click", function(){
    var ta = $("aiText"), done = function(){ toast("コピーしました。AIの入力欄に貼り付けてください"); };
    var old = function(){ ta.focus(); ta.select(); try { if (document.execCommand("copy")) { done(); return; } } catch (_) {} toast("コピーできませんでした。文章を選んでコピーしてください"); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(done, old); else old();
  });
  $("aiSave").addEventListener("click", function(){
    var url = URL.createObjectURL(new Blob([$("aiText").value], { type:"text/markdown;charset=utf-8" })), a = document.createElement("a");
    a.href = url; a.download = "学習記録_共通テスト_" + today() + ".md"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
  });
  /* ---------- データの取り込み（解いた問・大問・通しを、ほかのAIに渡す画像と文にする。src/ai-pack.js。2026-12-29 尾田さんの希望） ----------
     答え合わせ（通しは採点）のあとの「データの取り込み」で窓を開く。画像は冊子のページに、いま画面に出している書き込み（S.ink）を重ねたもの（1ページ1枚の JPEG）。
     画像も文もこの端末の中で作るだけで、どこにも送らない。共有できる端末（スマホ・タブレット）は共有の窓から AI のアプリへ、ほかは画像を保存して文をコピー */
  function aiPkBtn(){ return '<div class="acts"><button type="button" class="btn" id="aiPkBtn">データの取り込み</button></div>'; }
  var AIPK = null;
  function aiPkPagesAll(s){
    var e = S.EX[s.eid], ds = s.type === "t" ? s.dais : [s.d];
    return pages().map(function(pg){ var pi = +pg.dataset.k, d = e.dai.filter(function(x){ return ds.indexOf(x.n) >= 0 && x.pages.indexOf(pi) >= 0; })[0]; return { pi:pi, d:d ? d.n : ds[0] }; });
  }
  function aiPkQ(q, P, sc, r){
    var e = S.EX[q.e], R = itemsOf(e).R, G = r ? kkOf(q.id) : false;
    return { lab:(S.sess.type === "b" || (S.sess.type === "t" && e.per) ? "" : "第" + q.d + "問 ") + qLab(q), keys:q.k.map(function(k){ return keyLabel(e, k); }), mine:q.k.map(function(k){ return P[k]; }), ans:q.k.map(function(k){ return R[k].a; }),
      got:sc.got, max:sc.max, grounds:G ? G.g.map(function(t, i){ return { t:t, m:r.ox[i] || "" }; }) : [], point:G ? G.p || "" : "", memo:r ? r.memo : "" };
  }
  function aiPkModel(s){
    var e = S.EX[s.eid], m = { kind:s.type, date:today(), imgs:[], qs:[], dais:[], miss:[] }, all = aiPkPagesAll(s), pick;
    var ink = Object.keys(S.ink).filter(function(k){ return (S.ink[k] || []).length; }).map(Number);
    if (s.type === "d") {
      var q = S.Q[s.qid], r = getRec(q.id); if (!r || !r.done || s.fresh) return null;
      var lh = r.hist[r.hist.length - 1];
      m.head = exFull(e) + "　" + daiName(e, q.d) + " " + qLab(q); m.tries = r.a; m.got = r.sc.got; m.max = r.sc.max; m.el = lh && lh.el; m.tgt = tgtQ(q); if (lh && lh.d) m.date = lh.d;
      m.prev = r.hist.length > 1 ? r.hist.slice(-6).map(function(x){ return md(x.d) + (x.src === "t" ? " 通し " : " ") + histText(x, "問" + q.q + "全体"); }).join("　") : "";
      m.qs = [aiPkQ(q, r.pick, r.sc, r)];
      pick = pickPages("d", all, { qpi:q.pi, inked:ink });
    } else if (s.type === "b") {
      var d = daiOf(s.eid, s.d); if (!bDone(d) || s.fresh) return null;
      var cur = bTm(s), r0 = S.rec[cur[0]], l0 = r0 && r0.hist[r0.hist.length - 1];
      m.head = exFull(e) + "　" + daiName(e, d.n); m.tries = bTry(d); m.el = l0 && l0.el; m.tgt = tgtIds(e, d, cur); if (l0 && l0.d) m.date = l0.d;
      m.qs = cur.map(function(id){ var x = S.rec[id]; return aiPkQ(S.Q[id], x.pick, x.sc || { got:0, max:0 }, x); });
      m.got = m.qs.reduce(function(t, x){ return t + x.got; }, 0); m.max = m.qs.reduce(function(t, x){ return t + x.max; }, 0);
      m.prev = bHistLine(d); if (m.prev.indexOf("　") < 0) m.prev = "";   /* 1回だけなら出さない */
      pick = pickPages("b", all);
    } else {
      var a = s.att ? S.att[s.att] : null; if (!a) return null;
      var g = grade(e, a.picks, a.dais);
      m.head = exFull(e) + "　" + (a.dais.length === e.dai.length && !e.per ? "通し（全大問）" : a.dais.map(function(n){ return daiName(e, n); }).join("・"));
      m.got = g.tot; m.max = g.max; m.el = a.el; m.date = a.at;
      m.tgt = e.per ? a.dais.reduce(function(t, n){ var x = daiOf(e.id, n); return t + (x && x.min ? x.min * 60000 : 0); }, 0) : e.min * 60000;
      e.dai.forEach(function(d){
        var sel = (e.sel || []).indexOf(d.n) >= 0;
        if (a.dais.indexOf(d.n) < 0 || (sel && g.ch.indexOf(d.n) < 0)) return;   /* 数えなかった選択問題は出さない */
        m.dais.push({ name:daiName(e, d.n) + (sel ? "（選択）" : ""), got:g.sc[d.n], max:g.mx[d.n] });
        d.qs.forEach(function(id){ var q = S.Q[id], sc = qScore(q, a.picks); if (!sc.max) return; m.qs.push(aiPkQ(q, a.picks, sc, null)); if (sc.got < sc.max && m.miss.indexOf(d.n) < 0) m.miss.push(d.n); });
      });
      pick = pickPages("t", all, { all:AIPK && AIPK.all, missDais:m.miss });
    }
    m.pages = pick; m.allN = all.length;
    m.imgs = pick.map(function(p){ return { d:daiName(e, p.d) }; });
    m.labels = pick.map(function(p){ return exFull(e) + "　" + daiName(e, p.d) + "　（冊子 " + (all.indexOf(p) + 1) + "/" + all.length + "ページ）"; });
    return m;
  }
  /* 冊子の1ページに書き込みを重ねた JPEG（上に回・大問・ページの帯）。幅は 1600 まで */
  function aiPage(eid, pi, strokes, label){
    return pack(eid, pgSf(S.EX[eid].pages[pi])).then(function(buf){
      return new Promise(function(ok, ng){
        var im = new Image();
        im.onload = function(){
          var nw = im.naturalWidth || 1, W = Math.min(nw, 1600), H = Math.round(W * im.naturalHeight / nw), top = Math.round(W * 0.04);
          var cv = document.createElement("canvas"); cv.width = W; cv.height = H + top;
          var ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H + top);
          ctx.fillStyle = "#555"; ctx.font = Math.round(top * 0.5) + "px " + getComputedStyle(document.body).fontFamily; ctx.textBaseline = "middle"; ctx.fillText(label, Math.round(W * 0.03), Math.round(top * 0.55));
          ctx.drawImage(im, 0, top, W, H);
          var sc = W / PW; ctx.setTransform(sc, 0, 0, sc, 0, top);
          (strokes || []).forEach(function(st){ if (st.c === "y") drawStroke(ctx, st); });
          (strokes || []).forEach(function(st){ if (st.c !== "y") drawStroke(ctx, st); });
          cv.toBlob(function(b){ if (b) ok(b); else ng(new Error("jpeg")); }, "image/jpeg", 0.85);
        };
        im.onerror = function(){ ng(new Error("img")); };
        im.src = pageURL(eid, pi, buf);
      });
    });
  }
  function aiPkCanShare(){ try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files:[new File([new Blob(["x"], { type:"image/jpeg" })], "a.jpg", { type:"image/jpeg" })] })); } catch (_) { return false; } }
  function aiPkOpen(){
    var s = S.sess; if (!s) return;
    if (!AIPK || AIPK.sess !== s) AIPK = { sess:s, all:false };
    var m = aiPkModel(s); if (!m) return;
    var tok = AIPK.tok = (AIPK.tok || 0) + 1, ink = {}; Object.keys(S.ink).forEach(function(k){ ink[k] = S.ink[k].slice(); });
    (AIPK.urls || []).forEach(function(u){ URL.revokeObjectURL(u); });
    AIPK.m = m; AIPK.text = packText(m); AIPK.blobs = []; AIPK.urls = []; AIPK.stem = fileStem(m.head); AIPK.share = aiPkCanShare();
    var seg = $("aiPkSeg");
    seg.hidden = s.type !== "t" || !m.miss.length || m.miss.length === m.dais.length;   /* 全問正解・どの大問でも点を落としたときは全部だけ */
    if (!seg.hidden) seg.innerHTML = '<button type="button" data-aiall="0" aria-pressed="' + !AIPK.all + '">点を落とした大問</button><button type="button" data-aiall="1" aria-pressed="' + !!AIPK.all + '">全部</button>';
    $("aiPkText").value = AIPK.text;
    $("aiPkTh").innerHTML = m.pages.map(function(p, i){ return '<span class="aipk-im" data-i="' + i + '"><i>' + (i + 1) + "</i></span>"; }).join("");
    $("aiPkGo").textContent = AIPK.share ? "共有" : "画像を保存"; $("aiPkGo").disabled = true;
    $("aiPkNote").textContent = "画像を作っています（0/" + m.pages.length + "）";
    $("aiPk").hidden = false;
    var i = 0;
    (function next(){
      if (AIPK.tok !== tok) return;
      if (i >= m.pages.length) { $("aiPkNote").textContent = "画像" + m.pages.length + "枚と文"; $("aiPkGo").disabled = false; return; }
      var p = m.pages[i];
      aiPage(s.eid, p.pi, ink[p.pi], m.labels[i]).then(function(b){
        if (AIPK.tok !== tok) return;
        AIPK.blobs[i] = b; var u = URL.createObjectURL(b); AIPK.urls.push(u);
        var el = $("aiPkTh").querySelector('[data-i="' + i + '"]'); if (el) el.innerHTML = '<img alt="' + (i + 1) + '枚目" src="' + u + '"><i>' + (i + 1) + "</i>";
        i++; $("aiPkNote").textContent = "画像を作っています（" + i + "/" + m.pages.length + "）"; next();
      }).catch(function(){ if (AIPK.tok === tok) $("aiPkNote").textContent = "画像を作れませんでした。開き直してください"; });
    })();
  }
  function aiPkClose(){
    if (AIPK) { AIPK.tok = (AIPK.tok || 0) + 1; (AIPK.urls || []).forEach(function(u){ URL.revokeObjectURL(u); }); AIPK.urls = []; AIPK.blobs = []; }
    $("aiPk").hidden = true; $("aiPkTh").innerHTML = "";
  }
  function aiPkCopy(quiet){
    var ta = $("aiPkText"), done = function(){ if (!quiet) toast("文をコピーしました。AIの入力欄に貼り付けてください"); };
    var old = function(){ ta.focus(); ta.select(); try { if (document.execCommand("copy")) { done(); return; } } catch (_) {} if (!quiet) toast("コピーできませんでした。文を選んでコピーしてください"); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(done, old); else old();
  }
  $("aiPkClose").addEventListener("click", aiPkClose);
  $("aiPk").addEventListener("click", function(ev){ if (ev.target === $("aiPk")) aiPkClose(); });
  $("aiPkCopy").addEventListener("click", function(){ aiPkCopy(false); });
  $("aiPkSeg").addEventListener("click", function(ev){ var b = ev.target.closest("[data-aiall]"); if (!b || !AIPK) return; var v = b.dataset.aiall === "1"; if (v === !!AIPK.all) return; AIPK.all = v; aiPkOpen(); });
  $("aiPkGo").addEventListener("click", function(){
    if (!AIPK || !AIPK.blobs.length) return;
    var files = AIPK.blobs.map(function(b, i){ return new File([b], AIPK.stem + "_" + (i + 1) + ".jpg", { type:"image/jpeg" }); });
    if (AIPK.share) {
      aiPkCopy(true);   /* 共有先のアプリによっては文が渡らないので、先にコピーしておく */
      navigator.share({ files:files, text:AIPK.text }).then(function(){ toast("文もコピーしてあります。入っていなければ貼り付けてください"); }, function(err){ if (!err || err.name !== "AbortError") toast("共有できませんでした"); });
      return;
    }
    files.forEach(function(f, i){ setTimeout(function(){ var u = URL.createObjectURL(f), a = document.createElement("a"); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(u); }, 1000); }, i * 250); });
    toast("画像を" + files.length + "枚保存しました。文は「文をコピー」で");
  });
  ["lBasis", "tBasis"].forEach(function(k){
    $(k).addEventListener("click", function(e){ var b = e.target.closest("[data-lb]"); if (b) setBasis(b.dataset.lb); });
  });
  $("lFields").addEventListener("click", function(e){
    var b = e.target.closest("[data-fopen]"); if (!b) return;
    S.filt = [b.dataset.fopen]; S.tyf = []; lsSet("ktx:filt:" + S.subj, S.filt); lsSet("ktx:tyf:" + S.subj, S.tyf);
    setView("t"); renderFilter(); renderDGrid();
    var g = $("dGrid"); if (g) g.scrollIntoView({ block:"start" });
  });

  /* ---------- 画面の切り替え ---------- */
  /* 画面が変わるたびに履歴を積む（端末の「戻る」で一つ前の画面に戻れるように）。履歴から戻ってきたときは積まない */
  var routing = false;
  function setHash(h, replace){
    try {
      if (location.hash === "#" + h) return;
      if (replace || routing || !S.ready) history.replaceState(null, "", "#" + h);
      else history.pushState(null, "", "#" + h);
    } catch (_) {}
  }
  function setSubj(s, quiet){
    if (S.subj === s && quiet) return;
    S.subj = s; lsSet("ktx:subj", s); setHeads(); renderBadge();
    document.querySelectorAll("#subj button").forEach(function(b){ b.setAttribute("aria-pressed", String(b.dataset.s === s)); });
    showSubjRow(s);
    var sg = $("subj"), cb = sg.querySelector('button[aria-pressed="true"]');   /* 狭い画面で横にずらしているとき、選んだ科目が見えるように */
    if (cb && sg.scrollWidth > sg.clientWidth) { var l = cb.offsetLeft - sg.offsetLeft; if (l < sg.scrollLeft || l + cb.offsetWidth > sg.scrollLeft + sg.clientWidth) sg.scrollLeft = Math.max(0, l - 24); }
    S.filt = lsGet("ktx:filt:" + s, []).filter(function(id){ return S.F[id]; });
    S.tyf = [].concat(lsGet("ktx:tyf:" + s, [])).filter(function(t){ return TYN[t]; });
    if (!quiet) { leaveSession(); setView(S.view === "x" || S.view === "y" ? "t" : S.view); }
  }
  /* 教科（上の段 #cat、data-c）と科目（下の段 #subj、data-s）。下の段には、選んだ教科の科目だけを出し、
     科目が1つしかない教科（国語・情報）では下の段を出さない。教科ごとに最後に選んだ科目は ktx:catlast に覚えておき、
     教科を押したときはその科目を開く（まだなければ、その教科の最初の科目） */
  function catOf(s){ var b = document.querySelector('#subj button[data-s="' + s + '"]'); return b ? b.dataset.c : ""; }
  function catLast(){ var o = lsGet("ktx:catlast", {}); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; }
  function showSubjRow(s){
    var c = catOf(s), n = 0;
    document.querySelectorAll("#cat button").forEach(function(b){ b.setAttribute("aria-pressed", String(b.dataset.c === c)); });
    document.querySelectorAll("#subj button").forEach(function(b){
      var on = b.dataset.c === c;
      b.hidden = !on; b.classList.toggle("first", on && n === 0);
      if (on) n++;
    });
    $("subj").hidden = n < 2;
    var last = catLast();
    if (c && last[c] !== s) { last[c] = s; lsSet("ktx:catlast", last); }
  }
  $("cat").addEventListener("click", function(e){
    var b = e.target.closest("button"); if (!b || !S.data) return;
    var c = b.dataset.c; if (!c || catOf(S.subj) === c) return;
    var s = catLast()[c];
    if (!s || catOf(s) !== c) { var f = document.querySelector('#subj button[data-c="' + c + '"]'); s = f ? f.dataset.s : ""; }
    if (s) setSubj(s);
  });
  /* t：一覧（直近5年の通し＋2021年以前の大問別）、x：通しを解く、y：大問を解く、r：復習、l：記録 */
  function setView(v, keep){
    if (!keep) leaveSession();
    if (v !== "x" && v !== "y") S.run = null;   /* 復習の続きは、問を解く画面から離れたら終わる */
    S.view = v;
    var navv = v === "x" || v === "y" ? "t" : v;
    document.querySelectorAll("#nav button").forEach(function(b){ b.setAttribute("aria-pressed", String(b.dataset.v === navv)); });
    $("v-t").hidden = v !== "t"; $("v-x").hidden = v !== "x"; $("v-y").hidden = v !== "y"; $("v-r").hidden = v !== "r"; $("v-l").hidden = v !== "l";
    $("paper").hidden = !((v === "x" || v === "y") && S.sess);
    setDrawer(S.drOpen);
    renderToday();
    if (v === "t") { renderGrid(); renderFilter(); renderDGrid(); setHash("t"); }
    else if (v === "r") { renderReview(); setHash("r"); }
    else if (v === "l") { renderLog(); setHash("l"); }
    setTimeout(layout, 0);
  }
  $("nav").addEventListener("click", function(e){ var b = e.target.closest("button"); if (!b || !S.data) return; setView(b.dataset.v); window.scrollTo(0, 0); });
  $("subj").addEventListener("click", function(e){ var b = e.target.closest("button"); if (b && S.data && b.dataset.s !== S.subj) setSubj(b.dataset.s); });
  function route(){
    if (!S.data) return;   /* 問題の一覧を読み込む前（起動直後）は何もしない */
    routing = true;
    try {
      var h = (location.hash || "").slice(1), ok = false, id = h.slice(2);
      if (h.indexOf("q-") === 0 && !S.Q[id] && S.SPL[id]) id = S.SPL[id][0];   /* 小問に分けた問の前の URL は、最初の小問を開く（src/split.js） */
      if (h.indexOf("q-") === 0 && S.Q[id] && isD(S.EX[S.Q[id].e])) { ok = true; if (!(S.sess && S.sess.qid === id)) openQ(id); }
      else if (h.indexOf("b-") === 0) {
        var bp = id.lastIndexOf("-"), be = id.slice(0, bp), bn = +id.slice(bp + 1);
        if (S.EX[be] && isB(S.EX[be]) && daiOf(be, bn)) { ok = true; if (!(S.sess && S.sess.type === "b" && S.sess.eid === be && S.sess.d === bn)) openB(be, bn); }
      }
      else if (h.indexOf("a-") === 0 && S.att[id]) { ok = true; if (!(S.sess && S.sess.att === id)) openAttempt(id); }
      else if (h.indexOf("x-") === 0) {
        var eid = id.split("-")[0], E = S.EX[eid];
        var dz = E && E.per ? (id.split("-")[1] || "").split("").map(Number).filter(function(n){ return !!daiOf(eid, n); }) : null;
        if (E && E.mode === "t" && (!E.per || dz.length)) { ok = true; if (!(S.sess && S.sess.type === "t" && !S.sess.att && S.sess.eid === eid && (!dz || S.sess.dais.join("") === dz.join("")))) startTimed(eid, false, dz); }
      }
      else if (h === "r" || h === "l") { ok = true; if (S.view !== h || S.sess) setView(h); }
      if (!ok) setView("t");
    } finally { routing = false; }
  }
  /* 端末の「戻る」で画面が変わるときは、開いている窓（確かめ・分野を選ぶ・データの取り込み）を閉じる。
     残すと、もう解いていない回の「採点する」などが押せてしまう */
  function closeWins(){ $("modal").hidden = true; if ($("cModal")) $("cModal").hidden = true; if (!$("aiPk").hidden) aiPkClose(); }
  window.addEventListener("popstate", function(){ closeWins(); route(); });

  /* 保存先から記録が届いたとき。解いている最中のマークの欄は描き直さない */
  function refreshAll(){
    homeSumLater();
    renderToday();
    renderBadge();
    if (S.sess && (S.sess.type === "d" || S.sess.type === "b")) document.querySelectorAll("#qchips .qc[data-q]").forEach(function(c){ var st = qState(c.dataset.q); c.className = "qc s-" + st; });
    if (S.view === "t") { renderGrid(); renderDGrid(); }
    else if (S.view === "r") renderReview();
    else if (S.view === "l") renderLog();
  }
  function setSaveInfo(){
    $("saveInfo").textContent = S.mode === "db" ? "" : "記録はこのブラウザに保存されます（ほかの端末とは共有されません）";
    $("saveInfo").hidden = S.mode === "db";
  }

  /* ---------- 起動 ---------- */
  S.hz = false;
  var m0 = lsGet("ktx:mode", "read"), z0 = lsGet("ktx:zoom", "fit");
  setMode(m0 === "write" ? "write" : "read");
  if (z0 === "1" || z0 === "custom" || z0 === "page") { S.zoom = z0; S.custom = clampZ(+lsGet("ktx:zoomv", 1) || 1); pressZ(z0); }
  var d0 = lsGet("ktx:drawer", null);
  S.drOpen = d0 === null ? true : d0 === 1;
  /* この端末に残っている記録を読む（問題の一覧を読み込んだ後でないと、通しの結果が回と結び付けられない） */
  function loadLocal(){ ["q", "t", "dr"].forEach(function(col){
    var all = lsGet("ktx:" + col, {});
    Object.keys(all).forEach(function(k){
      if (col === "q") { var c = cleanRec(all[k]); if (c) S.rec[k] = c; }
      else if (col === "t") { var a = cleanAtt(all[k]); if (a) S.att[k] = a; }
      else { var d = cleanDr(all[k]); if (d) S.dr[k] = d; }
    });
  }); splitRecs(S.rec); liftRecs(S.rec); }
  var lastW = -1;
  if (window.ResizeObserver) new ResizeObserver(function(){ var w = sc.clientWidth; if (w !== lastW && !pinch && !zg) { lastW = w; layout(); } }).observe(sc);
  window.addEventListener("pagehide", function(){ tickFn(); tmSave(); saveDraft(); flushAll(); if (S.inkDirty) flushInk(); });
  document.addEventListener("visibilitychange", function(){ if (document.hidden) { tickFn(); tmSave(); saveDraft(); flushAll(); if (S.inkDirty) flushInk(); if (homeSumT) homeSumNow(); } else if (S.sess) { S.sess.last = Date.now(); if (S.sess.tm) S.sess.tm.last = Date.now(); } });

  env.fetchPlain("data/q.json", { cache:"no-cache" }).then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); }).then(function(data){
    /* 回の一覧は、どの科目も上から新しい年→古い年に並べる（同じ年の中は、データの並び＝本試・追試などの順のまま） */
    data.exams = data.exams.map(function(e, i){ return [e, i]; }).sort(function(a, b){ return (+b[0].y || 0) - (+a[0].y || 0) || a[1] - b[1]; }).map(function(p){ return p[0]; });
    S.data = data;
    data.exams.forEach(function(e){ S.EX[e.id] = e; });
    data.qs.forEach(function(q){ S.Q[q.id] = q; S.QORD.push(q.id); if (q.pa) (S.SPL[q.pa] = S.SPL[q.pa] || []).push(q.id); });   /* 分けた小問（src/split.js） */
    Object.keys(data.subjects).forEach(function(s){ data.subjects[s].fields.forEach(function(g){ g.items.forEach(function(x){ S.F[x.id] = x; S.FBIG[x.id] = g.big; }); }); });
    bkRestore();
    loadLocal();
    S.revOnly = !!lsGet("ktx:revonly", false);
    S.noOld = !!lsGet("ktx:noold", false);
    var h = (location.hash || "").slice(1), s0 = lsGet("ktx:subj", "koku");   /* まだ選んだことがなければ、並びの先頭の国語 */
    S.subj = ""; setSubj(["koku", "math1", "math2", "eigo", "listen", "phys", "chem", "bio", "chiri", "nihon", "rinri", "seikei", "joho"].indexOf(s0) >= 0 ? s0 : "koku", true);
    S.ready = true;   /* URL の画面（#x-… など）は、保存先から記録が届いてから開く（firstRoute） */
    setSaveInfo(); renderBadge();
    Promise.all(["data/rev.json", "data/rev_p.json", "data/rev_k.json", "data/rev_e.json", "data/rev_g.json", "data/rev_b.json", "data/rev_x.json", "data/rev_y.json", "data/rev_j.json", "data/rev_l.json", "data/rev_h.json"].map(function(u){ return env.fetchPlain(u, { cache:"no-cache" }).then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function(){ return {}; }); })).then(function(js){ S.REV = Object.assign.apply(null, [{}].concat(js)); refreshAll(); if (S.view === "t") renderFilter(); if (S.sess && S.sess.type === "d") renderQHead(); else if (S.sess && S.sess.type === "b") renderBHead(); }).catch(function(){});
    env.fetchPlain("data/tm.json", { cache:"no-cache" }).then(function(r){ return r.ok ? r.json() : {}; }).catch(function(){ return {}; }).then(function(j){
      S.TM = j && typeof j === "object" ? j : {};
      var s0 = S.sess; if (s0 && s0.tm && s0.type === "d") { s0.tm.tgt = tgtQ(S.Q[s0.qid]); timerShow(); if (tmDone()) renderDrawer(true); }
    });
    /* 問の種類（知識・計算・考察）。届いたら絞り込みの行に「種類」を出す */
    env.fetchPlain("data/ty.json", { cache:"no-cache" }).then(function(r){ return r.ok ? r.json() : {}; }).catch(function(){ return {}; }).then(function(j){
      S.TY = j && typeof j === "object" ? j : {};
      if (S.view === "t") { renderFilter(); renderDGrid(); }
    });
    env.fetchPlain("data/dh.json", { cache:"no-cache" }).then(function(r){ return r.ok ? r.json() : {}; }).catch(function(){ return {}; }).then(function(j){
      S.DH = j && typeof j === "object" ? j : {};
      if (S.sess && S.sess.type === "d") renderQHead(); else if (S.sess && S.sess.type === "t") renderXHead();
      if (S.view === "t") { renderFilter(); renderDGrid(); }
    });
    connect();
  }).catch(function(){ $("saveInfo").hidden = false; $("saveInfo").textContent = "問題を読み込めませんでした。開き直してください。"; });

  /* 開いたときの最初の画面（URL の # の画面）は、保存先から記録（q・t・dr）が届いてから開く。
     届く前に通しの回を開くと、空の途中の記録ができ、それが新しいとみなされて保存先の途中の記録を上書きしてしまう
     （ページを開き直したとき・iPad などが裏のタブを読み込み直したときにマークが消える）。
     届かないあいだは開かない（以前は8秒たったら開いていたが、空の記録のまま解けてしまうので、2026-12-28 にやめた。下の recWait） */
  var routed = false;
  function firstRoute(){ if (routed) return; routed = true; route(); }

  /* ---------- 記録が届くまで（2026-12-28） ----------
     ページを開いた・読み直したとき、記録が保存先から届くまでのあいだ、一覧が全部空の表で出ていた（利用者の声「急に全部消えた」「あ戻った」）。
     そのあいだに大問を開いてマークすると、その問の前の記録（結果の履歴・初回の結果・解き直しの予定・メモ）を空の記録で上書きしてしまう。
     iPad などで端末の写し（Firestore のキャッシュ）が使えず、保存先にもすぐつながらないと、これが長く続く。
     そこで、記録（q）が届くまでは一覧・復習・記録・今日やることを出さずに「記録を読み込んでいます…」と出し、問題も開かない（recWait）。
     通しの回を解きはじめるのは、途中の記録（dr）も届いてから（drWait。届く前に始めると、保存先の途中の記録を上書きするため）。
     通しの結果（t）・途中の記録は、無い人は保存先からの返事を待つことになるので、一覧を出すのは待たない（ある人は記録と一緒に届く）。
     届かないまま時間がたったとき・読み込みに失敗したときは、開き直すボタンを出す（以前は失敗すると、空の記録のまま
     「このブラウザに保存」に切り替わり、そこで解いた空の記録が、次に開いたとき保存先の記録を上書きしていた） */
  function recWait(){ return S.mode === "db" && !S.qIn; }
  function drWait(){ return S.mode === "db" && !S.drIn; }
  var waitT = null, waitSlowT = null;
  function recMsg(t){ var el = $("recLoad"); el.innerHTML = esc(t) + ' <button type="button" class="lnk" id="recReload">開き直す</button>'; el.hidden = false; }
  function recWaitStart(){
    $("app").classList.add("recwait");
    waitT = setTimeout(function(){ if (recWait() && !S.recErr) { $("recLoad").textContent = "記録を読み込んでいます…"; $("recLoad").hidden = false; } }, 400);   /* すぐ届くときは何も出さない */
    waitSlowT = setTimeout(function(){ if (recWait() && !S.recErr) recMsg("記録の読み込みに時間がかかっています。電波を確かめて、開き直してください。"); }, 12000);
  }
  function recWaitEnd(){ clearTimeout(waitT); clearTimeout(waitSlowT); $("app").classList.remove("recwait"); $("recLoad").hidden = true; $("recLoad").textContent = ""; }
  function recFail(){ if (S.qIn) return; clearTimeout(waitT); clearTimeout(waitSlowT); S.recErr = true; recMsg("記録を読み込めませんでした。開き直してください。"); }
  $("recLoad").addEventListener("click", function(e){ if (e.target.id === "recReload") location.reload(); });

  function connect(){
    (async function(){
      var db = env.db || null;
      /* 保存先が使えないときは、記録をこのブラウザに保存する */
      if (!db) { S.mode = "local"; S.conn = true; setSaveInfo(); bkSave(true); bkInkAll(); firstRoute(); inkSync(); setTimeout(backfillAtt, 500); setTimeout(splitSave, 600); return; }
      S.db = db; S.mode = "db"; S.conn = true; setSaveInfo(); tdySync(); recWaitStart();
      var firstQ = true, firstT = true, firstD = true;
      /* SRV：保存先で確かめた一覧（端末の写しだけではないもの）が届いたか。写しは欠けていることがあるので、記録を書き換える処理
         （端末だけの記録を保存先へ移す・前の通しを写す・勉強ホームへのまとめ）は、これが届いてから */
      var SRV = S.srv = { q:false, t:false, dr:false };
      var allFirst = function(){ if (!firstQ && !firstT && !firstD) { if (!S.recReady) { S.recReady = true; firstRoute(); setTimeout(inkSync, 3000); } bfLater(); homeSumLater(); renderToday(); } };
      /* 前の通しを写す（backfillAtt）は、保存先で確かめた記録と通しの結果が届きそろってから */
      function bfLater(){ if (S.bfLater || !S.recReady || !SRV.q || !SRV.t) return; S.bfLater = true; setTimeout(backfillAtt, 8000); }
      /* この端末だけにあった記録（ktx:q・ktx:t・ktx:dr）。画面にはすぐ出し、保存先へ移すのは保存先で確かめた一覧が届いてから
         （写しだけの一覧に欠けている問を「保存先にない」とみなして、古い記録で上書きしないため）。全部書けたときだけ端末の分を消す
         （断られたら端末に残して、端末保存に切り替え）。移すまでに開いて書き換えている問（保存待ち）は、その保存で書くので移さない */
      var LOC = { q:Object.assign({}, S.rec), t:Object.assign({}, S.att), dr:Object.assign({}, S.dr) }, MOVED = {};
      var NEED = {
        q:function(k, m){ return !m[k] || (S.rec[k].upd || 0) > (m[k].upd || 0); },
        t:function(k, m){ return !m[k]; },
        dr:function(k, m){ return !m[k] || (S.dr[k].upd || 0) > (m[k].upd || 0); }
      };
      function moveUp(col, m, fc){
        if (MOVED[col]) return;
        var now = col === "q" ? S.rec : col === "t" ? S.att : S.dr;   /* 移すまでにこの端末で消したものは移さない・出さない */
        var ks = Object.keys(LOC[col]).filter(function(k){ return now[k] && NEED[col](k, m) && !(col === "q" && S.dv[k]); });   /* 元の問から作っただけの小問の記録は移さない（splitSave が保存する） */
        ks.forEach(function(k){ m[k] = now[k]; });
        if (fc) return;
        MOVED[col] = true;
        if (col === "q") ks = ks.filter(function(k){ return !S.pending[k]; });
        Promise.all(ks.map(function(k){ return db.collection(col).doc(k).set(JSON.parse(JSON.stringify(now[k]))); }))
          .then(function(){ if (S.mode !== "db") return; lsDel("ktx:" + col); if (col === "q") keepRecs(Object.keys(S.pending)); })
          .catch(function(e){ if (refused(e)) goLocal(); });
      }
      db.collection("q").onSnapshot(function(snap){
        if (S.mode !== "db") return;   /* 端末保存に切り替えたあとは保存先の一覧を使わない */
        var fc = !!snap.fromCache;
        /* 届きはじめで、端末の写しに記録が1つもない（写しが使えない・消えた）ときは、保存先から届くまで待つ（空の一覧を記録として使わない） */
        if (firstQ && fc && !snap.docs.length) return;
        var m = {};
        snap.docs.forEach(function(d){ if (d.exists) { var c = cleanRec(d.data()); if (c) m[d.id] = c; } });
        firstQ = false; if (!fc) SRV.q = true;
        var qIn0 = S.qIn; S.qIn = true;
        moveUp("q", m, fc);
        /* 書き込み中・保存待ちの問と、この端末の方が新しい問は手元の記録を残す（古い記録で上書きしない） */
        Object.keys(S.rec).forEach(function(k){ var L = S.rec[k]; if (S.pending[k] || (m[k] && (L.upd || 0) > (m[k].upd || 0))) m[k] = L; });
        /* 届いたあとの写しだけの一覧に無い問は、手元の記録を残す（この端末で消した問は手元からも消えているので戻らない。
           ほかの端末で消した問は、保存先で確かめた一覧が届いたときに消える） */
        if (fc && qIn0) Object.keys(S.rec).forEach(function(k){ if (!m[k]) m[k] = S.rec[k]; });
        /* 開いている問の記録が保存先から変わって届いたら（開き直した直後・別の端末で解いたとき）、マークの欄を描き直す */
        var cq = S.sess && S.sess.type === "d" ? S.sess.qid : null, sig0 = cq ? recSig(S.rec[cq]) : "";
        var bd = S.sess && S.sess.type === "b" ? daiOf(S.sess.eid, S.sess.d) : null, bsig = function(){ return bd.qs.map(function(id){ return recSig(S.rec[id]); }).join("|"); }, bsig0 = bd ? bsig() : "";
        splitRecs(m); liftRecs(m); S.rec = m; if (!qIn0) recWaitEnd(); refreshAll(); spLater();
        if (bd && S.sess && S.sess.type === "b" && daiOf(S.sess.eid, S.sess.d) === bd && bsig() !== bsig0 && !(document.activeElement && document.activeElement.dataset && document.activeElement.dataset.memo)) { var by = $("drBody").scrollTop; renderBHead(); renderDrawerB(); $("drBody").scrollTop = by; }
        if (cq && S.sess && S.sess.qid === cq && recSig(S.rec[cq]) !== sig0) { var sy = $("drBody").scrollTop; renderQHead(); renderDrawerD(true); $("drBody").scrollTop = sy; }
        allFirst();
      }, function(){ if (!S.qIn) return recFail(); S.mode = "local"; setSaveInfo(); firstRoute(); });
      db.collection("t").onSnapshot(function(snap){
        if (S.mode !== "db") return;
        var m = {}, fc = !!snap.fromCache;
        snap.docs.forEach(function(d){ if (d.exists) { var a = cleanAtt(d.data()); if (a) m[d.id] = a; } });
        firstT = false; if (!fc) SRV.t = true;
        moveUp("t", m, fc);
        keepLocal("t", m, S.att);
        S.att = m; if (S.view === "t") { renderGrid(); renderDGrid(); } else if (S.view === "r") renderReview();
        homeSumLater(); spLater();
        if (routed && !S.sess && /^#a-/.test(location.hash) && S.att[location.hash.slice(3)]) route();   /* 結果の画面で開き直したとき */
        allFirst();
      }, function(){ firstT = false; if (!S.qIn) return recFail(); allFirst(); });
      db.collection("dr").onSnapshot(function(snap){
        if (S.mode !== "db") return;
        var m = {}, fc = !!snap.fromCache;
        snap.docs.forEach(function(d){ if (d.exists) { var x = cleanDr(d.data()); if (x) m[d.id] = x; } });
        firstD = false; S.drIn = true; if (!fc) SRV.dr = true;
        moveUp("dr", m, fc);
        keepLocal("dr", m, S.dr);
        var curk = S.sess && S.sess.type === "t" && !S.sess.att ? S.sess.key : null;
        if (curk && S.dr[curk]) {
          /* 解いている途中の回は、この画面の値を優先。ただし開き直した直後で、保存先の方が進んでいれば保存先に合わせる */
          var lo = S.dr[curk], re = m[curk];
          if (re && (+re.el || 0) > (+lo.el || 0) && Object.keys(lo.picks || {}).length <= Object.keys(re.picks || {}).length) {
            lo.picks = Object.assign({}, re.picks || {}); lo.el = +re.el || 0; renderDrawer(true); timerShow();
          }
          m[curk] = lo;
        }
        S.dr = m; if (S.view === "t") renderGrid();
        allFirst();
      }, function(){ firstD = false; S.drIn = true; if (!S.qIn) return recFail(); allFirst(); });
      if (S.sess && S.inkKey) { var kk = S.inkKey; if (S.inkDirty) flushInk().then(function(){ if (S.inkKey === kk) loadInk(kk); }); else loadInk(kk); }
    })();
  }
}
