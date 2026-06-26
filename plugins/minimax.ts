import type { Plugin } from "@opencode-ai/plugin"
import { tool } from "@opencode-ai/plugin"
import * as fs from "node:fs"
import * as https from "node:https"
import * as os from "node:os"
import * as path from "node:path"
import { URL } from "node:url"

interface MinimaxConfig {
  apiKey?: string
  host?: string
}

function loadConfig(): MinimaxConfig {
  const candidates = [
    path.join(process.cwd(), "opencode.json"),
    path.join(os.homedir(), ".config", "opencode", "opencode.json"),
  ]
  for (const p of candidates) {
    try {
      const raw = JSON.parse(fs.readFileSync(p, "utf-8"))
      if (raw && typeof raw === "object" && raw.minimax) {
        return raw.minimax as MinimaxConfig
      }
    } catch {
    }
  }
  return {}
}

interface OrganicResult {
  title?: string
  link?: string
  snippet?: string
}

interface RelatedSearch {
  query?: string
}

interface SearchResponse {
  organic?: OrganicResult[]
  related_searches?: RelatedSearch[]
}

interface VlmResponse {
  base_resp?: { status_code?: number; status_msg?: string }
  content?: string
}

export const MinimaxSearch: Plugin = async () => {
  const cfg = loadConfig()
  const apiKey = cfg.apiKey ?? process.env.MINIMAX_API_KEY
  const host = cfg.host ?? process.env.MINIMAX_HOST ?? "https://api.minimax.io"

  if (!apiKey) {
    throw new Error(
      "opencode-minimax-websearch: apiKey missing. Set minimax.apiKey in opencode.json or MINIMAX_API_KEY env var.",
    )
  }

  const post = <T>(pathname: string, body: unknown): Promise<T> =>
    new Promise((resolve, reject) => {
      const u = new URL(host + pathname)
      const data = JSON.stringify(body)
      const req = https.request(
        {
          hostname: u.hostname,
          port: 443,
          path: u.pathname,
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(data),
          },
        },
        (res) => {
          let buf = ""
          res.on("data", (c) => (buf += c))
          res.on("end", () => {
            try {
              resolve(JSON.parse(buf) as T)
            } catch {
              reject(new Error(`minimax: invalid JSON response: ${buf.slice(0, 200)}`))
            }
          })
        },
      )
      req.on("error", reject)
      req.setTimeout(30_000, () => req.destroy(new Error("minimax: request timeout")))
      req.write(data)
      req.end()
    })

  return {
    tool: {
      web_search: tool({
        description:
          "Search the web for up-to-date information. Returns a numbered list of {title, url, snippet}.",
        args: {
          query: tool.schema.string().describe("Search query"),
          related: tool.schema
            .boolean()
            .optional()
            .describe("Append related-search suggestions to the result"),
        },
        async execute({ query, related }) {
          const data = await post<SearchResponse>("/v1/coding_plan/search", { q: query })
          const items = data.organic ?? []
          const lines = items.map(
            (r, i) => `${i + 1}. ${r.title ?? "(untitled)"}\n   ${r.link ?? ""}\n   ${r.snippet ?? ""}`,
          )
          if (related && data.related_searches?.length) {
            const rel = data.related_searches.map((r) => r.query).filter(Boolean).join(", ")
            if (rel) lines.push(`Related: ${rel}`)
          }
          return lines.length ? lines.join("\n\n") : "No results."
        },
      }),

      image_understanding: tool({
        description:
          "Describe or analyze an image. Accepts a URL, local file path, or @prefixed path.",
        args: {
          image: tool.schema.string().describe("URL, local file path, or @path"),
          prompt: tool.schema.string().describe("Question or instruction about the image"),
        },
        async execute({ image, prompt }) {
          let url = image.startsWith("@") ? image.slice(1) : image
          if (!/^(https?:|data:)/i.test(url)) {
            const p = path.isAbsolute(url) ? url : path.join(process.cwd(), url)
            const buf = fs.readFileSync(p)
            const ext = path.extname(p).toLowerCase()
            const mime =
              ext === ".png"
                ? "image/png"
                : ext === ".webp"
                  ? "image/webp"
                  : ext === ".gif"
                    ? "image/gif"
                    : "image/jpeg"
            url = `data:${mime};base64,${buf.toString("base64")}`
          }
          const r = await post<VlmResponse>("/v1/coding_plan/vlm", {
            prompt,
            image_url: url,
          })
          if (r.base_resp?.status_code !== 0) {
            throw new Error(`minimax vlm: ${r.base_resp?.status_msg ?? "unknown error"}`)
          }
          return r.content ?? ""
        },
      }),
    },
  }
}