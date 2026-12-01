// On/off trials: which changes a session gets, and whether a change has earned its place.
import type { Change, Session, Store } from "./store.ts";
import { MAX_TRIALS } from "./store.ts";

export const EACH = 5, MOST = 10;

/** Balanced, then random. Called once per session. */
export function assign(changes: Change[], rnd = Math.random): Record<string, "on" | "off"> {
	const out: Record<string, "on" | "off"> = {};
	for (const c of changes.filter((x) => x.status === "trial").slice(0, MAX_TRIALS))
		out[c.id] = c.on.length === c.off.length ? (rnd() < 0.5 ? "on" : "off") : c.on.length < c.off.length ? "on" : "off";
	return out;
}
/** Did this session face what the change is about? Must not depend on whether the change was on. */
export function faced(c: Change, s: Session): boolean {
	if (c.struggle === "correction") return s.prompts > 1;
	const ks = new Set([...c.keys, ...(c.tool ? [c.tool.name] : [])]);
	return [...ks].some((k) => (s.keys[k]?.calls ?? 0) > 0);
}
// Shortening one kind of output can move the reading elsewhere, so those changes are charged for all of it.
const READING = /^(cat|sed|head|tail|grep|rg|awk|less|nl|doc_section|read .*|read|git (show|diff|log|grep))$/;
const keysOf = (c: Change, s: Session) => { const ks = new Set([...c.keys, ...(c.tool ? [c.tool.name] : [])]); if (/^(big|reread):/.test(c.struggle)) for (const k of Object.keys(s.keys)) if (READING.test(k)) ks.add(k); return ks; };
/** What the struggle cost in this session, in tokens, including the tokens the change itself adds. */
export function price(c: Change, s: Session): number {
	if (c.struggle === "correction") return s.corrections * 2000 + s.aborts * 1000 + own(c, s);
	const ks = keysOf(c, s); let p = 0;
	for (const k of ks) { const q = s.keys[k]; if (q) p += q.chars / 4 + q.calls * 150 + q.errors * 800 + (q.ms / 60000) * 100; }
	return p + own(c, s);
}
export function overhead(c: Change): number {
	const t = c.tool ? JSON.stringify(c.tool.params).length + c.tool.description.length + 120 : 0;
	return Math.ceil(((c.note?.length ?? 0) + t) / 4);
}
// Extra prompt tokens are cached: written once (like new tokens), then about 4% of that per later call.
const own = (c: Change, s: Session) => (s.trials[c.id] === "on" ? overhead(c) * (1 + 0.04 * s.turns) : 0);

export type Verdict = { v: "wait" | "keep" | "remove"; why: string; on: number; off: number };
export function judge(c: Change, sessions: Session[]): Verdict {
	const get = (w: "on" | "off") => sessions.filter((s) => s.trials[c.id] === w && faced(c, s));
	const A = get("on"), B = get("off"), a = A.map((s) => price(c, s)), b = B.map((s) => price(c, s));
	const r = (v: Verdict["v"], why: string): Verdict => ({ v, why, on: a.length, off: b.length });
	if (a.length < 3 || b.length < 3) return r("wait", "not enough sessions yet");
	const m = (x: number[]) => x.reduce((p, q) => p + q, 0) / x.length, ma = m(a), mb = m(b);
	if (ma >= mb * 1.5) return r("remove", `clearly worse: ${k(ma)} with it, ${k(mb)} without`);
	const p = permute(a, b);
	if (a.length >= EACH && b.length >= EACH) {
		if (ma <= mb * 0.8 && p <= 0.15) return r("keep", `${k(ma)} tokens with it, ${k(mb)} without`);
		if (a.length >= MOST && b.length >= MOST) return r("remove", `still unclear after ${a.length}+${b.length} sessions: ${k(ma)} with it, ${k(mb)} without`);
	}
	return r("wait", `${k(ma)} with it, ${k(mb)} without so far`);
}
const k = (n: number) => Math.round(n).toLocaleString("en-US");
/** Chance of seeing a drop this large if the change did nothing. */
export function permute(a: number[], b: number[], n = 4000): number {
	const all = [...a, ...b], d0 = avg(b) - avg(a); let hit = 0, seed = 7;
	const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
	for (let i = 0; i < n; i++) { for (let j = all.length - 1; j > 0; j--) { const t = Math.floor(rnd() * (j + 1)); [all[j], all[t]] = [all[t]!, all[j]!]; } if (avg(all.slice(a.length)) - avg(all.slice(0, a.length)) >= d0) hit++; }
	return (hit + 1) / (n + 1);
}
const avg = (x: number[]) => x.reduce((p, q) => p + q, 0) / x.length;

/** After a session: record it on each trial and act on any verdict. */
export function settle(store: Store, s: Session, model: string) {
	const all = store.sessions();
	for (const c of store.changes()) {
		const w = s.trials[c.id];
		if (c.status === "trial" && w) {
			if (faced(c, s)) c[w].push(s.id);
			const v = judge(c, all);
			if (v.v === "keep") { c.status = "kept"; store.save(c, `kept: ${v.why}`); }
			else if (v.v === "remove") { c.status = "removed"; store.save(c, `removed: ${v.why}`); }
			else store.save(c, `trial ${w}: ${v.why}`);
		} else if (c.status === "kept") {
			if (c.model !== model && !FAMILY(c.model, model)) { c.status = "trial"; c.model = model; c.on = []; c.off = []; store.save(c, `back on trial: the model is now ${model}`); continue; }
			// Keep watching: compare recent sessions with the ones that had it off.
			const off = all.filter((x) => x.trials[c.id] === "off" && faced(c, x)).map((x) => price(c, x));
			const recent = all.filter((x) => x.source === "xtron" && x.trials[c.id] === "on" && faced(c, x)).slice(-6).map((x) => price(c, x));
			if (off.length >= 3 && recent.length >= 6 && avg(recent) >= avg(off) * 1.3) { c.status = "removed"; store.save(c, `removed: no longer helping (${k(avg(recent))} lately, ${k(avg(off))} without)`); }
		}
	}
}
const FAMILY = (a: string, b: string) => a.split("/").pop() === b.split("/").pop();
