// Login gate test: run against a dev/prod server started with
// ADMIN_PASSWORD=test-pass-123 ENCRYPTION_KEY=<any>
// Usage: BASE=http://localhost:3100 node scripts/test-auth.mjs
const BASE = process.env.BASE || "http://localhost:3100";
let pass = 0, fail = 0;
function check(name, ok) {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  ok ? pass++ : fail++;
}

const home = await fetch(`${BASE}/`, { redirect: "manual" });
check("unauth / redirects to /login", home.status >= 300 && home.status < 400 && (home.headers.get("location") || "").includes("/login"));

const api = await fetch(`${BASE}/api/queue`, { redirect: "manual" });
check("unauth API returns 401", api.status === 401);

for (const p of ["/privacy-policy", "/data-deletion", "/login"]) {
  const r = await fetch(`${BASE}${p}`, { redirect: "manual" });
  check(`public ${p} opens without login`, r.status === 200);
}

const wrong = await fetch(`${BASE}/api/auth/login`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ password: "wrong" }),
});
check("wrong password rejected 401", wrong.status === 401);

const right = await fetch(`${BASE}/api/auth/login`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ password: "test-pass-123" }),
});
check("right password accepted", right.status === 200);
const cookie = (right.headers.get("set-cookie") || "").split(";")[0];
check("session cookie set httpOnly", cookie.startsWith("fb_poster_session=") && /httponly/i.test(right.headers.get("set-cookie") || ""));

const authed = await fetch(`${BASE}/`, { headers: { Cookie: cookie }, redirect: "manual" });
check("authed / opens", authed.status === 200);

const tampered = await fetch(`${BASE}/`, { headers: { Cookie: cookie + "x" }, redirect: "manual" });
check("tampered cookie rejected", tampered.status >= 300 && tampered.status < 400);

const out = await fetch(`${BASE}/api/auth/logout`, { method: "POST", headers: { Cookie: cookie } });
check("logout clears cookie", out.status === 200 && /fb_poster_session=;/.test(out.headers.get("set-cookie") || ""));

console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
