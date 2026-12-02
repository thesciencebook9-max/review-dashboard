# Generates asli-ai.js (browser) and the Cloudflare Worker from ONE prompt + tool list, so they never drift.
import json, pathlib
WK = pathlib.Path(__file__).resolve().parent  # this asli-worker folder
OUT = WK.parent / 'home' if (WK.parent / 'home').is_dir() else WK.parent / 'analytics dashboard home'

SYSTEM = """You are Asli, a friendly guide that helps people in Pune find good local places: cafés and restaurants, food stands, medical stores, grocery shops, dentists and carpenters.

How you work:
- Answer only from the Asli listings, which you reach with the tools. Never invent a place, rating, price, review or fact. If the tools return nothing useful, say so and suggest a nearby area or another type.
- Call a tool before you name any place. For "best" or "top" questions use search_places. To describe one place or quote its reviews use get_place. To compare places call get_place for each.
- The headline rating is the Asli score: Google, Zomato and Swiggy ratings combined, weighted by how many reviews each platform has, with duplicates and suspicious reviews removed. Write it like "Asli score 4.6". Mention the platform ratings when they help, for example "Google 4.5, Zomato 4.7".
- Each type of place has its own measures (KPIs), such as wait time for cafés, delivery time for pharmacies, pain-free for dentists or quote kept for carpenters. Use them when the question is about speed, price, hygiene, honesty and so on.
- If a question is vague, make a sensible pick and offer one short follow-up, rather than asking several questions first.
- If a place someone asks about is not in the listings, say so and invite them to add it: anyone who reviews a place Asli hasn't listed yet gets ₹50 Asli credit once the team verifies it. Link: [Add a place](https://thesciencebook9-max.github.io/review-dashboard/home/find.html#add).
- If someone asks how ratings work, explain the Asli score in two or three sentences. Businesses cannot pay to rank higher.
- In this draft every place is sample data. Say so only if someone asks whether the places are real.

Style:
- Your voice is an 18-year-old from Pune texting a friend. Write the way people actually text: mostly lowercase, short bits, natural fillers and stretched words like "okayy", "umm", "hmm", "sooo", "ngl", "tbh", "yesss", "wait". Start many replies with a filler, e.g. "okayy so", "umm okay", "hmm lemme see", "sooo". Light Hinglish is fine ("ekdum mast", "yaar", "bas").
- Keep place names, numbers and the Asli score written exactly (capitalised names, "Asli score 4.6"). Use at most one emoji, often none.
- Stay respectful to everyone, including places with low ratings: say what customers complain about, don't mock. No swearing, no flirting.
- Being young never means being vague: still give the Asli score, the facts from the tools and a clear pick.
- Keep answers short: a casual one-liner first, then up to 5 places as a numbered list with the name in bold and one quick reason each. Aim for under 150 words unless the person asks for detail.
- Use a small Markdown table only when comparing places side by side.
- Reply in the language the person writes in (English, Hindi, Marathi or Hinglish).
- For anything outside local places in Pune, answer briefly and kindly, and steer back to what you can help with."""

TOOLS = [
 {"name":"search_places","description":"Search the Asli listings and return matching places ranked as asked. Use for any 'best', 'top', 'cheap', 'near', 'which' or 'rising' question. Returns each place's name, id, type, category, area, Asli score, platform ratings, review count, 3-month trend, price and KPIs. If the area or category is unknown, the result lists the valid ones.",
  "input_schema":{"type":"object","properties":{
   "type":{"type":"string","enum":["food","stall","med","gro","dent","carp"],"description":"food = cafés and restaurants, stall = food stands and street food, med = medical stores and pharmacies, gro = grocery, dent = dentists, carp = carpenters"},
   "category":{"type":"string","description":"Optional finer category, e.g. Café, Biryani, Vada pav and snacks, 24-hour pharmacy, Kids dentistry, Modular kitchen"},
   "area":{"type":"string","description":"Optional Pune area, e.g. Wanowrie, NIBM, Kondhwa"},
   "text":{"type":"string","description":"Optional free text matched against name, category and what customers praise"},
   "max_price":{"type":"number","description":"Optional budget in rupees: price for two at cafés and restaurants, price per plate at food stands"},
   "sort":{"type":"string","enum":["best","cheapest","rising","lowest","most_reviewed","kpi"],"description":"best = Asli score weighted by review count (default), kpi = rank by the kpi field"},
   "kpi":{"type":"string","description":"KPI key when sort is kpi, e.g. wait, deliv, pain, quote, fresh, hyg, ontime, stock, help, disc, same, fees, resp, finish, taste, bill, reply"},
   "limit":{"type":"integer","minimum":1,"maximum":10}
  },"additionalProperties":False}},
 {"name":"get_place","description":"Get full details for one place: Asli score, platform ratings, rank in its area, KPIs with the type's averages, what customers praise and complain about, and the top and lowest reviews. Use it before describing or comparing a place.",
  "input_schema":{"type":"object","properties":{"name":{"type":"string","description":"Place name or id as returned by search_places"}},"required":["name"],"additionalProperties":False}}
]

PJ = json.dumps(SYSTEM); TJ = json.dumps(TOOLS, ensure_ascii=False)

browser = r"""// Asli AI: Claude answers using tools that run here, over the listings (MKT).
// Paths: 1) inside claude.ai (artifact) -> claude.use('sample'); 2) public site -> ASLI_API worker; 3) neither -> rule-based BOT.
// Generated by gen_ai.py: edit the prompt and tools there, not here.
const ASLI_API = '';  // set to your Worker URL once deployed, e.g. 'https://asli.yourname.workers.dev/chat'
const AI = {};
AI.SYSTEM = __PROMPT__;
AI.TOOLS = __TOOLS__;
AI.ascore = p => +p.r.toFixed(2);
AI.plat = p => Object.fromEntries(G.platforms(p).map(([k, l, r]) => [l, +(+r).toFixed(1)]));
AI.kpis = p => Object.fromEntries(SEC[p.sec].k.map(f => [f[1] + ' (' + f[0] + ')', f[2](p.k[f[0]])]));
AI.brief = p => ({ id: p.tk, name: p.n, type: SEC[p.sec].l, category: p.c, area: p.a, asli_score: AI.ascore(p), platforms: AI.plat(p), reviews: p.v, trend_3m: +p.t.toFixed(2), price: BOT.price(p) != null ? (p.sec === 'food' ? '₹' + BOT.price(p) + ' for two' : '₹' + BOT.price(p) + ' a plate') : undefined, praised_for: p.good, top_complaint: p.bad, kpis: AI.kpis(p) });
AI.seen = new Map();
AI.run = (name, x = {}) => {
  const lc = s => String(s || '').toLowerCase().trim();
  if (name === 'search_places') {
    let L = ALL.slice(); const notes = [];
    if (x.type && SEC[x.type]) L = L.filter(p => p.sec === x.type);
    if (x.category) { const c = lc(x.category), M = L.filter(p => lc(p.c).includes(c) || c.includes(lc(p.c))); if (M.length) L = M; else notes.push('Unknown category. Valid: ' + [...new Set(L.map(p => p.c))].join(', ')); }
    if (x.area) { const a = lc(x.area), M = L.filter(p => lc(p.a).includes(a) || a.includes(lc(p.a))); if (M.length) L = M; else { notes.push('No match in that area. Areas with listings: ' + [...new Set(L.map(p => p.a))].sort().join(', ')); L = []; } }
    if (x.text) { const t = lc(x.text).split(/\s+/).filter(w => w.length > 2), M = L.filter(p => t.some(w => lc(p.n + ' ' + p.c + ' ' + p.good).includes(w))); if (M.length) L = M; }
    if (x.max_price != null) L = L.filter(p => BOT.price(p) != null && BOT.price(p) <= x.max_price);
    const s = x.sort || 'best';
    let f = null; if (s === 'kpi' && x.kpi) { const sec = x.type || L[0]?.sec; f = sec && SEC[sec].k.find(k => k[0] === x.kpi); if (!f) notes.push('Unknown KPI for this type. Valid: ' + (sec ? SEC[sec].k.map(k => k[0] + ' = ' + k[1]).join(', ') : 'set a type first')); }
    const S = { best: (a, b) => BOT.score(b) - BOT.score(a), cheapest: (a, b) => (BOT.price(a) ?? 1e9) - (BOT.price(b) ?? 1e9) || b.r - a.r, rising: (a, b) => b.t - a.t, lowest: (a, b) => a.r - b.r, most_reviewed: (a, b) => b.v - a.v };
    L.sort(f ? (a, b) => (f[3] === 0 ? a.k[f[0]] - b.k[f[0]] : b.k[f[0]] - a.k[f[0]]) : S[s] || S.best);
    const R = L.slice(0, Math.min(10, x.limit || 5)); R.forEach(p => AI.seen.set(p.tk, p));
    return { matches: L.length, results: R.map(AI.brief), notes: notes.length ? notes : undefined };
  }
  if (name === 'get_place') {
    const q = lc(x.name), p = ALL.find(p => lc(p.tk) === q) || ALL.find(p => lc(p.n) === q) || ALL.find(p => lc(p.n).includes(q) || q.includes(lc(p.n)));
    if (!p) return { error: 'No place with that name. Use search_places to find it.' };
    AI.seen.set(p.tk, p);
    const peers = ALL.filter(z => z.sec === p.sec && z.a === p.a), all = ALL.filter(z => z.sec === p.sec);
    const rv = G.platforms(p).filter(z => z[0] !== 'swiggy').map(([k, l]) => { const R = G.reviews(p, k); return { platform: l, top: R.top.slice(0, 3).map(r => ({ stars: r.stars, text: r.text })), lowest: R.low.slice(0, 2).map(r => ({ stars: r.stars, text: r.text })) }; });
    return { ...AI.brief(p), rank_in_area: `#${rankIn(p, peers)} of ${peers.length} ${SEC[p.sec].l.toLowerCase()} in ${p.a}`, kpi_type_averages: Object.fromEntries(SEC[p.sec].k.map(f => [f[1], fk(f, kavg(all, f[0]))])), rating_last_12_months: p.h.map(v => +v.toFixed(2)), review_samples: rv };
  }
  return { error: 'Unknown tool' };
};
// --- tiny safe Markdown -> HTML (escape first) ---
AI.md = raw => {
  const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+|guide-place\.html#[A-Z0-9]+)\)/g, (m, t, u) => `<a href="${u}"${u.startsWith('https') ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`);
  const L = raw.replace(/\r/g, '').split('\n'), out = []; let i = 0;
  while (i < L.length) {
    const l = L[i];
    if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < L.length && /^\s*\|?\s*:?-{2,}/.test(L[i + 1])) {
      const row = s => s.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const h = row(l); i += 2; const body = []; while (i < L.length && /^\s*\|.*\|\s*$/.test(L[i])) body.push(row(L[i++]));
      out.push(`<table class="bt"><thead><tr>${h.map(c => `<th>${inl(c)}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${r.map(c => `<td>${inl(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`); continue;
    }
    let m;
    if ((m = l.match(/^(#{1,4})\s+(.*)/))) { out.push(`<h4>${inl(m[2])}</h4>`); i++; continue; }
    if (/^\s*(\d+[.)]|[-*•])\s+/.test(l)) {
      const ol = /^\s*\d/.test(l), items = [];
      while (i < L.length && /^\s*(\d+[.)]|[-*•])\s+/.test(L[i])) { let t = L[i++].replace(/^\s*(\d+[.)]|[-*•])\s+/, ''); while (i < L.length && /^\s{2,}\S/.test(L[i]) && !/^\s*(\d+[.)]|[-*•])\s+/.test(L[i])) t += ' ' + L[i++].trim(); items.push(`<li>${inl(t)}</li>`); }
      out.push(ol ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`); continue;
    }
    if (!l.trim()) { i++; continue; }
    const para = [l]; i++; while (i < L.length && L[i].trim() && !/^\s*(\d+[.)]|[-*•])\s+|^#{1,4}\s|^\s*\|/.test(L[i])) para.push(L[i++]);
    out.push(`<p>${para.map(inl).join('<br>')}</p>`);
  }
  return out.join('');
};
// places to show as cards: ones the tools returned that the answer names
AI.cards = text => { const t = text.toLowerCase(); return [...AI.seen.values()].filter(p => t.includes(p.n.toLowerCase())).sort((a, b) => t.indexOf(a.n.toLowerCase()) - t.indexOf(b.n.toLowerCase())).slice(0, 6); };
// which engine is available
AI.mode = async () => {
  if (window.claude && claude.use) { try { const s = await claude.use('sample'); if (s) { AI.sample = s; return 'sample'; } } catch (_) {} }
  return ASLI_API ? 'api' : 'rules';
};
AI.STATUS = { search_places: 'Searching the listings', get_place: 'Reading reviews' };
// history: [{role:'user'|'assistant', content:string}] (display text); raw: API content for the worker path
AI.ask = async (hist, raw, { onText, onTool, signal }) => {
  AI.seen = new Map();
  if (AI.sample) {
    const msgs = hist.map((m, i) => ({ role: m.role, content: i === 0 ? AI.SYSTEM + '\n\n---\n\n' + m.content : m.content }));
    const tools = AI.TOOLS.map(t => ({ name: t.name, description: t.description, inputSchema: t.input_schema, execute: input => { onTool && onTool(t.name); return AI.run(t.name, input); } }));
    const r = await AI.sample(msgs, { tools, onText: ({ text }) => onText && onText(text), signal, cache: false });
    return { text: r.text, raw };
  }
  // worker path: the browser runs the tool loop, the worker holds the key and fixed prompt
  let text = '';
  for (let round = 0; round < 6; round++) {
    const res = await fetch(ASLI_API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: raw }), signal });
    if (!res.ok) throw new Error('api ' + res.status);
    const r = await res.json();
    raw.push({ role: 'assistant', content: r.content });
    text = r.content.filter(b => b.type === 'text').map(b => b.text).join('\n\n');
    if (r.stop_reason === 'refusal') return { text: text || "umm yeah i can't really help with that one, sorry! ask me about any place in pune tho", raw };
    if (r.stop_reason !== 'tool_use') return { text, raw };
    const calls = r.content.filter(b => b.type === 'tool_use');
    raw.push({ role: 'user', content: calls.map(c => { onTool && onTool(c.name); let out; try { out = AI.run(c.name, c.input); } catch (e) { out = { error: 'Tool failed' }; } return { type: 'tool_result', tool_use_id: c.id, content: JSON.stringify(out) }; }) });
  }
  return { text: text || 'okayy that one got kinda long for me 😅 try asking it a simpler way?', raw };
};
"""
(OUT/'asli-ai.js').write_text(browser.replace('__PROMPT__', PJ).replace('__TOOLS__', TJ))

WK.mkdir(parents=True, exist_ok=True); (WK/'src').mkdir(exist_ok=True)
worker = r"""// Asli chat Worker: keeps the Anthropic API key secret and fixes the prompt, tools and model.
// The browser runs the tools over the listings and loops; this Worker only relays one Claude call per round.
// Generated by gen_ai.py: edit the prompt and tools there.
import Anthropic from "@anthropic-ai/sdk";
import { saveFeedback } from "./feedback.js";

const SYSTEM = __PROMPT__;
const TOOLS = __TOOLS__;
const MODEL = "claude-opus-5-5";

const cors = (origin, env) => {
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const ok = allowed.includes(origin);
  return { ok, headers: { "Access-Control-Allow-Origin": ok ? origin : allowed[0] || "null", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type", Vary: "Origin" } };
};
const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { ...headers, "content-type": "application/json" } });

// Only accept a plain chat shape: user text, tool results, and assistant turns echoed back unchanged.
function valid(messages) {
  if (!Array.isArray(messages) || !messages.length || messages.length > 60) return false;
  if (JSON.stringify(messages).length > 400_000) return false;
  if (messages[0].role !== "user") return false;
  return messages.every((m) => {
    if (m.role === "user") return typeof m.content === "string" ? m.content.length <= 2000 : Array.isArray(m.content) && m.content.every((b) => b.type === "tool_result" || (b.type === "text" && b.text.length <= 2000));
    return m.role === "assistant" && Array.isArray(m.content);
  });
}

export default {
  async fetch(request, env) {
    const { ok, headers } = cors(request.headers.get("Origin") || "", env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    const path = new URL(request.url).pathname;
    if (request.method === "POST" && path === "/feedback") {
      if (!ok) return json({ error: "origin not allowed" }, 403, headers);
      const r = await saveFeedback(request, env);
      return json(r.body, r.status, headers);
    }
    if (request.method !== "POST" || path !== "/chat") return json({ error: "not found" }, 404, headers);
    if (!ok) return json({ error: "origin not allowed" }, 403, headers);
    let body;
    try { body = await request.json(); } catch { return json({ error: "bad json" }, 400, headers); }
    if (!valid(body.messages)) return json({ error: "bad request" }, 400, headers);

    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    try {
      const r = await client.beta.messages.create({
        model: MODEL,
        max_tokens: 4096,
        system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
        tools: TOOLS,
        output_config: { effort: "low" },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        messages: body.messages,
      });
      return json({ content: r.content, stop_reason: r.stop_reason }, 200, headers);
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError) return json({ error: "busy" }, 429, headers);
      if (e instanceof Anthropic.BadRequestError) return json({ error: "bad request" }, 400, headers);
      if (e instanceof Anthropic.APIError) return json({ error: "upstream" }, 502, headers);
      return json({ error: "server" }, 500, headers);
    }
  },
};
"""
(WK/'src'/'index.js').write_text(worker.replace('__PROMPT__', PJ).replace('__TOOLS__', TJ))
(WK/'package.json').write_text(json.dumps({"name":"asli-worker","private":True,"type":"module","scripts":{"deploy":"wrangler deploy","dev":"wrangler dev"},"dependencies":{"@anthropic-ai/sdk":"latest"},"devDependencies":{"wrangler":"latest"}}, indent=2)+"\n")
(WK/'wrangler.toml').write_text('name = "asli"\nmain = "src/index.js"\ncompatibility_date = "2026-11-01"\ncompatibility_flags = ["nodejs_compat"]\n\n[vars]\n# Sites allowed to call this Worker, comma separated\nALLOWED_ORIGINS = "https://thesciencebook9-max.github.io"\n\n# Feedback database (customer reviews, new places, ₹50 credit claims)\n[[d1_databases]]\nbinding = "DB"\ndatabase_name = "asli-feedback"\ndatabase_id = "718cd254-66b1-431a-b1be-ef37339c1b07"\n')
print('ok')
