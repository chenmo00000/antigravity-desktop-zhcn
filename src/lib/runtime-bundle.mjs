import http from "node:http";
import https from "node:https";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { sha256Buffer } from "./hash.mjs";
import { getAntigravityUserDataRoot, getStateRoot } from "./paths.mjs";

const MAX_BUNDLE_BYTES = 50 * 1024 * 1024;

export function parseLatestUiEndpoint(log) {
  const matches = [...log.matchAll(/Local:\s+(https?):\/\/127\.0\.0\.1:(\d+)(?=\/|\s|$)/g)];
  const match = matches.at(-1);
  if (!match || !isValidUiPort(match[2])) return null;
  return { protocol: `${match[1]}:`, port: match[2] };
}

function isValidUiPort(port) {
  return /^\d{1,5}$/.test(String(port)) && Number(port) > 0 && Number(port) <= 65535;
}

export async function findLatestUiEndpoint() {
  const logPath = path.join(getAntigravityUserDataRoot(), "logs", "main.log");
  let log;
  try {
    log = await readFile(logPath, "utf8");
  } catch {
    return null;
  }

  return parseLatestUiEndpoint(log);
}

export async function findLatestUiPort() {
  return (await findLatestUiEndpoint())?.port ?? null;
}

export async function fetchUiBundle(port, { protocol = "https:" } = {}) {
  if (!isValidUiPort(port)) {
    throw new Error("Antigravity UI 端口无效。");
  }
  if (protocol !== "http:" && protocol !== "https:") {
    throw new Error("Antigravity UI 协议无效。");
  }

  return new Promise((resolve, reject) => {
    const request = (protocol === "http:" ? http : https).get(
      {
        hostname: "127.0.0.1",
        port: Number(port),
        path: "/main.js",
        method: "GET",
        rejectUnauthorized: false,
        timeout: 15_000,
      },
      (response) => {
        if (response.statusCode !== 200) {
          response.resume();
          reject(new Error(`读取运行时 UI 失败：HTTP ${response.statusCode}`));
          return;
        }

        const chunks = [];
        let totalBytes = 0;
        response.on("data", (chunk) => {
          totalBytes += chunk.length;
          if (totalBytes > MAX_BUNDLE_BYTES) {
            request.destroy(new Error("运行时 UI 文件异常过大，已停止读取。"));
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => resolve(Buffer.concat(chunks)));
        response.on("error", reject);
      },
    );
    request.on("timeout", () => request.destroy(new Error("读取运行时 UI 超时。")));
    request.on("error", reject);
  });
}

export function inspectUiBundle(buffer) {
  return {
    sha256: sha256Buffer(buffer),
    size: buffer.length,
  };
}

export function hasValidAdditionalUiBundles(target) {
  const bundles = target.additionalUiBundles;
  if (bundles === undefined) return true;
  if (!Array.isArray(bundles)) return false;

  const hashes = new Set([target.uiBundleSha256]);
  for (const bundle of bundles) {
    if (
      typeof bundle?.sha256 !== "string" ||
      !/^[A-F0-9]{64}$/.test(bundle.sha256) ||
      !Number.isSafeInteger(bundle.size) ||
      bundle.size <= 0 ||
      hashes.has(bundle.sha256)
    ) return false;
    hashes.add(bundle.sha256);
  }
  return true;
}

export function matchesUiBundle(target, { sha256, size }) {
  return (
    (sha256 === target.uiBundleSha256 && size === target.uiBundleSize) ||
    (target.additionalUiBundles ?? []).some(
      (bundle) => sha256 === bundle.sha256 && size === bundle.size,
    )
  );
}

export function getCachedBundlePath(target, sha256 = target.uiBundleSha256) {
  return path.join(
    getStateRoot(),
    "cache",
    target.appVersion,
    sha256,
    "main.js",
  );
}

export async function loadCompatibleUiBundle(
  target,
  {
    allowLiveFetch = true,
    cachedBundleSha256 = target.additionalUiBundles?.length ? null : target.uiBundleSha256,
  } = {},
) {
  if (
    cachedBundleSha256 === target.uiBundleSha256 ||
    target.additionalUiBundles?.some((bundle) => bundle.sha256 === cachedBundleSha256)
  ) {
    const cachedPath = getCachedBundlePath(target, cachedBundleSha256);
    try {
      const buffer = await readFile(cachedPath);
      const inspected = inspectUiBundle(buffer);
      if (inspected.sha256 === cachedBundleSha256 && matchesUiBundle(target, inspected)) {
        return { buffer, sha256: inspected.sha256, source: "cache", path: cachedPath };
      }
    } catch {
      // Cache is optional.
    }
  }

  if (!allowLiveFetch) {
    throw new Error("没有找到与当前版本匹配的 UI 缓存，请先运行 Antigravity。");
  }

  const endpoint = await findLatestUiEndpoint();
  if (!endpoint) {
    throw new Error("没有找到运行中的 Antigravity UI 端口，请先打开 Antigravity。");
  }

  const buffer = await fetchUiBundle(endpoint.port, { protocol: endpoint.protocol });
  const inspected = inspectUiBundle(buffer);
  if (!matchesUiBundle(target, inspected)) {
    throw new Error(
      `运行时 UI 指纹不匹配：${inspected.sha256} (${inspected.size} bytes)。`,
    );
  }

  const cachedPath = getCachedBundlePath(target, inspected.sha256);
  await mkdir(path.dirname(cachedPath), { recursive: true });
  await writeFile(cachedPath, buffer, { flag: "w" });
  return { buffer, sha256: inspected.sha256, source: "live", path: cachedPath };
}

export async function waitForCompatibleUiBundle(
  target,
  { timeoutMs = 120_000, pollIntervalMs = 1_000 } = {},
) {
  const startedAt = Date.now();
  let lastError;

  while (Date.now() - startedAt < timeoutMs) {
    try {
      return await loadCompatibleUiBundle(target);
    } catch (error) {
      if (/指纹不匹配|异常过大/.test(error.message)) {
        throw error;
      }
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }

  throw new Error(
    "等待 Antigravity 主界面加载超时。请确认客户端已正常进入主界面。",
    { cause: lastError },
  );
}
