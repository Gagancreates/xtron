// Cost savers: keep long output out of the conversation, keep the full text on disk.
import fs from "node:fs";
import path from "node:path";
import { cmdKey } from "./analyse.ts";

export interface Limits { doc: number; log: number; any: number; line: number }
export const LIMITS: Limits = { doc: 9000, log: 5000, any: 18000, line: 1500 };
const LOGS = /^(vitest|jest|pytest|tsc|typecheck|eslint|build|test|playwright|xcodebuild|expo|electron|pnpm (install|i|add)|npm (install|ci|i)|yarn install|git (push|pull|fetch|clone)|docker build)$/;
const ERR = /(error|fail|✕|×|✗|panic|exception|not found|assert|expected|received|TS\d{4})/i;

export function outline(text: string): string {
	const L = text.split("\n"); const out: string[] = []; let fence = false;
	L.forEach((l, i) => { if (/^\s*```/.test(l)) fence = !fence; if (!fence && /^#{1,4}\s/.test(l)) out.push(`${i + 1}: ${l.slice(0, 110)}`); });
	return out.length > 120 ? [...out.slice(0, 120), `… ${out.length - 120} more headings`].join("\n") : out.join("\n");
}
/** The whole of a markdown file, when that is what the call printed. */
export function wholeDoc(tool: string, input: any): string | undefined {
	if (tool === "read") return input?.offset || input?.limit ? undefined : md(input?.path);
	if (tool !== "bash") return undefined;
	const m = /^\s*(?:cd\s+\S+\s*&&\s*)?cat\s+(\S+\.mdx?)\s*$/.exec(String(input?.command ?? ""));
	return m ? m[1] : undefined;
}
const md = (p?: string) => (p && /\.mdx?$/.test(p) ? p : undefined);

export function trim(tool: string, input: any, text: string, full: string, lim: Limits = LIMITS): string | undefined {
	const doc = wholeDoc(tool, input);
	if (doc && text.length > lim.doc) {
		const o = outline(text);
		if (o.split("\n").length >= 4) return `${text.slice(0, 1200)}\n\n[xtron: ${doc} is ${text.length} characters. Headings with line numbers:]\n${o}\n[Use doc_section to read only what you need, or read with offset/limit.]`;
	}
	if (tool !== "bash") return undefined; // Pi already caps file reads, and source is needed in full
	let t = text, cut = 0;
	if (t.length > lim.any / 2) t = t.split("\n").map((l) => { if (l.length <= lim.line) return l; cut += l.length - lim.line; return `${l.slice(0, lim.line)} …[${l.length - lim.line} more characters]`; }).join("\n");
	const log = LOGS.test(cmdKey(String(input?.command ?? ""))); const max = log ? lim.log : lim.any;
	if (t.length > max) {
		const head = t.slice(0, Math.floor(max * (log ? 0.15 : 0.6))), tail = t.slice(-Math.floor(max * (log ? 0.5 : 0.25)));
		const mid = t.slice(head.length, t.length - tail.length); const seen = new Set<string>(); let errs = "";
		for (const l of mid.split("\n")) { if (errs.length > max * 0.15) break; if (ERR.test(l) && !seen.has(l.trim())) { seen.add(l.trim()); errs += `${l.slice(0, 300)}\n`; } }
		t = `${head}\n[xtron: ${mid.length} characters left out${errs ? "; lines that mention errors:" : ""}]\n${errs}[…]\n${tail}`;
	} else if (!cut) return undefined;
	if (t.length > text.length * 0.85) return undefined;
	return `${t}\n[xtron: full output (${text.length} characters): ${full}]`;
}
export function saveFull(dir: string, name: string, text: string): string {
	fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); const p = path.join(dir, name); fs.writeFileSync(p, text, { mode: 0o600 }); return p;
}
/** Sections of a markdown file whose heading or body matches. */
export function sections(text: string, query: string, max = 7000): string {
	const L = text.split("\n"); const S: { n: number; head: string; body: string[] }[] = [{ n: 1, head: "", body: [] }]; let fence = false;
	L.forEach((l, i) => { if (/^\s*```/.test(l)) fence = !fence; if (!fence && /^#{1,6}\s/.test(l)) S.push({ n: i + 1, head: l, body: [] }); else S[S.length - 1]!.body.push(l); });
	const W = query.toLowerCase().split(/[^\p{L}\p{N}_/.:-]+/u).filter((w) => w.length > 2);
	const line = /^\s*(\d+)\s*$/.exec(query);
	if (line) { const i = Number(line[1]); let s = S[0]!; for (const x of S) if (x.n <= i) s = x; return `${s.n}: ${s.head}\n${s.body.join("\n")}`.slice(0, max); }
	if (!W.length) return "Give a heading, some words to look for, or a line number.";
	const hit = (s: string) => W.reduce((a, w) => a + (s.toLowerCase().includes(w) ? 1 : 0), 0);
	const ranked = S.map((s) => ({ s, score: hit(s.head) * 4 + hit(s.body.join("\n")) })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 4);
	if (!ranked.length) return `Nothing matches. Headings:\n${outline(text)}`;
	let out = "";
	for (const { s } of ranked) {
		let b = s.body.join("\n").trim();
		// Long bullet lists: keep only the paragraphs that match.
		if (b.length > 2500) b = b.split(/\n(?=\s*[-*] |\s*$)/).map((p) => ({ p, h: hit(p) })).filter((x) => x.h > 0).sort((a, c) => c.h - a.h).slice(0, 5).map((x) => x.p.trim().slice(0, 1600)).join("\n");
		const part = `${s.n}: ${s.head}\n${b}\n\n`; if (out.length + part.length > max) { out += part.slice(0, Math.max(0, max - out.length)); break; } out += part;
	}
	return out.trim();
}
