// Turns what happened in a session into countable struggles. No model calls.
import type { Session, Struggle } from "./store.ts";
import { redact } from "./store.ts";

export type Ev =
	| { t: "call"; tool: string; input: any; text: string; error: boolean; ms: number }
	| { t: "user"; text: string; steer: boolean }
	| { t: "abort" };

const SUB = new Set(["git", "gh", "pnpm", "npm", "yarn", "bun", "docker", "cargo", "go", "uv", "pip", "poetry", "brew", "kubectl", "make", "xcrun", "electron-forge"]);
const SKIP = new Set(["cd", "export", "set", "echo", "printf", "sleep", "true", "source", ".", "mkdir", "pushd", "popd", "unset", "wait", "time", "for", "while", "do", "done", "if", "then", "fi", "else", "date", "env"]);
const MAIN = ["vitest", "jest", "pytest", "tsc", "typecheck", "eslint", "build", "test", "playwright", "xcodebuild", "expo", "electron"];

/** "cd x && npx vitest run a.ts 2>&1 | tail" -> "vitest" */
export function cmdKey(command: string): string {
	const keys: string[] = [];
	for (const seg of command.replace(/<<-?\s*['"]?(\w+)['"]?[\s\S]*?\n\1\b/g, "").replace(/"(?:\\[\s\S]|[^"\\])*"|'[^']*'/g, "Q").split(/&&|\|\||[;|\n&]|\$\(/)) {
		const w = seg.trim().split(/\s+/).filter((x) => x && !/^\w+=/.test(x) && !/^[0-9]*[<>]/.test(x));
		while (w.length && (/^(sudo|npx|bunx|exec|command|caffeinate|nohup|timeout|\d+[smh]?|-{1,2}[\w-]+|\()$/.test(w[0]!))) w.shift();
		let p = (w.shift() ?? "").replace(/^[("']+|[)"']+$/g, "").split("/").pop()!;
		if (!p || SKIP.has(p) || !/^[a-zA-Z][\w.-]*$/.test(p)) continue;
		if (SUB.has(p)) {
			const a = w.filter((x, i) => !x.startsWith("-") && !(i > 0 && /^(-C|-F|--filter|--dir)$/.test(w[i - 1]!)));
			let s = a[0] === "run" || a[0] === "exec" || a[0] === "dlx" ? a[1] : a[0];
			if (s && /^[a-z][\w:-]*$/i.test(s)) p = MAIN.includes(s) ? s : `${p} ${s}`;
		}
		keys.push(p);
	}
	return keys.find((k) => MAIN.includes(k)) ?? keys.find((k) => !/^(cat|head|tail|ls|grep|rg|sed|awk|wc|sort|uniq|find|tee|xargs|cut|tr)$/.test(k)) ?? keys[0] ?? "shell";
}
const base = (p: string) => p.split("/").slice(-2).join("/");
export function callKey(tool: string, input: any): string {
	const t = tool.toLowerCase();
	if (t === "bash") return cmdKey(String(input?.command ?? ""));
	if (t === "read") return `read ${base(String(input?.path ?? input?.file_path ?? "?"))}`;
	return t;
}
/** Plain search and read commands fail or return nothing all the time; that is not a struggle. */
const QUIET = /^(grep|rg|ls|cat|find|head|tail|sed|awk|wc|which|test|diff|shell|kill|pkill|curl)$/;
const FAILED = /(command not found|No such file or directory|Cannot find module|ERR_[A-Z_]+|Channel closed|out of memory|Killed|Traceback|error TS\d+|FAIL\s|Tests .*failed|exited with code [1-9])/;
const NO = /^\s*(no\b|nope|don'?t|stop|wait|wrong|that'?s not|not what|i (said|meant|asked)|why (did|are) you|undo|revert|again\b)/i;
const TOK = (chars: number) => Math.round(chars / 4);

export function analyse(evs: Ev[]): Pick<Session, "keys" | "struggles" | "prompts" | "corrections" | "aborts" | "calls" | "errors"> {
	const keys: Session["keys"] = {}; const S = new Map<string, Struggle>();
	let prompts = 0, corrections = 0, aborts = 0, calls = 0, errors = 0;
	const add = (sig: string, key: string, waste: number, sample: string) => {
		const s = S.get(sig) ?? { sig, key, count: 0, waste: 0, samples: [] }; s.count++; s.waste += waste;
		if (s.samples.length < 4) s.samples.push(redact(sample).slice(0, 900)); S.set(sig, s);
	};
	const streak = new Map<string, number>(); const reads = new Map<string, number>();
	for (const e of evs) {
		if (e.t === "abort") { aborts++; continue; }
		if (e.t === "user") {
			prompts++;
			if (prompts > 1 && (e.steer || NO.test(e.text))) { corrections++; add("correction", "correction", 2000, e.text); }
			continue;
		}
		calls++; if (e.error) errors++;
		const k = callKey(e.tool, e.input), q = (keys[k] ??= { calls: 0, errors: 0, chars: 0, ms: 0 });
		const bad = e.error || (e.tool.toLowerCase() === "bash" && !QUIET.test(k) && FAILED.test(e.text.slice(-4000)) && /Channel closed|out of memory|Killed|command not found|Cannot find module/.test(e.text));
		q.calls++; q.chars += e.text.length; q.ms += e.ms; if (bad) q.errors++;
		const what = `${e.tool === "bash" || e.tool === "Bash" ? `$ ${String(e.input?.command ?? "").slice(0, 350)}` : `${e.tool} ${JSON.stringify(e.input ?? {}).slice(0, 250)}`}\n${e.text.length > 500 ? `${e.text.slice(0, 120)} … ${e.text.slice(-380)}` : e.text}`;
		if (bad && !QUIET.test(k)) {
			const n = (streak.get(k) ?? 0) + 1; streak.set(k, n);
			const edit = /^(edit|write|multiedit)$/.test(k);
			if (edit) add("fail:edit", k, TOK(e.text.length) + 300, what);
			else if (!/^read /.test(k)) add(`fail:${k}`, k, (TOK(e.text.length) + 400) * n, what);
		} else streak.delete(k);
		if (e.text.length > 12000) add(`big:${k}`, k, TOK(e.text.length - 4000), what);
		if (k.startsWith("read ")) {
			const p = `${k}:${e.input?.offset ?? 0}`; const n = (reads.get(p) ?? 0) + 1; reads.set(p, n);
			if (n >= 3) add(`reread:${k.slice(5)}`, k, TOK(e.text.length), what);
		}
		if (e.ms > 180_000) add(`slow:${k}`, k, 500, what);
	}
	// One failing command is normal work; two or more in a session is a struggle.
	const struggles = [...S.values()].filter((s) => !s.sig.startsWith("fail:") || s.count >= 2).sort((a, b) => b.waste - a.waste).slice(0, 15);
	return { keys, struggles, prompts, corrections, aborts, calls, errors };
}

/** Struggles seen in at least `min` sessions, worst first. */
export function repeated(sessions: Session[], min = 2) {
	const m = new Map<string, { sig: string; key: string; sessions: string[]; waste: number; count: number; samples: string[] }>();
	for (const s of sessions) for (const x of s.struggles) {
		const r = m.get(x.sig) ?? { sig: x.sig, key: x.key, sessions: [], waste: 0, count: 0, samples: [] };
		if (!r.sessions.includes(s.id)) r.sessions.push(s.id);
		r.waste += x.waste; r.count += x.count; for (const t of x.samples.slice(0, 2)) if (r.samples.length < 10) r.samples.push(t); m.set(x.sig, r);
	}
	return [...m.values()].filter((r) => r.sessions.length >= min).sort((a, b) => b.waste - a.waste);
}
