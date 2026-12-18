import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { authClientBaseURL, sameOriginFromRequest } from "../lib/auth-origin.mjs";

const root = new URL("../", import.meta.url);

function request(url, headers = {}) {
  return new Request(url, { headers });
}

test("the auth client uses the current browser origin instead of a server fallback", () => {
  assert.equal(
    authClientBaseURL("http://localhost:3457", "http://localhost:3000"),
    "http://localhost:3457",
  );
});

test("the auth client falls back to the configured server origin during SSR", () => {
  assert.equal(authClientBaseURL(undefined, "http://localhost:3000"), "http://localhost:3000");
});

test("the auth client is wired to the browser origin", async () => {
  const source = await readFile(new URL("lib/auth-client.ts", root), "utf8");
  assert.match(source, /authClientBaseURL/);
  assert.match(source, /window\.location\.origin/);
  assert.match(source, /appOrigin\(\)/);
});

test("a request origin matching the request host is trusted", () => {
  assert.deepEqual(
    sameOriginFromRequest(
      request("http://localhost:3457/api/auth/sign-up/email", {
        origin: "http://localhost:3457",
        host: "localhost:3457",
      }),
    ),
    ["http://localhost:3457"],
  );
});

test("a request origin matching a forwarded proxy host is trusted", () => {
  assert.deepEqual(
    sameOriginFromRequest(
      request("http://internal:3000/api/auth/sign-up/email", {
        origin: "https://www.onlinedoc.co.ke",
        host: "internal:3000",
        "x-forwarded-host": "www.onlinedoc.co.ke, proxy.internal",
      }),
    ),
    ["https://www.onlinedoc.co.ke"],
  );
});

test("cross-origin, missing, and malformed origins are rejected", () => {
  assert.deepEqual(sameOriginFromRequest(undefined), []);
  assert.deepEqual(
    sameOriginFromRequest(
      request("http://localhost:3457/api/auth/sign-up/email", {
        origin: "https://evil.example",
        host: "localhost:3457",
      }),
    ),
    [],
  );
  assert.deepEqual(
    sameOriginFromRequest(
      request("http://localhost:3457/api/auth/sign-up/email", { host: "localhost:3457" }),
    ),
    [],
  );
  assert.deepEqual(
    sameOriginFromRequest(
      request("http://localhost:3457/api/auth/sign-up/email", {
        origin: "not a URL",
        host: "localhost:3457",
      }),
    ),
    [],
  );
  assert.deepEqual(
    sameOriginFromRequest(
      request("http://localhost:3457/api/auth/sign-up/email", {
        origin: "file://localhost/etc/passwd",
        host: "localhost:3457",
      }),
    ),
    [],
  );
});
