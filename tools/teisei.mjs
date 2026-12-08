// 届いた訂正を読む（AI が「訂正を反映して」と頼まれたときに使う。docs/TEISEI.md）。
//   curl -s "<docs/TEISEI.md の URL>" -o /tmp/teisei.json && node tools/teisei.mjs /tmp/teisei.json
//   node tools/teisei.mjs            … このコマンドから直接読む（プロキシのある所では上の curl を使う）
// 済み（st が done）のものと、docs/TEISEI.md の「反映の記録」に id があるものは出さない。--all ですべて出す。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { formatForAI } from '../src/teisei-core.js';
import { firebaseConfig } from '../src/firebaseConfig.js';

export const URL_LIST = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/kakomon_teisei?pageSize=300&key=${firebaseConfig.apiKey}`;

function val(v) {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return new Date(v.timestampValue);
  if ('nullValue' in v) return null;
  return null;
}

/** Firestore の REST（documents の一覧）を報告の一覧に。新しい順 */
export function fromRest(json) {
  return (json.documents || [])
    .map((d) => {
      const r = { id: d.name.split('/').pop() };
      Object.entries(d.fields || {}).forEach(([k, v]) => {
        r[k] = val(v);
      });
      return r;
    })
    .sort((a, b) => (b.at?.getTime?.() || 0) - (a.at?.getTime?.() || 0));
}

/** まだ反映していないもの（済みでなく、反映の記録に id がない） */
export function pending(list, log) {
  return list.filter((r) => r.st !== 'done' && !log.includes(r.id));
}

async function main() {
  const args = process.argv.slice(2);
  const all = args.includes('--all');
  const file = args.find((a) => !a.startsWith('--'));
  let json;
  if (file) json = JSON.parse(readFileSync(file, 'utf8'));
  else {
    const res = await fetch(URL_LIST);
    json = await res.json();
  }
  if (json.error) {
    console.error(`読めませんでした：${json.error.status} ${json.error.message}`);
    process.exit(1);
  }
  if (json.nextPageToken) console.error('300件より多いので、古いものは出ていません（pageToken で続きを読む）');
  const log = readFileSync(new URL('../docs/TEISEI.md', import.meta.url), 'utf8').split('## 反映の記録')[1] || '';
  const list = fromRest(json);
  console.log(formatForAI(all ? list : pending(list, log)));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
