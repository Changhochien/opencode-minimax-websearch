# opencode-minimax-websearch

OpenCode plugin that adds two tools backed by the MiniMax Token Plan API:

- `web_search` — search the web for up-to-date information
- `image_understanding` — describe or analyze an image (URL, local file, or `@path`)

Zero npm runtime dependencies. Pure Node built-ins.

## Install

```bash
git clone https://github.com/Changhochien/opencode-minimax-websearch ~/.config/opencode/plugins/minimax
```

Or symlink:

```bash
git clone https://github.com/Changhochien/opencode-minimax-websearch /tmp/opencode-minimax-websearch
ln -s /tmp/opencode-minimax-websearch ~/.config/opencode/plugins/minimax
```

OpenCode auto-loads any `.ts`/`.js` file under `~/.config/opencode/plugins/`.

## Configuration

Add a `minimax` block to your `opencode.json` (project or `~/.config/opencode/opencode.json`):

```json
{
  "minimax": {
    "apiKey": "sk-xxxxxxxxxxxx",
    "host": "https://api.minimax.io"
  }
}
```

- `apiKey` — required. Get one at https://platform.minimax.io/subscribe/token-plan
- `host` — optional. Defaults to `https://api.minimax.io` (global). Use `https://api.minimaxi.com` for China.

Env var fallback (for CI):

```bash
export MINIMAX_API_KEY=sk-xxxxxxxxxxxx
export MINIMAX_HOST=https://api.minimax.io
```

## Tools

### `web_search`

```
web_search({
  query: "Python 3.13 release date",
  related: true   // optional
})
```

Returns a numbered list of `{title, url, snippet}`. With `related: true`, appends a `Related: …` line of suggested follow-up queries.

### `image_understanding`

```
image_understanding({
  image: "./screenshot.png",   // URL, local path, or @path
  prompt: "What does this image show?"
})
```

Local files are read, base64-encoded, and sent as `data:` URLs. Supported MIME types: JPEG, PNG, WebP, GIF.

## Why a plugin instead of MCP?

- No server prefix on tool names (`web_search` vs. `minimax.web_search`)
- No MCP protocol/handshake overhead per turn
- One schema format (Zod) consumed directly by OpenCode
- ~200 fewer tokens of fixed overhead per request vs. an MCP wrapper

## Development

```bash
bun install
bun run typecheck
```

The plugin is loaded directly from `plugins/minimax.ts` by OpenCode, so no build step is required.

## Related

- [websearch-and-image-understanding-using-minimax](https://github.com/Changhochien/websearch-and-image-understanding-using-minimax) — the original pi-coding-agent extension this was adapted from.