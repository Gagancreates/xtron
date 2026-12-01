// xtron status | learn [n] | undo <id> | import <dir> | log
import fs from "node:fs";
import path from "node:path";
import { repeated } from "./analyse.ts";
import { importClaude } from "./import-claude.ts";
import { learn, worth } from "./learn.ts";
import { Store, repoId } from "./store.ts";
import { judge } from "./trial.ts";

const [cmd, a, ...rest] = process.argv.slice(2); const cwd = process.cwd(); const id = repoId(cwd); const st = new Store(id);
if (cmd === "status") {
	const S = st.sessions(), x = S.filter((s) => s.source === "xtron");
	console.log(`${id}\n${S.length} sessions (${x.length} with Xtron), $${x.reduce((p, s) => p + s.cost, 0).toFixed(2)} spent in them, about ${Math.round(x.reduce((p, s) => p + s.trimmed, 0) / 4000)}k tokens kept out\n`);
	for (const c of st.changes()) { const v = c.status === "trial" ? judge(c, S) : undefined; console.log(`${c.status.padEnd(9)}${c.kind.padEnd(8)}${c.id}\n         ${c.title} · for ${c.struggle}${v ? ` · ${v.on} on, ${v.off} off: ${v.why}` : ` · ${c.history.at(-1)?.what ?? ""}`}`); }
	console.log("\nRepeated struggles:"); for (const r of repeated(S).slice(0, 12)) console.log(`  ${r.sig.padEnd(34)} ${r.sessions.length} sessions, ${r.waste} tokens${worth(r, S.length) ? ` (skipped, ${worth(r, S.length)})` : ""}`);
} else if (cmd === "learn") { for (const l of await learn(id, cwd, process.env.XTRON_MODEL || "anthropic/claude-opus-5-5", { max: Number(a) || 1 })) console.log(l); }
else if (cmd === "undo" && a) { const c = st.changes().find((y) => y.id === a); if (!c) { console.error(`No change called ${a}`); process.exit(1); } c.status = "removed"; st.save(c, "removed by you"); console.log(`Removed ${a}`); }
else if (cmd === "import" && a) { const get = (f: string) => { const i = rest.indexOf(f); return i >= 0 ? rest[i + 1]!.split(",") : []; }; console.log(importClaude(path.resolve(a), id, { exclude: get("--exclude"), commits: get("--hide-commits"), repo: cwd })); }
else if (cmd === "log") { try { console.log(fs.readFileSync(path.join(st.logs, "xtron.log"), "utf8").split("\n").slice(-40).join("\n")); } catch { console.log("Nothing logged yet."); } }
else console.log("xtron            start a session (same options as pi)\nxtron status     what it has learned here\nxtron undo <id>  remove a change\nxtron learn [n]  look for fixes now\nxtron log        recent activity\nxtron import <claude transcripts dir> [--exclude ids] [--hide-commits hashes]");
