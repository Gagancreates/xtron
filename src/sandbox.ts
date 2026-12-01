// Runs learned scripts with limited access: this repo and temp files only, no internet, no secrets.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { HOME } from "./store.ts";

const DENY = /\b(curl|wget|nc|ncat|telnet|ssh|scp|sftp|rsync|sudo|su|osascript|launchctl|crontab|defaults\s+write|diskutil|mkfs|dd\s+if|shutdown|reboot|eval|base64|openssl|gh|security|pbcopy|pbpaste|open)\b|git\s+(push|commit|reset|checkout|clean|stash|rebase|merge|config|remote|add|rm|restore|switch|branch)|rm\s+-\w*r|\/dev\/tcp|(npm|pnpm|yarn)\s+(publish|login|add|install|i|ci|dlx)|\bkill(all)?\b|pkill|chmod\s+[0-7]*7|~\/\.|\$HOME|\/Users\/|\/etc\//;
export function scriptProblem(script: string): string | undefined {
	if (script.length > 4000) return "script is over 4000 characters";
	const m = DENY.exec(script.replace(/^\s*#.*$/gm, "")); if (m) return `script uses "${m[0].trim()}"`;
	const r = spawnSync("bash", ["-n"], { input: script, encoding: "utf8", timeout: 5000 });
	return r.status === 0 ? undefined : `script does not parse: ${(r.stderr || "").slice(0, 200)}`;
}
const real = (p: string) => { try { return fs.realpathSync(p); } catch { return p; } };
const q = (p: string) => JSON.stringify(p);

export function profile(root: string, tmp: string, readonly: boolean): string {
	const h = os.homedir();
	return ["(version 1)", "(allow default)",
		"(deny network*)", '(allow network-outbound (remote ip "localhost:*"))', '(allow network-bind (local ip "localhost:*"))', '(allow network-inbound (local ip "localhost:*"))',
		"(deny file-write*)", `(allow file-write* (subpath ${q(real(tmp))}) (literal "/dev/null") (literal "/dev/tty") (literal "/dev/stdout") (literal "/dev/stderr") (regex #"^/dev/fd/"))`,
		...(readonly ? [] : [`(allow file-write* (subpath ${q(real(root))}))`, `(deny file-write* (subpath ${q(path.join(real(root), ".git"))}) (literal ${q(path.join(real(root), ".git"))}))`]),
		...[".ssh", ".aws", ".gnupg", ".config/gh", ".config/gcloud", ".netrc", ".npmrc", ".docker", ".kube", ".pi", ".claude", ".claude.json", ".codex", ".harness", ".colima", ".git-credentials", "Library/Keychains", "Library/Cookies", "Library/Application Support", "Library/Messages", "Library/Mail", "Documents", "Desktop", "Downloads"]
			.map((d) => `(deny file-read* (subpath ${q(path.join(h, d))}))`),
		'(deny file-read* (regex #"/\\.env(\\.[a-z]+)?$"))', "(deny process-exec (literal \"/usr/bin/security\") (literal \"/usr/bin/osascript\") (literal \"/usr/bin/ssh\") (literal \"/usr/bin/curl\"))"].join("\n");
}
export interface Run { code: number; out: string; ms: number; timedOut: boolean }
export function runScript(script: string, env: Record<string, string>, root: string, o: { readonly: boolean; timeout: number; signal?: AbortSignal; args?: string[] }): Promise<Run> {
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "xtron-")); const file = path.join(tmp, "tool.sh"); fs.writeFileSync(file, script, { mode: 0o600 });
	const clean: Record<string, string> = { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: os.homedir(), LANG: "en_US.UTF-8", TMPDIR: tmp, CI: "1", NO_COLOR: "1", XDG_CACHE_HOME: tmp, ...env };
	let cmd = "bash", args = [file, ...(o.args ?? [])];
	if (process.platform === "darwin") { args = ["-p", profile(root, tmp, o.readonly), cmd, ...args]; cmd = "/usr/bin/sandbox-exec"; }
	else if (process.env.XTRON_IN_CONTAINER !== "1") return Promise.resolve({ code: 126, out: "xtron: no sandbox on this system, not running", ms: 0, timedOut: false });
	return new Promise((done) => {
		const t0 = Date.now(); let out = "", timedOut = false;
		const p = spawn(cmd, args, { cwd: root, env: clean, stdio: ["ignore", "pipe", "pipe"], detached: true });
		const kill = () => { try { process.kill(-p.pid!, "SIGKILL"); } catch { /* gone */ } };
		const timer = setTimeout(() => { timedOut = true; kill(); }, o.timeout);
		o.signal?.addEventListener("abort", kill, { once: true });
		const add = (d: Buffer) => { if (out.length < 400_000) out += d.toString("utf8"); };
		p.stdout.on("data", add); p.stderr.on("data", add);
		const end = (code: number) => { clearTimeout(timer); o.signal?.removeEventListener("abort", kill); fs.rmSync(tmp, { recursive: true, force: true }); done({ code, out, ms: Date.now() - t0, timedOut }); };
		p.on("error", (e) => { out += e.message; end(127); }); p.on("close", (c) => end(c ?? 137));
	});
}
/** Before a learned tool may change files: save uncommitted work outside the repo. */
export function backup(root: string, id: string): string | undefined {
	const git = (...a: string[]) => spawnSync("git", a, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28, timeout: 20000 });
	const diff = git("diff", "HEAD", "--binary"); if (diff.status !== 0) return undefined;
	const dir = path.join(HOME, "backups", id, new Date().toISOString().replace(/[:.]/g, "-")); fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
	fs.writeFileSync(path.join(dir, "tracked.patch"), diff.stdout, { mode: 0o600 });
	let total = 0;
	for (const f of git("ls-files", "--others", "--exclude-standard", "-z").stdout.split("\0").filter(Boolean)) {
		try { const s = fs.lstatSync(path.join(root, f)); if (!s.isFile() || s.size > 2e6 || (total += s.size) > 2e7) continue; const to = path.join(dir, "untracked", f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(root, f), to); } catch { /* skip */ }
	}
	const all = fs.readdirSync(path.dirname(dir)).sort(); for (const d of all.slice(0, Math.max(0, all.length - 20))) fs.rmSync(path.join(path.dirname(dir), d), { recursive: true, force: true });
	return dir;
}
