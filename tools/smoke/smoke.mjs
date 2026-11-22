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

// ---- 9. i-BoQ ----
console.log("i-BoQ");
const b64 = (s) => Buffer.from(s, "utf8").toString("base64");
const csvBoq = [
  "Item;Description;Unit;Qty;Rate",
  "1;EARTHWORKS;;;",
  "1.1;Excavation for foundations in any kind of soil;m3;120;9000",
  "1.2;Backfilling with selected material compacted in layers;m3;80;7000",
  "2;FINISHES;;;",
  "2.1;Porcelain floor tiles 60x60 cm on adhesive;m2;300;32000",
  "2.2;تبليط الأرضيات بالمرمر سمك 2 سم;م2;150;45000",
].join("\n");
const xmlBoq = `<boq><group title="Roof"><item><desc>Bituminous waterproofing membrane two layers</desc><qty>200</qty><unit>m2</unit><rate>15</rate></item></group></boq>`;
const viewerBoq = await call("/projects/proj-p2/boq/preview", { method: "POST", token: hse, body: { fileName: "x.csv", contentBase64: b64(csvBoq) } });
ok("BoQ import is editor-only", viewerBoq.status === 403);
const csvDoc = await call("/projects/proj-p2/boq", { method: "POST", token: owner, body: { fileName: "smoke.csv", contentBase64: b64(csvBoq) } });
const csvCodes = (csvDoc.json?.chapters ?? []).map((c) => c.code).join(",");
ok("CSV BoQ imported + classified", csvDoc.status === 201 && csvDoc.json?.itemCount === 4 && csvCodes === "C02,C10", csvCodes);
const xmlDoc = await call("/projects/proj-p2/boq", { method: "POST", token: owner, body: { fileName: "smoke.xml", contentBase64: b64(xmlBoq) } });
ok("XML BoQ imported + classified", xmlDoc.status === 201 && xmlDoc.json?.chapters?.[0]?.subchapters?.[0]?.code === "C09.01");
const badBoq = await call("/projects/proj-p2/boq", { method: "POST", token: owner, body: { fileName: "x.csv", contentBase64: b64("nothing") } });
ok("unreadable BoQ → 400", badBoq.status === 400);
const boqItems = await call(`/boq/documents/${csvDoc.json?.id}/items`, { token: owner });
const moved = await call(`/boq/items/${boqItems.json?.[0]?.id}`, { method: "PATCH", token: owner, body: { chapterCode: "C02", subchapterCode: "C02.03" } });
ok("correction recorded", moved.json?.status === "CORRECTED" && moved.json?.autoSubchapterCode !== "C02.03");
const boqSearch = await call(`/boq/search?q=${encodeURIComponent("الارضيات")}&chapter=C10`, { token: owner });
ok("Arabic search over the repository", boqSearch.json?.total >= 1 && boqSearch.json?.stats?.byUnit?.length >= 1);
const exp = await fetch(`${BASE}/boq/documents/${csvDoc.json?.id}/export?format=xml`, { headers: { Authorization: `Bearer ${owner}` } });
ok("export in the reference structure", exp.status === 200 && (await exp.text()).includes('<chapter code="C02"'));
await call(`/boq/documents/${csvDoc.json?.id}`, { method: "DELETE", token: owner });
await call(`/boq/documents/${xmlDoc.json?.id}`, { method: "DELETE", token: owner });

console.log(failures === 0 ? "\nSMOKE_PASS" : `\nSMOKE_FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
