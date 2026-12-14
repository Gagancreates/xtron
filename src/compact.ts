// Shorten long chats early. Every step re-reads the whole chat, and Pi by itself waits until the model's window is nearly full (about 984k tokens on Opus 5.5).
// Pi has no per-run setting for this, so this raises the free space Pi asks for. Pi still does the shortening, and ~/.pi settings are not touched.
export const COMPACT_AT = 200_000;
export function compactAt(v = process.env.XTRON_COMPACT_AT): number { if (v === undefined || v === "") return COMPACT_AT; const n = Number(v); return Number.isSafeInteger(n) && n >= 0 && (n === 0 || n >= 50_000) ? n : COMPACT_AT; }
export const reserve = (own: number, window: number | undefined, at: number) => (at > 0 && window ? Math.max(own, window - at) : own);
const DONE = Symbol.for("xtron.compactAt");
export function patch(SM: any, at: number): boolean {
	const p = SM?.prototype; if (typeof p?.getCompactionReserveTokens !== "function") return false;
	if (p[DONE]) return true;
	const own = p.getCompactionReserveTokens;
	p.getCompactionReserveTokens = function (model: any) { return reserve(own.call(this, model), model?.contextWindow, at); };
	p[DONE] = true; return true;
}
