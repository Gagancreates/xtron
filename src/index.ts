// Xtron: the Pi extension. Loads what was learned for this repo, saves tokens, and watches the session.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { type Ev, analyse } from "./analyse.ts";
import { compactAt, patch } from "./compact.ts";
import { backup, runScript } from "./sandbox.ts";
import { type Change, FROZEN, HOME, type Session, Store, repoId } from "./store.ts";
import { assign, settle } from "./trial.ts";
import { LIMITS, saveFull, sections, trim } from "./trim.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const root = (cwd: string) => { let d = cwd; while (d !== path.dirname(d)) { if (fs.existsSync(path.join(d, ".git"))) return d; d = path.dirname(d); } return cwd; };

export default async function xtron(pi: any) {
	if (process.env.XTRON_OFF === "1") return;
	const at = compactAt(); let early = false, compactions = 0;
	if (at > 0) try { early = patch((await import("@earendil-works/pi-coding-agent")).SettingsManager, at); } catch { /* logged at session start */ }
	let store: Store, cwd = process.cwd(), ready = false, started = "", evs: Ev[] = [], live: Change[] = [], trials: Session["trials"] = {};
	let turns = 0, cost = 0, trimmed = 0, n = 0, model = "", saved = false, outDir = "";
	let tok = { in: 0, out: 0, read: 0, write: 0 };
	const starts = new Map<string, number>();
	const guard = <A extends any[], R>(f: (...a: A) => R) => async (...a: A): Promise<Awaited<R> | undefined> => { try { return await f(...a); } catch (e: any) { try { store?.log(`error: ${e?.stack ?? e}`); } catch { /* */ } return undefined; } };
	const text = (c: any) => (Array.isArray(c) ? c.filter((b: any) => b?.type === "text").map((b: any) => b.text).join("\n") : typeof c === "string" ? c : "");

	// --- cost saver: read sections, not whole files ---
	pi.registerTool({
		name: "doc_section", label: "Doc section",
		description: "Read only the parts of a long markdown file that match. query: words to look for, a heading, or a line number from an outline.",
		promptSnippet: "Read matching sections of a markdown file",
		promptGuidelines: ["Use doc_section instead of printing a long markdown file."],
		parameters: { type: "object", properties: { path: { type: "string" }, query: { type: "string" } }, required: ["path", "query"] },
		async execute(_id: string, p: any, _s: any, _u: any, ctx: any) {
			const f = path.resolve(ctx.cwd, p.path); const t = fs.readFileSync(f, "utf8");
			return { content: [{ type: "text", text: t.length < 4000 ? t : sections(t, p.query) }], details: undefined };
		},
	});

	pi.on("session_start", guard((_e: any, ctx: any) => {
		cwd = ctx.cwd; store = new Store(repoId(cwd)); ready = true; saved = false; started = new Date().toISOString(); evs = []; turns = 0; cost = 0; trimmed = 0; compactions = 0; n = 0; tok = { in: 0, out: 0, read: 0, write: 0 };
		model = ctx.model ? `${ctx.model.provider}/${ctx.model.id}` : "";
		outDir = path.join(os.tmpdir(), `xtron-out-${process.getuid?.() ?? 0}`, ctx.sessionManager?.getSessionId?.() ?? String(process.pid));
		if (at > 0 && !early) store.log("early shortening of long chats is off: this Pi version does not support it");
		const all = store.changes();
		trials = FROZEN ? {} : assign(all);
		const everything = process.env.XTRON_TRIALS === "on"; // eval option: also load changes still on trial
		live = all.filter((c) => c.status === "kept" || (c.status === "trial" && (everything || trials[c.id] === "on")));
		for (const c of all) if (c.status === "kept") trials[c.id] = "on";
		for (const c of live) if (c.tool) addTool(c);
		if (ctx.hasUI) ctx.ui.setStatus("xtron", `xtron: ${live.length} learned${Object.keys(trials).length > live.length ? ", trials running" : ""}`);
	}));

	function addTool(c: Change) {
		const t = c.tool!; const props: any = {}; for (const p of t.params) props[p.name] = { type: "string", description: p.description };
		pi.registerTool({
			name: t.name, label: t.name, description: t.description, promptSnippet: t.description.slice(0, 100),
			parameters: { type: "object", properties: props, required: t.params.filter((p) => p.required).map((p) => p.name) },
			async execute(_id: string, a: any, signal: AbortSignal, _u: any, ctx: any) {
				const r0 = root(ctx.cwd); if (!t.readonly) backup(r0, store.id);
				const env: Record<string, string> = {}; for (const p of t.params) if (a?.[p.name] != null) env[`ARG_${p.name.toUpperCase()}`] = String(a[p.name]);
				const r = await runScript(t.script, env, r0, { readonly: t.readonly, timeout: 600_000, signal });
				if (r.code === 126 || r.code === 127) { c.status = "removed"; store.save(c, `removed: could not run (${r.out.slice(0, 120)})`); }
				return { content: [{ type: "text", text: `${r.out.trim().slice(-20000) || "(no output)"}${r.timedOut ? "\n[timed out after 10 minutes]" : ""}\n[exit ${r.code}]` }], details: undefined, isError: r.code !== 0 };
			},
		});
	}

	pi.on("before_agent_start", guard((e: any) => {
		if (!ready) return;
		const notes = live.filter((c) => c.note).map((c) => `- ${c.note}`);
		const b = ["- Each call re-reads the whole conversation: combine related searches, reads and edits into one call when you can.", "- Do not print a file or output again that is already above."];
		e.systemPromptOptions.sections.xtron = [...b, ...(notes.length ? ["Learned about this repository:", ...notes] : [])].join("\n").slice(0, 6000);
	}));

	pi.on("tool_call", guard((e: any) => {
		if (!ready || e.toolName !== "bash") return;
		const cmd = String(e.input?.command ?? "");
		for (const c of live) if (c.hook?.action === "block" && new RegExp(c.hook.match).test(cmd)) return { block: true, reason: `${c.hook.text} (learned: ${c.title})` };
	}));
	pi.on("tool_execution_start", guard((e: any) => { starts.set(e.toolCallId, Date.now()); }));
	pi.on("tool_result", guard((e: any) => {
		if (!ready) return;
		const t = text(e.content); const raw = t.length;
		let out = t; const lim = { ...LIMITS };
		for (const c of live) { const s = c.setting; if (s?.key === "doc" || s?.key === "log" || s?.key === "any") lim[s.key] = Math.max(1500, Math.min(60000, s.value)); }
		const onlyText = Array.isArray(e.content) && e.content.every((b: any) => b?.type === "text");
		if (onlyText && !String(e.input?.command ?? "").includes(outDir)) {
			if (e.toolName === "bash") for (const c of live) if (c.hook?.action === "trim" && out.length > (c.hook.max ?? 4000) && new RegExp(c.hook.match).test(String(e.input?.command ?? ""))) { const m = Math.max(1000, c.hook.max ?? 4000); const f = saveFull(outDir, `${++n}.txt`, t); out = `${out.slice(0, m * 0.3)}\n[xtron: middle left out, full output: ${f}]\n${out.slice(-m * 0.7)}`; }
			if (out === t) { const r = trim(e.toolName, e.input, t, path.join(outDir, `${n + 1}.txt`), lim); if (r !== undefined) { saveFull(outDir, `${++n}.txt`, t); out = r; } }
			if (e.toolName === "bash") for (const c of live) if (c.hook?.action === "hint" && e.isError && new RegExp(c.hook.match).test(String(e.input?.command ?? ""))) out += `\n[xtron: ${c.hook.text}]`;
		}
		const t0 = starts.get(e.toolCallId); starts.delete(e.toolCallId);
		evs.push({ t: "call", tool: e.toolName, input: e.input, text: out, error: !!e.isError, ms: t0 ? Date.now() - t0 : 0 });
		if (out !== t) { trimmed += Math.max(0, raw - out.length); return { content: [{ type: "text", text: out }] }; }
	}));
	pi.on("input", guard((e: any) => { if (e.source !== "extension") evs.push({ t: "user", text: String(e.text ?? ""), steer: e.streamingBehavior === "steer" }); return { action: "continue" }; }));
	pi.on("agent_settled", guard((e: any) => { if (e.aborted) evs.push({ t: "abort" }); }));
	pi.on("message_end", guard((e: any) => {
		const m = e.message; if (m?.role !== "assistant") return; turns++;
		const u = m.usage ?? {}; tok.in += u.input ?? 0; tok.out += u.output ?? 0; tok.read += u.cacheRead ?? 0; tok.write += u.cacheWrite ?? 0; cost += u.cost?.total ?? 0;
		if (m.provider && m.model) model = `${m.provider}/${m.model}`;
	}));

	pi.on("session_compact", guard((e: any) => {
		if (!ready) return; compactions++;
		const u = e.compactionEntry?.usage ?? {}; tok.in += u.input ?? 0; tok.out += u.output ?? 0; tok.read += u.cacheRead ?? 0; tok.write += u.cacheWrite ?? 0; cost += u.cost?.total ?? 0;
		store.log(`chat shortened (${e.reason}) at ${Math.round((e.compactionEntry?.tokensBefore ?? 0) / 1000)}k tokens`);
	}));
	pi.on("session_compact_failed", guard((e: any) => { if (ready) store.log(`chat shortening failed (${e.reason}): ${e.aborted ? "stopped" : e.errorMessage ?? "unknown"}`); }));

	pi.on("session_shutdown", guard((_e: any, ctx: any) => {
		if (!ready || saved) return; saved = true;
		try { fs.rmSync(outDir, { recursive: true, force: true }); } catch { /* */ }
		if (FROZEN || turns === 0) return;
		const a = analyse(evs);
		const s: Session = { id: `${ctx?.sessionManager?.getSessionId?.() ?? "s"}-${started}`, source: "xtron", start: started, end: new Date().toISOString(), model, ...a, turns, tokens: tok, cost, seconds: Math.round((Date.now() - Date.parse(started)) / 1000), trimmed, compactions, trials };
		store.addSession(s); settle(store, s, model);
		if (process.env.XTRON_NO_LEARN !== "1") spawn(process.execPath, [path.join(HERE, "learn.ts"), store.id, root(cwd), model], { detached: true, stdio: "ignore", env: process.env, cwd: os.homedir() }).unref();
	}));

	pi.registerCommand("xtron", {
		description: "What Xtron has learned here (/xtron undo <id> removes a change)",
		handler: async (args: string, ctx: any) => {
			const [c, id] = args.trim().split(/\s+/);
			if (c === "undo" && id) { const x = store.changes().find((y) => y.id === id); if (!x) return ctx.ui.notify(`No change called ${id}`, "error"); x.status = "removed"; store.save(x, "removed by you"); return ctx.ui.notify(`Removed ${id}. It stops from your next session.`, "info"); }
			const L = store.changes().map((x) => `${x.status.padEnd(8)} ${x.id}  ${x.title}${x.status === "trial" ? ` (${x.on.length} on, ${x.off.length} off)` : ""}`);
			ctx.ui.notify([`${store.id}: ${store.sessions().length} sessions logged, about ${Math.round(trimmed / 4000)}k tokens kept out this session`, ...(L.length ? L : ["Nothing learned yet."]), `Data: ${path.join(HOME, "repos", store.id)}`].join("\n"), "info");
		},
	});
}
