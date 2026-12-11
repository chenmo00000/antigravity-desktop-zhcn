import assert from "node:assert/strict";
import test from "node:test";
import http from "node:http";
import { once } from "node:events";
import {
  fetchUiBundle,
  parseLatestUiEndpoint,
} from "../src/lib/runtime-bundle.mjs";

test("runtime discovery prefers the latest HTTP UI over stale HTTPS and bridge ports", () => {
  const log = [
    "[info] Local: https://127.0.0.1:54154/",
    "[info] Host bridge server listening on http://127.0.0.1:50493",
    "[info] Local: http://127.0.0.1:50507",
    "[info] Other server: https://127.0.0.1:60000/",
  ].join("\n");
  assert.deepEqual(parseLatestUiEndpoint(log), { protocol: "http:", port: "50507" });
  assert.deepEqual(parseLatestUiEndpoint("Local: https://127.0.0.1:54154/"), {
    protocol: "https:", port: "54154",
  });
});

test("runtime discovery rejects non-loopback addresses and invalid ports", () => {
  for (const line of [
    "Local: http://example.com:50507/",
    "Local: http://127.0.0.1.evil.example:50507/",
    "Local: ftp://127.0.0.1:50507/",
    "Local: http://127.0.0.1:0/",
    "Local: http://127.0.0.1:65536/",
    "Local: http://127.0.0.1:50507evil",
  ]) assert.equal(parseLatestUiEndpoint(line), null, line);
});

test("HTTP bundle fetching reads main.js and refuses failed responses and redirects", async () => {
  const bundle = Buffer.from("console.log('verified HTTP UI');");
  let status = 200;
  const server = http.createServer((request, response) => {
    assert.equal(request.url, "/main.js");
    response.writeHead(status, { Location: "http://example.com/main.js" });
    response.end(bundle);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const port = server.address().port;
    assert.deepEqual(await fetchUiBundle(port, { protocol: "http:" }), bundle);
    status = 404;
    await assert.rejects(fetchUiBundle(port, { protocol: "http:" }), /HTTP 404/);
    status = 302;
    await assert.rejects(fetchUiBundle(port, { protocol: "http:" }), /HTTP 302/);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test("bundle fetching rejects invalid ports and protocols before making a request", async () => {
  for (const port of [0, -1, 65536, "50507/path", "host:50507"]) {
    await assert.rejects(fetchUiBundle(port), /端口无效/);
  }
  await assert.rejects(fetchUiBundle(50507, { protocol: "file:" }), /协议无效/);
});
