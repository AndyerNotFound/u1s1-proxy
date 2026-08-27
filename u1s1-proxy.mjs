#!/usr/bin/env node
import { createServer } from "node:http";
import { dpopHeaders, loadCred } from "./dpop-client.mjs";

const PORT = Number(process.argv[2] || process.env.PORT || 8787);
const VERSION = "0.20.0";

function passthroughHeaders(input) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(input)) {
    if (value === undefined) continue;
    const lower = name.toLowerCase();
    if (["host", "connection", "content-length", "authorization", "dpop"].includes(lower)) continue;
    if (Array.isArray(value)) for (const v of value) headers.append(name, v);
    else headers.set(name, value);
  }
  return headers;
}

const server = createServer(async (req, res) => {
  try {
    const localUrl = new URL(req.url, `http://127.0.0.1:${PORT}`);
    if (!localUrl.pathname.startsWith("/v1/")) {
      res.writeHead(403, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: { message: "proxy 只服务 /v1/* 路径" } }));
      return;
    }

    const cred = loadCred();
    const target = new URL(`${localUrl.pathname}${localUrl.search}`, cred.baseUrl.endsWith("/") ? cred.baseUrl : cred.baseUrl + "/").toString();

    const chunks = [];
    for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    const body = chunks.length ? Buffer.concat(chunks) : undefined;

    const headers = passthroughHeaders(req.headers);
    const signed = await dpopHeaders(cred, req.method ?? "GET", target);
    for (const [name, value] of Object.entries(signed)) headers.set(name, value);
    headers.set("x-u1s1-version", VERSION);

    console.log(`[proxy] ${req.method} ${localUrl.pathname} → ${target} (DPoP 已签名)`);

    const upstream = await fetch(target, {
      method: req.method ?? "GET",
      headers,
      body: body && ["GET", "HEAD"].includes(req.method) ? undefined : body,
      redirect: "manual",
    });

    const respHeaders = {};
    upstream.headers.forEach((value, name) => {
      if (!["content-length", "transfer-encoding", "connection", "content-encoding"].includes(name)) respHeaders[name] = value;
    });
    res.writeHead(upstream.status, respHeaders);
    if (upstream.body) {
      for await (const chunk of upstream.body) res.write(chunk);
    }
    res.end();
  } catch (e) {
    if (res.headersSent) return void res.destroy(e);
    res.writeHead(502, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: { message: `proxy 转发失败: ${e.message}` } }));
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[proxy] u1s1 签名代理已启动: http://127.0.0.1:${PORT}/v1`);
  console.log(`[proxy] 第三方工具请把 base_url 指向以上地址, 无需API KEY`);
});