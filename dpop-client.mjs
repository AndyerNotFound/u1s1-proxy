#!/usr/bin/env node

import { createHash, randomUUID, webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const DEFAULT_BASE_URL = "https://api.u1s1.io/v1";
const VERSION = "0.20.0";

const b64url = (d) => Buffer.from(
  typeof d === "string" ? new TextEncoder().encode(d) : d
).toString("base64url");

export async function dpopHeaders({ deviceToken, devicePrivateJwk, devicePublicJwk }, method, url) {
  const u = new URL(url);
  u.search = ""; u.hash = ""; // htu 不含 query/hash
  const header = b64url(JSON.stringify({ typ: "dpop+jwt", alg: "ES256", jwk: devicePublicJwk }));
  const ath = createHash("sha256").update(deviceToken).digest("base64url"); 
  const payload = b64url(JSON.stringify({
    jti: randomUUID().replace(/-/g, ""),
    htm: method.toUpperCase(),
    htu: u.toString(),
    iat: Math.floor(Date.now() / 1000),
    ath,
  }));
  const key = await webcrypto.subtle.importKey("jwk", devicePrivateJwk,
    { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = new Uint8Array(await webcrypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" }, key,
    new TextEncoder().encode(`${header}.${payload}`)));
  return {
    authorization: `DPoP ${deviceToken}`,
    dpop: `${header}.${payload}.${b64url(sig)}`,
  };
}

export function loadCred() {
  const file = JSON.parse(readFileSync(join(homedir(), ".u1s1", "config.json"), "utf8"));
  return {
    deviceToken: process.env.U1S1_DEVICE_TOKEN || file.deviceToken,
    devicePrivateJwk: process.env.U1S1_DEVICE_PRIVATE_JWK
      ? JSON.parse(process.env.U1S1_DEVICE_PRIVATE_JWK) : file.devicePrivateJwk,
    devicePublicJwk: process.env.U1S1_DEVICE_PUBLIC_JWK
      ? JSON.parse(process.env.U1S1_DEVICE_PUBLIC_JWK) : file.devicePublicJwk,
    baseUrl: process.env.U1S1_BASE_URL || file.baseUrl || DEFAULT_BASE_URL,
  };
}

export async function u1s1Fetch(cred, path, { method = "GET", body } = {}) {
  const url = `${cred.baseUrl}${path}`;
  const headers = await dpopHeaders(cred, method, url);
  headers["x-u1s1-version"] = VERSION;
  if (body) headers["content-type"] = "application/json";
  const resp = await fetch(url, { method, headers, body: body && JSON.stringify(body) });
  const text = await resp.text();
  return { status: resp.status, body: text ? JSON.parse(text) : null };
}

if (process.argv[1]?.endsWith("dpop-client.mjs")) {
  const [cmd, arg] = process.argv.slice(2);

  if (cmd === "chat") {
    const cred = loadCred();
    const r = await u1s1Fetch(cred, "/chat/completions", {
      method: "POST",
      body: {
        model: "deepseek-v4-flash",
        messages: [{ role: "user", content: arg || "你好" }],
        stream: false,
      },
    });
    console.log(r.status, JSON.stringify(r.body, null, 2));
  } else {
    const cred = loadCred();
    const r = await u1s1Fetch(cred, "/models");
    console.log("HTTP", r.status);
    console.log(JSON.stringify(r.body, null, 2));
  }
}