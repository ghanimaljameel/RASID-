import type { ReportModel } from "./report.model";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const n = (v: number) => v.toLocaleString("en");
const dur = (s: number | null) => (s == null ? "—" : s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);

function table(headers: string[], rows: string[][]): string {
  return `<table><thead><tr>${headers
    .map((h, i) => `<th class="${i === 0 ? "l" : "c"}">${esc(h)}</th>`)
    .join("")}</tr></thead><tbody>${rows
    .map(
      (r) =>
        `<tr>${r.map((c, i) => `<td class="${i === 0 ? "l" : "c"}">${esc(c)}</td>`).join("")}</tr>`,
    )
    .join("")}</tbody></table>`;
}
const list = (items: string[]) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;

/** Print-ready HTML report (navy/gold theme). Rendered to PDF by Chromium. */
export function buildHtml(m: ReportModel): string {
  const g = m.glance;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
    @page { size: A4; margin: 18mm 16mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Tahoma, 'Noto Sans Arabic', system-ui, sans-serif; color: #222; font-size: 11px; }
    .cover { text-align: center; margin-bottom: 22px; }
    .cover h1 { color: #1A3A6B; font-size: 30px; margin: 0; }
    .cover .sub { color: #C8961E; font-weight: 700; font-size: 15px; }
    .cover .meta { color: #6B7280; font-size: 12px; margin-top: 4px; }
    h2 { color: #1A3A6B; font-size: 15px; border-bottom: 2px solid #C8961E; padding-bottom: 3px; margin: 20px 0 8px; }
    table { width: 100%; border-collapse: collapse; margin: 6px 0; }
    th { background: #1A3A6B; color: #fff; font-size: 10px; padding: 5px 8px; }
    td { padding: 5px 8px; border-bottom: 1px solid #E5E9F0; }
    .l { text-align: left; } .c { text-align: center; }
    ul { margin: 4px 0; padding-inline-start: 18px; }
    li { margin-bottom: 3px; }
    p { margin: 4px 0; }
    .finding.danger { color: #B3261E; } .finding.warn { color: #B26A00; } .finding.ok { color: #2E7D32; } .finding.info { color: #1A3A6B; }
    .foot { text-align: center; color: #6B7280; font-style: italic; font-size: 9px; margin-top: 22px; }
  </style></head><body>
    <div class="cover">
      <h1>RASID · راصد</h1>
      <div class="sub">Monthly Project Report</div>
      <div class="meta">${esc(m.project.name)} (${esc(m.project.code)}) — ${esc(m.period)}</div>
    </div>

    <h2>Executive Summary</h2>
    <p>During ${esc(m.period)}, ${esc(m.project.name)} recorded ${n(g.workersOnSite)} workers on site with
      ${n(g.totalManHours)} man-hours. Verified progress reached ${g.verifiedPct}% against a plan of ${g.plannedPct}%.
      There were ${g.openSafetyItems} open safety item(s); average SOS response was ${dur(g.avgResponseSeconds)}.
      The document register holds ${n(g.documents)} documents with ${g.openRfis} open RFI(s).</p>

    <h2>Month at a Glance</h2>
    ${table(
      ["Metric", "Value"],
      [
        ["Workers on site", n(g.workersOnSite)],
        ["Man-hours", n(g.totalManHours)],
        ["Verified progress", `${g.verifiedPct}%`],
        ["Planned progress", `${g.plannedPct}%`],
        ["Open safety items", String(g.openSafetyItems)],
        ["Avg SOS response", dur(g.avgResponseSeconds)],
        ["Documents", n(g.documents)],
        ["Open RFIs", String(g.openRfis)],
      ],
    )}

    <h2>Workforce</h2>
    ${table(["Zone", "Headcount (period)", "Man-hours"], m.workforce.byZone.map((z) => [z.name, n(Math.round(z.headcount)), n(z.manHours)]))}

    <h2>Verified Progress by Zone</h2>
    ${table(["Zone", "Verified %", "Planned %"], m.progress.map((z) => [z.name, `${z.verifiedPct}%`, `${z.plannedPct}%`]))}

    <h2>Labour vs Output (Earned Value)</h2>
    ${table(
      ["Zone", "Man-hours", "Verified %", "Planned %", "LEI"],
      m.earnedValue.zones.map((z) => [z.name, n(z.hours), `${z.verifiedPct}%`, `${z.plannedPct}%`, z.lei == null ? "—" : z.lei.toFixed(2)]),
    )}
    ${m.earnedValue.zones.map((z) => `<p class="finding ${z.insight.level}">${esc(z.insight.text)}</p>`).join("")}

    <h2>HSE Performance</h2>
    ${table(
      ["Metric", "Value"],
      [
        ["Observations (total)", String(m.hse.observations.total)],
        ["Observations closed", String(m.hse.observations.closed)],
        ["Observations open", String(m.hse.observations.open)],
        ["Incidents", String(m.hse.incidents)],
        ["SOS alerts", String(m.hse.sos.count)],
        ["Avg SOS response", dur(m.hse.sos.avgResponseSeconds)],
      ],
    )}
    ${m.hse.notableEvents.length ? `<p><b>Notable events</b></p>${list(m.hse.notableEvents)}` : ""}
    ${m.hse.openHighItems.length ? `<p><b>Open high-priority items</b></p>${list(m.hse.openHighItems)}` : ""}

    <h2>Quality &amp; Documents</h2>
    ${table(
      ["Metric", "Value"],
      [
        ["Documents (total)", n(m.quality.documentsTotal)],
        ["Approved", String(m.quality.documentsApproved)],
        ["In review", String(m.quality.documentsInReview)],
        ["RFIs open", String(m.quality.rfis.open)],
        ["RFIs overdue", String(m.quality.rfis.overdue)],
        ["RFIs answered", String(m.quality.rfis.answered)],
      ],
    )}

    <h2>Recommendations</h2>
    ${list(m.recommendations)}
    <h2>Look-Ahead</h2>
    ${list(m.lookAhead)}

    <div class="foot">Generated by RASID · ${esc(m.generatedAt.slice(0, 10))}</div>
  </body></html>`;
}
