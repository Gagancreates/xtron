// Where Xtron keeps what it knows about a repo. Plain files, no dependencies.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const HOME = process.env.XTRON_HOME || path.join(os.homedir(), ".harness");
export const FROZEN = process.env.XTRON_FREEZE === "1"; // eval runs: load what was kept, learn nothing
export const MAX_TRIALS = 3;

export type Kind = "note" | "setting" | "hook" | "tool";
export type Status = "trial" | "kept" | "rejected" | "removed";
export interface Change {
	id: string;
	kind: Kind;
	title: string;
	struggle: string; // signature it is meant to fix
	keys: string[]; // command keys that make a session count in the trial
	status: Status;
	model: string;
	created: string;
	note?: string;
	setting?: { key: string; value: number };
	hook?: { match: string; action: "trim" | "hint" | "block"; max?: number; text?: string };
	tool?: { name: string; description: string; readonly: boolean; params: { name: string; description: string; required: boolean }[]; script: string };
	on: string[]; // session ids
	off: string[];
	history: { at: string; what: string }[];
}
export interface Struggle { sig: string; key: string; count: number; waste: number; samples: string[] }
export interface Session {
	id: string; source: "xtron" | "claude"; start: string; end: string; model: string;
	prompts: number; corrections: number; aborts: number; turns: number; calls: number; errors: number;
	tokens: { in: number; out: number; read: number; write: number }; cost: number; seconds: number;
	trimmed: number; // characters kept out of context by the cost savers
	compactions?: number; // times the chat was shortened (counted since 2026-12-15)
	keys: Record<string, { calls: number; errors: number; chars: number; ms: number }>;
	struggles: Struggle[];
	trials: Record<string, "on" | "off">;
}

export function repoId(cwd: string): string {
	if (process.env.XTRON_REPO_ID) return safe(process.env.XTRON_REPO_ID);
	const git = (...a: string[]) => { try { return execFileSync("git", a, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 5000 }).trim(); } catch { return ""; } };
	const url = git("remote", "get-url", "origin");
	if (url) return safe(url.replace(/^[a-z+]+:\/\//i, "").replace(/^[^@/]*@/, "").replace(":", "/").replace(/\.git$/, ""));
	return safe(`local-${git("rev-parse", "--show-toplevel") || cwd}`);
}
const safe = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120) || "unknown";

export class Store {
	readonly id: string; readonly dir: string; readonly logs: string;
	constructor(id: string) { this.id = id; this.dir = path.join(HOME, "repos", id); this.logs = path.join(HOME, "logs", id); }
	init() {
		fs.mkdirSync(path.join(this.dir, "changes"), { recursive: true, mode: 0o700 });
		fs.mkdirSync(this.logs, { recursive: true, mode: 0o700 });
	}
	changes(): Change[] {
		try {
			return fs.readdirSync(path.join(this.dir, "changes")).filter((f) => f.endsWith(".json")).sort()
				.flatMap((f) => { try { return [JSON.parse(fs.readFileSync(path.join(this.dir, "changes", f), "utf8")) as Change]; } catch { return []; } });
		} catch { return []; }
	}
	save(c: Change, what: string) {
		this.init();
		c.history.push({ at: new Date().toISOString(), what });
		write(path.join(this.dir, "changes", `${c.id}.json`), JSON.stringify(c, null, 1));
		this.commit(`${c.id}: ${what}`);
	}
	private commit(msg: string) {
		const git = (...a: string[]) => execFileSync("git", ["-c", "user.name=xtron", "-c", "user.email=xtron@localhost", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...a], { cwd: this.dir, stdio: "ignore", timeout: 10000 });
		try { if (!fs.existsSync(path.join(this.dir, ".git"))) git("init", "-q"); git("add", "changes"); git("commit", "-qm", msg); } catch { /* history is best effort */ }
	}
	sessions(): Session[] {
		const out = new Map<string, Session>();
		for (const f of ["claude.jsonl", "sessions.jsonl"]) {
			let t = ""; try { t = fs.readFileSync(path.join(this.logs, f), "utf8"); } catch { continue; }
			for (const l of t.split("\n")) { if (!l) continue; try { const s = JSON.parse(l) as Session; out.set(s.id, s); } catch { /* partial line */ } }
		}
		return [...out.values()].sort((a, b) => a.start.localeCompare(b.start));
	}
	addSession(s: Session) { this.init(); fs.appendFileSync(path.join(this.logs, "sessions.jsonl"), `${JSON.stringify(s)}\n`, { mode: 0o600 }); }
	log(msg: string) { try { this.init(); fs.appendFileSync(path.join(this.logs, "xtron.log"), `${new Date().toISOString()} ${redact(msg)}\n`, { mode: 0o600 }); } catch { /* never break a session */ } }
	/** One learner at a time. Returns a release function, or undefined when busy. */
	lock(): (() => void) | undefined {
		this.init(); const p = path.join(this.logs, "learn.lock");
		try { if (Date.now() - fs.statSync(p).mtimeMs > 30 * 60_000) fs.rmSync(p); } catch { /* none */ }
		try { fs.closeSync(fs.openSync(p, "wx", 0o600)); return () => fs.rmSync(p, { force: true }); } catch { return undefined; }
	}
}
export function write(p: string, text: string) { const t = `${p}.${process.pid}.tmp`; fs.writeFileSync(t, text, { mode: 0o600 }); fs.renameSync(t, p); }

/** Remove things that look like secrets before anything is saved or sent to a model. */
export function redact(s: string): string {
	return s
		.replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z ]*PRIVATE KEY-----|$)/g, "[redacted key]")
		.replace(/\b(sk-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{16,}|github_pat_\w{16,}|xox[abprs]-[\w-]{10,}|AKIA[0-9A-Z]{12,}|AIza[\w-]{20,}|rb[a-z]{1,3}_\w{16,}|eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]*)/g, "[redacted]")
		.replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, "$1 [redacted]")
		.replace(/(:\/\/)[^\s/:@]+:[^\s/@]+@/g, "$1[redacted]@")
		.replace(/(["']?\b[A-Za-z0-9_]*(?:api_?key|token|secret|passw(?:or)?d|credential)[A-Za-z0-9_]*["']?\s*[:=]\s*["']?)(?!\s)[^\s"',;]{6,}/gi, "$1[redacted]")
		.replace(/\b[\w.+-]+@[\w-]+\.[\w.]{2,}\b/g, "[email]");
}
