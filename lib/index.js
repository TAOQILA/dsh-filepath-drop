// dsh-filepath-drop v2.0.0 — host entry.
// 提供两个本地 HTTP 端点：保存粘贴位图到插件目录；打开该文件夹。
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

export const name = "dsh-filepath-drop";
export const inject = ["webServer"];

const VERSION = "2.0.0";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(HERE, "..");
const PASTED_DIR = path.join(PLUGIN_ROOT, "output", "pasted-images");
const MAX_BYTES = 32 * 1024 * 1024;

function isLoopback(req) {
  const host = String((req.headers && req.headers.host) || "").split(":")[0] || "";
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "::1") return true;
  const parts = host.split(".");
  return parts.length === 4 && parts[0] === "127" && parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255);
}
function json(res, code, obj) {
  res.writeHead(code, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
}
function query(req) {
  return new URL(req.url || "/", "http://dsh.internal").searchParams;
}
async function readBody(req, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > limit) throw new Error("too large");
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}
function safeName(name) {
  let s = String(name || "pasted").replace(/[\\/:*?"<>|\r\n]/g, "_").trim();
  if (s.length === 0) s = "pasted";
  if (s.length > 80) s = s.slice(-80);
  return s;
}
function extFor(name, type) {
  const m = /\.([A-Za-z0-9]{1,5})$/.exec(name);
  if (m) return "." + m[1].toLowerCase();
  const t = String(type || "");
  if (t === "image/png") return ".png";
  if (t === "image/jpeg" || t === "image/jpg") return ".jpg";
  if (t === "image/gif") return ".gif";
  if (t === "image/webp") return ".webp";
  if (t === "image/bmp") return ".bmp";
  if (t === "image/svg+xml") return ".svg";
  return ".png";
}
function openPath(folder) {
  const opener = process.platform === "win32"
    ? { cmd: "cmd", args: ["/c", "start", "", folder] }
    : process.platform === "darwin"
      ? { cmd: "open", args: [folder] }
      : { cmd: "xdg-open", args: [folder] };
  try {
    const child = spawn(opener.cmd, opener.args, { detached: true, stdio: "ignore" });
    child.on("error", () => {});
    child.unref();
  } catch (e) {}
}

export function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: "exact",
    path: "/plugins/filepath-drop/save-image",
    handler: async (req, res) => {
      if (!isLoopback(req)) return json(res, 403, { ok: false, error: "forbidden" });
      if (req.method !== "POST") return json(res, 405, { ok: false, error: "method" });
      const q = query(req);
      const name = safeName(q.get("name"));
      const type = q.get("type") || "";
      try {
        const bytes = await readBody(req, MAX_BYTES);
        if (bytes.length === 0) return json(res, 400, { ok: false, error: "empty" });
        fs.mkdirSync(PASTED_DIR, { recursive: true });
        const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..+/, "").replace("T", "-");
        const base = name.replace(/\.[A-Za-z0-9]{1,5}$/, "") || "pasted";
        const finalName = base + "-" + stamp + "-" + Math.random().toString(36).slice(2, 6) + extFor(name, type);
        const full = path.join(PASTED_DIR, finalName);
        fs.writeFileSync(full, bytes);
        return json(res, 200, { ok: true, path: full });
      } catch (e) {
        return json(res, 500, { ok: false, error: String(e && e.message ? e.message : e) });
      }
    }
  }), "filepath-drop: save-image route");

  ctx.effect(() => ctx.webServer.register({
    kind: "exact",
    path: "/plugins/filepath-drop/open-folder",
    handler: async (req, res) => {
      if (!isLoopback(req)) return json(res, 403, { ok: false, error: "forbidden" });
      if (req.method !== "POST") return json(res, 405, { ok: false, error: "method" });
      try {
        fs.mkdirSync(PASTED_DIR, { recursive: true });
        openPath(PASTED_DIR);
        return json(res, 200, { ok: true, folder: PASTED_DIR });
      } catch (e) {
        return json(res, 500, { ok: false, error: String(e && e.message ? e.message : e) });
      }
    }
  }), "filepath-drop: open-folder route");

  ctx.effect(() => ctx.webServer.register({
    kind: "exact",
    path: "/plugins/filepath-drop/version",
    handler: async (req, res) => {
      if (!isLoopback(req)) return json(res, 403, { ok: false, error: "forbidden" });
      return json(res, 200, { ok: true, version: VERSION });
    }
  }), "filepath-drop: version route");
}
