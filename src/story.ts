// Turns numbers into sentences. No DOM, so the tests can read it.
import { CAUSES, DIALS, END, LAWS, NOBODY, SPECIES, YEAR, defaultRules, type Cause, type Change, type Setup } from './rules.ts';
import type { Fate, Sim, SimEvent } from './sim.ts';

export const yearOf = (t: number): number => Math.min(12, Math.floor(t / YEAR) + 1);
export const seasonOf = (phase: number): string => ['봄', '여름', '가을', '겨울'][Math.min(3, Math.floor(phase * 4))]!;
/** "Nibblet" or "Nibblets", with the number. */
export const heads = (n: number, sp: number): string => `${SPECIES[sp]!.plural} ${n}마리`;

const DID: Record<Cause, string> = {
  hunger: '굶어 죽었습니다', cold: '얼어 죽었습니다', heat: '더위를 버티지 못했습니다', drowned: '익사했습니다', eaten: '잡아먹혔습니다', age: '수명을 다했습니다', dropped: '낙하 충격으로 죽었습니다',
};
const OF: Record<Cause, string> = {
  hunger: '굶주림', cold: '추위', heat: '더위', drowned: '익사', eaten: '포식', age: '노화', dropped: '낙하 충격',
};

const LEAD: Record<Cause, string> = {
  hunger: '굶주림', cold: '추위', heat: '더위', drowned: '익사', eaten: '포식', age: '노화', dropped: '낙하 충격',
};
export const times = (n: number): string => `${n}번`;

/** How the last one went. */
function exit(cause: Cause, by: string | null): string {
  if (cause === 'eaten') return by === null ? '잡아먹혔습니다' : `${by}의 먹이가 됐습니다`;
  return cause === 'heat' ? '더위를 견디지 못했습니다' : cause === 'dropped' ? '낙하에서 살아남지 못했습니다' : DID[cause];
}

export interface Note {
  title: string;
  line: string;
  sp: number;
}

type Extinct = Extract<SimEvent, { kind: 'extinct' }>;

export const extinctNote = (e: Extinct): Note => ({
  title: `${SPECIES[e.sp]!.plural}: 멸종`,
  line: `마지막 개체 ${e.who}: ${exit(e.cause, e.by)}.`,
  sp: e.sp,
});

export const lastNote = (e: Extract<SimEvent, { kind: 'last' }>): Note => ({
  title: `${SPECIES[e.sp]!.name}, 한 마리 남음`,
  line: `이름은 ${e.who}. 아직 만날 수 있을 때 인사하세요.`,
  sp: e.sp,
});

export const dropLine = (deaths: number): string =>
  deaths === 0 ? '시계를 떨어뜨렸습니다. 죽은 동물은 없습니다. 유리에만 흔적이 남았습니다.' : `시계를 떨어뜨렸습니다. ${deaths}마리가 죽었습니다. 보증은 적용되지 않습니다.`;

/** For the inside of the lid. */
export const grave = (f: Fate): { title: string; line: string } => ({
  title: SPECIES[f.sp]!.plural,
  line: `${f.who}, ${yearOf(f.extinctAt!)}년 차, ${OF[f.cause!]}`,
});

export type Tally = number[][];
export const tally = (sim: Sim): Tally => sim.fates.map((f) => CAUSES.map((c) => f.deaths[c]));

/** What most of the dead died of since the last count. Null when it was a quiet season. */
export function digest(before: Tally, now: Tally): string | null {
  const rows: { n: number; sp: number; cause: Cause }[] = [];
  now.forEach((row, sp) => row.forEach((n, c) => {
    const d = n - before[sp]![c]!;
    if (d > 0 && CAUSES[c] !== 'dropped') rows.push({ n: d, sp, cause: CAUSES[c]! });
  }));
  rows.sort((a, b) => b.n - a.n || a.sp - b.sp);
  if (rows.length === 0) return null;
  return rows.slice(0, 2).map((r) => `${heads(r.n, r.sp)} ${DID[r.cause]}`).join(', ') + '.';
}

/** A word about the weather when the year is unusual. */
export function forecast(year: number, mood: number): string | null {
  if (mood <= -7) return `${year}년 차에는 몹시 춥습니다. 뭐라도 뜨개질하세요.`;
  if (mood <= -4) return `${year}년 차는 춥습니다.`;
  if (mood >= 7) return `${year}년 차는 몹시 덥습니다. 털소야, 얌전히 앉아 있어.`;
  if (mood >= 4) return `${year}년 차는 덥습니다.`;
  return null;
}

/** Everybody who shares first place in dying out. */
export function firstLost(fates: Fate[]): number[] {
  const at = Math.min(...fates.map((f) => f.extinctAt ?? Infinity));
  return at === Infinity ? [] : fates.filter((f) => f.extinctAt === at).map((f) => f.sp);
}

export function betWon(bet: number, fates: Fate[]): boolean | null {
  if (bet < 0) return null;
  const first = firstLost(fates);
  return bet === NOBODY ? first.length === 0 : first.includes(bet);
}

const list = (a: string[]): string => (a.length < 2 ? (a[0] ?? '') : `${a.slice(0, -1).join(', ')} 그리고 ${a[a.length - 1]}`);
const many = (a: number[]): string => list(a.map((sp) => SPECIES[sp]!.plural));

export const isDefault = (s: Setup): boolean => {
  const d = defaultRules();
  return s.journal.length === 0 && DIALS.every((x) => s.rules[x.id] === d[x.id]) && LAWS.every((l) => !s.rules.laws[l.id]);
};

/** Compares with the same island under the rules nobody touched. */
export function twinLine(setup: Setup, mine: Fate[], twin: Fate[], own = true): string {
  const You = own ? '당신' : '공유자';
  const gone = (f: Fate[]): number[] => f.filter((x) => x.extinctAt !== null).map((x) => x.sp);
  const a = gone(mine);
  const b = gone(twin);
  if (isDefault(setup)) return `${You}의 개입이 없었습니다. 자연이 만든 결과입니다.`;
  const killed = a.filter((s) => !b.includes(s));
  const saved = b.filter((s) => !a.includes(s));
  const base = `${You}의 개입이 없을 때: ${b.length === 0 ? '멸종 없음' : `멸종한 종은 ${many(b)}`}.`;
  if (killed.length === 0 && saved.length === 0) return b.length === 0 ? `${base} 규칙을 바꿨지만 결과는 그대로입니다.` : `${base} 개입하지 않아도 같은 종이 멸종할 운명이었습니다.`;
  if (killed.length === 0) return `${base} ${You} 덕분에 살아남은 종: ${many(saved)}.`;
  if (saved.length === 0) return `${base} ${You}의 개입으로 사라진 종: ${many(killed)}.`;
  return `${base} ${You}의 개입으로 살아남은 종: ${many(saved)}. 사라진 종: ${many(killed)}.`;
}

/** The biggest inherited change among the survivors, if there is one worth a sentence. */
export function evolution(fates: Fate[]): string | null {
  let best = 0.07;
  let out: string | null = null;
  const words = { size: ['커졌습니다', '작아졌습니다'], fur: ['더 풍성해졌습니다', '더 성겨졌습니다'], legs: ['더 길어졌습니다', '더 짧아졌습니다'] } as const;
  for (const f of fates) {
    if (f.alive < 4) continue;
    for (const g of ['size', 'fur', 'legs'] as const) {
      const d = f.last[g] / f.first[g] - 1;
      if (Math.abs(d) > best) {
        best = Math.abs(d);
        out = `${SPECIES[f.sp]!.plural}: ${g === 'size' ? '몸집' : g === 'fur' ? '털' : '다리'}이 처음보다 ${Math.round(best * 100)}% ${words[g][d > 0 ? 0 : 1]}.`;
      }
    }
  }
  return out;
}

export interface Row {
  sp: number;
  alive: number;
  text: string;
}

export interface Report {
  headline: string;
  bet: string;
  won: boolean | null;
  rows: Row[];
  facts: string[];
}

export function report(sim: Sim, setup: Setup, own = true): Report {
  const You = own ? '당신' : '공유자';
  const left = sim.fates.filter((f) => f.alive > 0).length;
  const headline = [
    '섬이 조용하네요', '한 종만 남았습니다', '여섯 종 중 두 종 생존', '여섯 종 중 세 종 생존', '여섯 종 중 네 종 생존', '여섯 종 중 다섯 종 생존', '전부 살아남았습니다. 수상한데요',
  ][left]!;
  const won = betWon(setup.bet, sim.fates);
  const first = firstLost(sim.fates);
  const really = first.length === 0 ? '멸종한 종이 없었습니다' : `가장 먼저 사라진 종은 ${many(first)}입니다`;
  const pick = setup.bet === NOBODY ? '멸종 없음' : setup.bet >= 0 ? SPECIES[setup.bet]!.plural : '';
  const bet = won === null
    ? `멸종 예측을 하지 않았습니다. 실제 결과: ${really}.`
    : won ? `${You}의 예상: ${pick}. 맞혔습니다. 놀라운 눈썰미군요.` : `${You}의 예상: ${pick}. 실제 결과: ${really}.`;
  const rows = sim.fates.map((f) => ({
    sp: f.sp,
    alive: f.alive,
    text: f.extinctAt === null ? `${f.alive}마리 생존 (최고 ${f.peak}마리)` : `${yearOf(f.extinctAt)}년 차에 멸종. ${f.who}: ${exit(f.cause!, f.by)}.`,
  }));
  const facts: string[] = [];
  const sum = CAUSES.map((c) => sim.fates.reduce((n, f) => n + f.deaths[c], 0));
  const dead = sum.reduce((a, b) => a + b, 0);
  const top = sum.indexOf(Math.max(...sum));
  const born = sim.fates.reduce((n, f) => n + f.born, 0);
  if (dead > 0) facts.push(`${born.toLocaleString('ko-KR')}마리 탄생, ${dead.toLocaleString('ko-KR')}마리 사망. 가장 큰 사망 원인: ${LEAD[CAUSES[top]!] }.`);
  const evo = evolution(sim.fates);
  if (evo !== null) facts.push(evo);
  const m = setup.journal.filter((c) => c.kind !== 'drop').length;
  const hands = m === 0 ? '' : `${You}의 주행 중 규칙 변경: ${times(m)}.`;
  const dropped = sim.dropped ? `시계도 떨어뜨렸습니다.` : '';
  if (hands || dropped) facts.push(hands ? `${hands}${dropped ? ` ${dropped}` : ''}` : `${You}는 규칙은 그대로 뒀지만 시계를 떨어뜨렸습니다.`);
  if (sim.t < END) facts.push(`섬에 아무도 남지 않아 ${yearOf(sim.t)}년 차에 시계가 멈췄습니다.`);
  return { headline, bet, won, rows, facts };
}

export function changeLine(c: Change): string {
  if (c.kind === 'drop') return '시계 낙하';
  if (c.kind === 'law') return `${LAWS.find((l) => l.id === c.law)!.name}: ${c.on ? '시행' : '폐지'}.`;
  return `${DIALS.find((d) => d.id === c.kind)!.name}: ${c.value}.`;
}
