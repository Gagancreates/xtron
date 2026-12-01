// Reads past Claude Code sessions into the same records, leaving out the ones the exam came from.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { type Ev, analyse } from "./analyse.ts";
import { type Session, Store, write } from "./store.ts";

export function readClaude(file: string, hide?: RegExp): Session | undefined {
	const evs: Ev[] = []; const open = new Map<string, { name: string; input: any; at: number }>(); let start = "", end = "", model = "", turns = 0; const tok = { in: 0, out: 0, read: 0, write: 0 }; const seen = new Set<string>();
	for (const l of fs.readFileSync(file, "utf8").split("\n")) {
		let d: any; try { d = JSON.parse(l); } catch { continue; } if (!d || d.isSidechain) continue;
		if (d.timestamp) { start ||= d.timestamp; end = d.timestamp; }
		const m = d.message; if (!m || typeof m !== "object") continue;
		const blocks = typeof m.content === "string" ? [{ type: "text", text: m.content }] : Array.isArray(m.content) ? m.content : [];
		if (d.type === "assistant") {
			model = m.model ?? model; if (m.id && !seen.has(m.id)) { seen.add(m.id); turns++; const u = m.usage ?? {}; tok.in += u.input_tokens ?? 0; tok.out += u.output_tokens ?? 0; tok.read += u.cache_read_input_tokens ?? 0; tok.write += u.cache_creation_input_tokens ?? 0; }
			for (const b of blocks) if (b.type === "tool_use") open.set(b.id, { name: b.name, input: b.input, at: Date.parse(d.timestamp) });
		} else if (d.type === "user") for (const b of blocks) {
			if (b.type === "tool_result") {
				const c = open.get(b.tool_use_id); if (!c) continue;
				const text = typeof b.content === "string" ? b.content : (b.content ?? []).map((x: any) => x?.text ?? "").join("\n");
				if (hide?.test(text) || hide?.test(JSON.stringify(c.input ?? ""))) continue; // would give away an exam answer
				if (!/^(Bash|Read|Edit|MultiEdit|Write|Grep|Glob)$/.test(c.name)) continue; // only tools Pi also has
				const inp = c.name === "Read" ? { ...c.input, path: c.input?.file_path } : c.input;
				evs.push({ t: "call", tool: c.name === "MultiEdit" ? "edit" : c.name.toLowerCase(), input: inp, text, error: !!b.is_error, ms: Math.max(0, Date.parse(d.timestamp) - c.at) || 0 });
			} else if (b.type === "text" && !d.isMeta) {
				const t = String(b.text ?? ""); if (t.includes("[Request interrupted")) evs.push({ t: "abort" });
				else if (t.trim() && !t.trimStart().startsWith("<") && !hide?.test(t)) evs.push({ t: "user", text: t, steer: false });
			}
		}
	}
	if (!evs.some((e) => e.t === "call")) return undefined;
	return { id: path.basename(file, ".jsonl"), source: "claude", start, end, model, ...analyse(evs), turns, tokens: tok, cost: 0, seconds: 0, trimmed: 0, trials: {} };
}
export function importClaude(dir: string, id: string, o: { exclude: string[]; commits: string[]; repo?: string }): { kept: number; left: number } {
	const words: string[] = [];
	for (const c of o.commits) {
		words.push(c.slice(0, 8));
		if (o.repo) { try { const s = execFileSync("git", ["log", "-1", "--format=%s", c], { cwd: o.repo, encoding: "utf8" }).trim(); const t = s.replace(/\s*\(#\d+\)$/, ""); if (t.length > 12) words.push(t); const pr = /\(#(\d+)\)$/.exec(s)?.[1]; if (pr) words.push(`#${pr}`, `pull/${pr}`); } catch { /* */ } }
	}
	const hide = words.length ? new RegExp(words.map((w) => `${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${/^(#|pull\/)\d+$/.test(w) ? "(?!\\d)" : ""}`).join("|"), "i") : undefined;
	const out: string[] = []; let left = 0;
	for (const d of fs.readdirSync(dir).sort()) {
		const p = path.join(dir, d); if (!fs.statSync(p).isDirectory()) continue;
		for (const f of fs.readdirSync(p).filter((x) => x.endsWith(".jsonl")).sort()) {
			if (o.exclude.some((x) => f.startsWith(x))) { left++; continue; }
			const s = readClaude(path.join(p, f), hide); if (s) out.push(JSON.stringify(s)); else left++;
		}
	}
	const st = new Store(id); st.init(); write(path.join(st.logs, "claude.jsonl"), `${out.join("\n")}\n`);
	return { kept: out.length, left };
}
