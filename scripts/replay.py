#!/usr/bin/env python3
"""Estimate what recorded Pi sessions would have cost at other chat-shortening limits.

    python3 scripts/replay.py ~/.pi/agent/sessions/<project>/*.jsonl

Free: it only reads token counts from the session files and calls no model.
Sessions that were shortened are first put back to their unshortened size.
Assumes the agent would have taken the same steps either way, and says nothing about quality.
Prices are for Claude Opus 5.5, in dollars per million tokens. Change PRICE for another model.
"""
import argparse, json, os

PRICE = dict(input=4, output=20, read=0.2, write=5)
P = {k: v / 1e6 for k, v in PRICE.items()}
PREFIX = 5400         # system prompt and tools, still cached after a shortening
KEEP = 20000          # recent tokens Pi keeps
SUMMARY = 4000        # size of the summary in the chat
SUMMARY_OUT = 6000    # output tokens to write it
CHARS = 3.5           # characters per token


def size(message):
    """Rough characters a message adds to the text that gets summarised."""
    content, n = message.get("content"), 0
    if isinstance(content, str):
        return len(content)
    for b in content or []:
        if b.get("type") == "text":
            n += min(len(b["text"]), 2000) if message.get("role") == "toolResult" else len(b["text"])
        elif b.get("type") == "thinking":
            n += len(b.get("thinking", ""))
        elif b.get("type") == "toolCall":
            n += len(json.dumps(b.get("arguments", {})))
    return n


def load(path):
    """Return the model calls as if never shortened, the actual cost, and how often it was shortened."""
    calls, actual, shortened, chars, offset, before = [], 0, 0, 0, 0, None
    with open(path) as f:
        for line in f:
            e = json.loads(line)
            m = e.get("message") or {}
            u = m.get("usage")
            if e.get("type") == "compaction":
                shortened += 1
                before = e["tokensBefore"]
                actual += ((e.get("usage") or {}).get("cost") or {}).get("total", 0)
            elif m.get("role") == "assistant" and u and u["input"] + u["cacheRead"] + u["cacheWrite"] > 0:
                ctx = u["input"] + u["cacheRead"] + u["cacheWrite"]
                c = dict(input=u["input"], output=u["output"], read=u["cacheRead"], write=u["cacheWrite"], text=chars / CHARS)
                if before is not None:  # first call after a shortening: the whole chat would still be cached
                    offset += before - ctx
                    c["read"], c["write"], before = ctx + offset - c["input"], 0, None
                elif offset and c["read"] == 0 and c["write"] > 40000:  # cache expired: the whole chat is written again
                    c["write"] += offset
                else:
                    c["read"] += offset
                calls.append(c)
                actual += u["cost"]["total"]
            if m:
                chars += size(m)
    return calls, actual, shortened


def simulate(calls, limit, reread=0):
    """Cost and number of shortenings at a limit. reread: extra tokens read again after each one."""
    ctx = prev = cost = times = summarised = 0
    for k, c in enumerate(calls):
        real = c["input"] + c["read"] + c["write"]
        ctx = max(PREFIX, min(ctx + real - prev, real)) if k else real
        prev = real
        missed = k > 0 and c["read"] < 0.5 * real and c["write"] > 0.4 * real
        if ctx > limit:
            times += 1
            cost += (max(0, c["text"] - summarised) + SUMMARY) * P["input"] + SUMMARY_OUT * P["output"]
            summarised = max(0, c["text"] - KEEP / 3)
            ctx = PREFIX + SUMMARY + KEEP + reread
            read, write = PREFIX, ctx - PREFIX - c["input"]
        elif missed:
            read = min(c["read"], ctx)
            write = max(0, ctx - read - c["input"])
        else:
            write = min(c["write"], ctx)
            read = max(0, ctx - write - c["input"])
        cost += c["input"] * P["input"] + write * P["write"] + read * P["read"] + c["output"] * P["output"]
    return cost, times


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("files", nargs="+", help="Pi session files (.jsonl)")
    a.add_argument("--limits", default="100000,150000,200000,300000", help="limits to try, in tokens")
    a.add_argument("--reread", default="0,30000,60000", help="tokens read again after each shortening")
    o = a.parse_args()
    limits, rereads = ([int(x) for x in s.split(",")] for s in (o.limits, o.reread))
    if min(limits) <= PREFIX + SUMMARY + KEEP + max(rereads):
        print("note: a limit this close to what is left after a shortening makes it fire over and over\n")

    sessions = [(os.path.basename(f)[:16], *load(f)) for f in o.files]
    print(f"{'session':18}{'actual':>9}{'never shortened':>17}{'shortened':>11}")
    for name, calls, actual, n in sessions:
        print(f"{name:18}{actual:9.2f}{simulate(calls, float('inf'))[0]:17.2f}{n:11d}")
    never = sum(simulate(s[1], float("inf"))[0] for s in sessions)
    print(f"{'total':18}{sum(s[2] for s in sessions):9.2f}{never:17.2f}{sum(s[3] for s in sessions):11d}\n")
    print("If every session were shortened at a limit: total cost (times it fires)")
    print(f"{'limit':>9}" + "".join(f"{f'reread {r}':>18}" for r in rereads))
    for limit in limits:
        cells = []
        for r in rereads:
            got = [simulate(s[1], limit, r) for s in sessions]
            cells.append(f"{sum(g[0] for g in got):.2f} ({sum(g[1] for g in got)})")
        print(f"{limit:9d}" + "".join(f"{c:>18}" for c in cells))


if __name__ == "__main__":
    main()
