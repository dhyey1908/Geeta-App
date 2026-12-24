// Prints the English translation of every verse referenced by a topic so a human can
// check that each mapping is relevant. Run: node --experimental-strip-types shared/scripts/verify-topics.ts
import { TOPICS } from '../topics.ts';
import { API_BASE_URL } from '../constants.ts';

const cache = new Map<string, string>();

async function english(chapter: number, verse: number): Promise<string> {
  const key = `${chapter}.${verse}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const res = await fetch(`${API_BASE_URL}/slok/${chapter}/${verse}`);
  if (!res.ok) return `HTTP ${res.status}`;
  const j = (await res.json()) as { siva?: { et?: string }; purohit?: { et?: string }; prabhu?: { et?: string } };
  const text = (j.purohit?.et ?? j.siva?.et ?? j.prabhu?.et ?? '(no english)').replace(/\s+/g, ' ');
  cache.set(key, text);
  return text;
}

for (const topic of TOPICS) {
  console.log(`\n## ${topic.title} (${topic.titleHi})`);
  for (const v of topic.verses) {
    const text = await english(v.chapter, v.verse);
    console.log(`- ${v.chapter}.${v.verse}: ${text.slice(0, 230)}\n    NOTE: ${v.note}`);
  }
}
