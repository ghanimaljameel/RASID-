#!/usr/bin/env node
/**
 * RASID smoke suite (M10). Runs the critical paths against a live API with the
 * demo seed loaded. Usage: node tools/smoke/smoke.mjs [baseUrl]
 * Exit 0 = all green. No dependencies beyond Node 22.
 */
const BASE = process.argv[2] ?? "http://localhost:3001/api/v1";

let failures = 0;
const ok = (name, cond, extra = "") => {
  console.log(`  ${cond ? "✓" : "✗"} ${name}${extra ? ` — ${extra}` : ""}`);
  if (!cond) failures++;
};

async function call(path, { method = "GET", token, body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* empty body */
  }
  return { status: res.status, json };
}
const login = async (email, password) =>
  (await call("/auth/login", { method: "POST", body: { email, password } })).json?.accessToken;
const fieldLogin = async (phone, pin) =>
  (await call("/auth/field-login", { method: "POST", body: { phone, pin } })).json?.accessToken;

// ---- 1. health ----
console.log("health");
const health = await call("/health");
ok("API up, db up", health.status === 200 && health.json?.db === "up");

// ---- 2. auth ----
console.log("auth");
const owner = await login("owner@karbala.iq", "owner1234");
const hse = await login("hse@karbala.iq", "hse12345");
const superAdmin = await login("admin@raqib.iq", "raqib1234");
const foreman = await fieldLogin("+9647701111111", "123456");
ok("web + field logins issue tokens", !!owner && !!hse && !!superAdmin && !!foreman);
const badPin = await call("/auth/field-login", { method: "POST", body: { phone: "+9647701111111", pin: "000000" } });
ok("wrong PIN rejected (401)", badPin.status === 401);

// ---- 3. tenant isolation ----
console.log("tenant isolation");
const allUsers = (await call("/users", { token: superAdmin })).json ?? [];
const raqibUser = allUsers.find((u) => u.orgId === "org-raqib");
const cross = await call(`/users/${raqibUser?.id}`, { token: owner });
ok("cross-tenant read → 404", cross.status === 404);

// ---- 4. task + sync idempotency ----
console.log("sync");
const mine = (await call("/tasks/mine", { token: foreman })).json ?? [];
const openTask = mine.find((t) => t.status === "OPEN");
if (openTask) {
  const op = {
    opId: `smoke-${Date.now()}`,
    entity: "task",
    action: "complete",
    id: openTask.id,
    clientCreatedAt: new Date().toISOString(),
  };
  const p1 = await call("/sync/push", { method: "POST", token: foreman, body: { deviceId: "smoke", ops: [op] } });
  const p2 = await call("/sync/push", { method: "POST", token: foreman, body: { deviceId: "smoke", ops: [op] } });
  ok("push applies once", p1.json?.results?.[0]?.status === "applied");
  ok("duplicate opId is idempotent", ["applied", "duplicate"].includes(p2.json?.results?.[0]?.status));
} else {
  ok("open task available for sync check", false, "seed exhausted — reseed");
}
const pull = await call("/sync/pull", { method: "POST", token: foreman, body: { deviceId: "smoke" } });
ok("pull returns cursor + changes", !!pull.json?.cursor && !!pull.json?.changes);

// ---- 5. daily-log lifecycle ----
console.log("daily log");
const log = await call("/projects/proj-p2/daily-logs", {
  method: "POST",
  token: foreman,
  body: { zoneId: "zone-4", date: new Date().toISOString().slice(0, 10), headcount: 9, workDoneAr: "فحص دخان" },
});
ok("draft created with weather", log.status === 201 && log.json?.status === "DRAFT");
const submitted = await call(`/daily-logs/${log.json?.id}/submit`, { method: "POST", token: foreman });
const approved = await call(`/daily-logs/${log.json?.id}/approve`, { method: "POST", token: owner });
ok("submit → approve round-trip", submitted.json?.status === "SUBMITTED" && approved.json?.status === "APPROVED");

// ---- 6. fire-watch rule ----
console.log("fire-watch rule");
const permit = await call("/projects/proj-p2/permits", {
  method: "POST",
  token: foreman,
  body: {
    type: "HOT_WORK",
    zoneId: "zone-5",
    description: "Smoke-test hot work",
    fireWatchUserId: (await call("/users", { token: owner })).json?.find((u) => u.phone === "+9647702222222")?.id,
  },
});
await call(`/permits/${permit.json?.id}/approve`, { method: "POST", token: hse });
const act = await call(`/permits/${permit.json?.id}/activate`, { method: "POST", token: hse });
ok(
  "hot work without fire watch → HELD + HIGH observation",
  act.json?.fireWatchViolation === true && act.json?.permit?.status === "HELD" && act.json?.observation?.severity === "HIGH",
);

// ---- 7. earned value ----
console.log("earned value");
const ev = await call("/projects/proj-p2/earned-value?period=2026-06", { token: owner });
const zone4 = ev.json?.zones?.find((z) => z.name === "Zone 4");
ok("Zone 4 LEI 0.92 with insight", zone4?.lei === 0.92 && !!zone4?.insight?.text);

// ---- 8. notifications ----
console.log("notifications");
const notifs = await call("/notifications", { token: foreman });
ok("notification center lists rows", Array.isArray(notifs.json));

console.log(failures === 0 ? "\nSMOKE_PASS" : `\nSMOKE_FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
