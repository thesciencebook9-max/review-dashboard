# Asli chat server (Cloudflare Worker)

This tiny server lets the public Asli page talk to Claude without showing your API key to visitors.

- The page (find.html) runs the two lookup tools over the listings in the visitor's browser.
- This Worker holds the key, fixes Asli's instructions, tools and model (`claude-opus-5-5`, low effort), and relays one Claude call per step.
- It only accepts requests from the sites listed in `ALLOWED_ORIGINS`, and rejects long or odd messages.

## What you need

1. An Anthropic API key from https://platform.claude.com (Settings, API keys). Add a little credit and set a monthly spend limit.
2. A free Cloudflare account (https://dash.cloudflare.com/sign-up).
3. Node.js on your computer.

## Deploy (about 10 minutes)

```bash
cd asli-worker
npm install
npx wrangler login                        # opens Cloudflare in the browser
npx wrangler secret put ANTHROPIC_API_KEY # paste the key when asked; it is stored by Cloudflare, not in code
npx wrangler deploy                       # prints a URL like https://asli.<you>.workers.dev
```

Then open `home/asli-ai.js` and set:

```js
const ASLI_API = 'https://asli.<you>.workers.dev/chat';
```

Push that change. The Asli page on GitHub Pages now answers with Claude. If the Worker is down or busy, it falls back to quick answers from the listings.

## Change the allowed site

Edit `ALLOWED_ORIGINS` in `wrangler.toml` (comma separated, for example your own domain later) and run `npx wrangler deploy` again.

## Cost

Each question is usually 2 to 3 short Claude calls. With `claude-opus-5-5` at low effort, expect roughly ₹3 to ₹8 per question (my estimate; check your usage page after a few days). Switching `MODEL` in `src/index.js` to `claude-haiku-5-5` cuts that to well under ₹1 per question, with simpler answers.

Edit the instructions and tools in `gen_ai.py` (in this folder) and run `python3 gen_ai.py`, not by hand, so the page and the Worker stay identical.
