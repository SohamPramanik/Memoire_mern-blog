// Read-only checks before promoting a frontend that depends on the new API.
// Usage: node check-deployment.js https://api.example https://site.example [https://preview.example]
const assert = require("node:assert/strict");

function origin(value) {
  const url = new URL(value);
  assert.ok(url.protocol === "https:" || url.hostname === "127.0.0.1");
  assert.equal(url.origin, value, "Use a bare origin without paths or credentials");
  return url.origin;
}

async function check() {
  const [server, ...clients] = process.argv.slice(2).map(origin);
  assert.ok(clients.length, "Supply the API server and at least one frontend origin");
  for (const client of clients) {
    for (const [path, expected, valid] of [
      ["/health", 200, (body) => body.status === "success"],
      ["/api/auth/me", 401, (body) => typeof body.message === "string"],
      ["/api/posts/myposts", 401],
      ["/api/journeys", 401],
      ["/api/journeys/public", 200, Array.isArray],
      ["/api/media-limits", 200, (body) => body.files > 0 && body.fileMB > 0 && body.avatarMB > 0],
      ["/api/posts", 200, Array.isArray],
    ]) {
      const response = await fetch(server + path, {
        headers: { Origin: client },
        redirect: "error",
        signal: AbortSignal.timeout(90000),
      });
      console.log(client, path, response.status);
      if (response.status !== expected ||
          response.headers.get("access-control-allow-origin") !== client ||
          !response.headers.get("content-type")?.includes("application/json") ||
          (valid && !valid(await response.json()))) {
        console.error("Incompatible API response or CORS policy at", path);
        process.exitCode = 1;
      }
    }
  }
  for (const client of [...clients, "https://untrusted.invalid"]) {
    const response = await fetch(server + "/api/auth/me", {
      method: "OPTIONS",
      headers: {
        Origin: client,
        "Access-Control-Request-Method": "PUT",
        "Access-Control-Request-Headers": "authorization,content-type",
      },
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    const allowed = response.headers.get("access-control-allow-origin");
    if (!clients.includes(client)) {
      assert.equal(allowed, null);
      continue;
    }
    assert.equal(allowed, client);
    assert.ok(response.ok);
    assert.match(response.headers.get("access-control-allow-methods"), /\bPUT\b/);
    const headers = response.headers.get("access-control-allow-headers");
    assert.match(headers, /\bauthorization\b/i);
    assert.match(headers, /\bcontent-type\b/i);
  }
}

check().catch((error) => {
  console.error("Deployment check failed", error.code || error.name);
  process.exitCode = 1;
});
