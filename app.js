/*
 * Carbus 둘러보기 화면. 서버 없이 브라우저 안에서만 돈다.
 * 화면 구성·문구는 carbus-web 의 실제 화면 코드를 따른다 (각 함수 위 주석에 원본 파일).
 * 바꾼 내용은 메모리에만 있고, 새로고침하면 처음 상태로 돌아간다.
 */
(function () {
  "use strict";

  const { buildDemo, runBatch, applyBatch, feeOf } = window.CarbusDemo;
  const D = buildDemo();
  const ui = {
    navQuery: "", msg: null,
    occView: "both", capView: "up",                // 운영 현황
    regTab: "all", regQuery: "",                    // 전체 명단
    ask: null, pending: false, result: null,        // 자동 배차
    busView: "up",                                  // 호차·탑승자
    campusId: "c1", listView: "active", campusDir: "up", campusBus: "", // 임역원
  };

  // ── 공통 ──────────────────────────────────────────────
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const won = (n) => `${n.toLocaleString("ko-KR")}원`;
  const sum = (list, f) => list.reduce((s, x) => s + f(x), 0);
  const find = (list, id) => list.find((x) => x.id === id);
  const tripLabel = (id) => find(D.trips, id)?.label ?? "—";
  const campusName = (id) => find(D.campuses, id)?.name ?? "—";
  const busName = (id) => (id == null ? "—" : find(D.buses, id)?.name ?? "—");
  const live = () => D.people.filter((p) => !p.cancelled);
  const DIR = { up: "상행", down: "하행" };
  const DIR_LONG = { up: "상행 (올라갈 때)", down: "하행 (내려올 때)" };
  const pct = (v, max) => (max > 0 ? Math.min(100, Math.round((v / max) * 100)) : 0);
  const bar = (v, max, tone = "", tall = false) => `<div class="bar${tall ? " tall" : ""}" aria-hidden="true"><i class="${tone}" style="width:${pct(v, max)}%"></i></div>`;
  const badge = (tone, text, dot = true, title = "") => `<span class="badge ${tone}${dot ? " dot" : ""}"${title ? ` title="${esc(title)}"` : ""}>${text}</span>`;
  const card = (title, sub, body, action = "") => `<section class="card"><div class="card-head"><div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ""}</div>${action}</div>${body}</section>`;
  const seg = (key, val, label) => `<button type="button" class="seg" data-act="ui" data-key="${key}" data-val="${val}" aria-pressed="${ui[key] === val}">${ui[key] === val ? I.check : ""}${label}</button>`;
  const fmt = (iso) => new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  const timeAgo = (iso) => {
    const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (min < 1) return "방금 전";
    if (min < 60) return `${min}분 전`;
    return min < 1440 ? `${Math.floor(min / 60)}시간 전` : `${Math.floor(min / 1440)}일 전`;
  };
  const msgBox = () => (ui.msg ? `<div class="notice ${ui.msg.type === "err" ? "danger" : "success"}" role="${ui.msg.type === "err" ? "alert" : "status"}">${esc(ui.msg.text)}</div>` : "");

  const svg = (d, size = 16) => `<svg class="ico-inline" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = {
    up: svg('<path d="M12 19V5M5 12l7-7 7 7"/>'),
    down: svg('<path d="M12 5v14M19 12l-7 7-7-7"/>'),
    check: svg('<path d="M20 6 9 17l-5-5"/>', 13),
    play: svg('<path d="M6 3l14 9-14 9z"/>', 14),
    bus: svg('<rect x="4" y="3" width="16" height="15" rx="2"/><path d="M4 11h16M8 21v-3M16 21v-3"/>', 18),
    star: `<span style="color:var(--warning)">${svg('<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>', 13)}</span>`,
    pin: svg('<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>', 13),
    users: svg('<circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 12 0v1M16 4a4 4 0 0 1 0 8M22 21v-1a6 6 0 0 0-4-5.7"/>', 18),
    wallet: svg('<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/>', 18),
    ok: svg('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>', 18),
    arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 12),
    alert: svg('<path d="M12 3 2 21h20zM12 10v4M12 18h.01"/>'),
  };

  /** 참석 요약 한 줄 — lib/labels.ts attendanceSummary */
  function attendanceSummary(p) {
    const { up, down } = p.trip;
    if (up == null && down == null) return "버스 미이용";
    if (up != null && down != null) return `왕복 (${tripLabel(up)} / ${tripLabel(down)})`;
    return up != null ? `편도 상행 (${tripLabel(up)})` : `편도 하행 (${tripLabel(down)})`;
  }

  /** 납부 배지 — 차량비 0원(버스 미이용)은 완납/미납 대신 「해당없음」(lib/labels.ts paymentDisplayOverride) */
  function payBadge(p) {
    if (feeOf(p) === 0) return badge("", "해당없음");
    return { paid: badge("success", "완납"), unpaid: badge("warning", "미납"), waived: badge("", "면제") }[p.payment_status];
  }

  /** 이동수단 배지 — lib/transport/labels.ts transportBadge + TransportBadges. 우리 버스는 그리지 않는다. */
  const MODE_SHORT = { other_district: "타지구", ktx: "KTX·고속버스", own_car: "자차·가족차", other: "기타" };
  const DIR_ROUTE = { up: "지구 → 수련회장", down: "수련회장 → 지구" };
  function legBadges(p) {
    const items = ["up", "down"].filter((d) => p.legs[d]);
    return items.map((d) => {
      const leg = p.legs[d];
      const prefix = items.length > 1 ? `${d === "up" ? "가" : "오"} ` : "";
      if (leg.mode === "other_district") {
        const pending = leg.status === "pending";
        return badge(pending ? "warning" : "primary", prefix + esc(pending ? `${leg.via} 대기` : leg.via), false,
          `${DIR_ROUTE[d]} — ${pending ? `${leg.via} 차량 — 아직 확정 안 됨. 우리 버스 좌석을 잡아둔 상태입니다.` : `${leg.via} 차량 이용 (확정)`}`);
      }
      return badge("", prefix + MODE_SHORT[leg.mode], false, `${DIR_ROUTE[d]} — ${MODE_SHORT[leg.mode]}`);
    }).join("");
  }

  /** 호차 바인딩에서 파생되는 차량순장·고정 탑승자 */
  function pinSets() {
    const driver = new Set(), fixed = new Set();
    for (const b of D.buses) for (const d of ["up", "down"]) {
      if (b.pins[d].driver) driver.add(b.pins[d].driver);
      b.pins[d].fixed.forEach((id) => fixed.add(id));
    }
    return { driver, fixed };
  }
  const roleColor = (label) => D.roleLabels.find((r) => r.label === label)?.color ?? "#57534e";
  function roleChips(p, pins) {
    const roles = [...p.roles, ...(pins.driver.has(p.id) ? ["차량 순장"] : []), ...(pins.fixed.has(p.id) ? ["고정 탑승자"] : [])];
    return roles.map((r) => `<span class="role" style="background:${roleColor(r)}">${r}</span>`).join("");
  }

  function seatUsed() {
    const used = { up: new Map(), down: new Map() };
    for (const p of live()) for (const d of ["up", "down"]) if (p.bus[d] != null) used[d].set(p.bus[d], (used[d].get(p.bus[d]) || 0) + 1);
    return used;
  }

  /** 배차 select — lib/admin/bus-options.ts: 신청한 편을 운행하는 호차만 */
  function busSelect(p, dir, used, placeholder = "미배정") {
    if (p.trip[dir] == null && p.bus[dir] == null) return '<span class="muted-2" title="이 방향은 버스를 이용하지 않습니다">—</span>';
    const opts = D.buses.filter((b) => b.id === p.bus[dir] || (p.trip[dir] != null && b.trip[dir] === p.trip[dir]));
    return `<select id="as-${p.id}-${dir}" data-change="assign" data-id="${p.id}" data-dir="${dir}" aria-label="${esc(p.name)} ${DIR[dir]} 배정 호차"${p.cancelled ? " disabled" : ""}>
      <option value="">${placeholder}</option>${opts.map((b) => `<option value="${b.id}"${b.id === p.bus[dir] ? " selected" : ""}>${b.name} (잔여 ${b.capacity - (used[dir].get(b.id) || 0)})</option>`).join("")}</select>`;
  }

  /** 호차 명단 정렬 — lib/registrations/roster-sort.ts: 캠퍼스 큰 순 → 학번 → 이름 */
  function sortRoster(list) {
    const size = new Map();
    for (const p of list) size.set(p.campus_id, (size.get(p.campus_id) || 0) + 1);
    return [...list].sort((a, b) =>
      (a.campus_id === b.campus_id ? 0 : size.get(b.campus_id) - size.get(a.campus_id) || (a.campus_id < b.campus_id ? -1 : 1)) ||
      a.student_id.localeCompare(b.student_id) || a.name.localeCompare(b.name, "ko"));
  }

  // ── 뼈대 · 메뉴 (lib/navigation.ts, components/ui/workspace-nav.tsx) ──
  // 링크가 없는 메뉴는 실제 서비스에는 있지만 이 둘러보기에는 만들지 않은 화면이다.
  const ADMIN_NAV = [
    ["현황", [["운영 현황", "#/admin"]]],
    ["명단·참여", [["전체 명단", "#/admin/registrations"], ["부분 참석"], ["순장·담당자"], ["수강신청 조사"]]],
    ["차량·이동", [["호차·탑승자", "#/admin/buses"], ["출석 확인"], ["운행편·차량 편성"], ["자동 배차", "#/admin/batch"], ["이동수단·수송"]]],
    ["정산", [["차량비 정산"]]],
    ["운영 관리", [["운영 설정"], ["사용자·권한"], ["역할 이름"], ["변경 내역"], ["오류 점검"], ["활동 기록"]]],
  ];
  const CAMPUS_NAV = [
    ["명단·참여", [["순장·순원 명단", "#/campus"], ["명단 가져오기"], ["부분 참석"]]],
    ["차량·이동", [["배정 호차 조회", "#/campus/buses"], ["수송 요청"]]],
    ["정산", [["차량비·송금"]]],
  ];

  function nav(groups, route) {
    const q = ui.navQuery.trim();
    const html = groups.map(([group, items], i) => {
      const shown = items.filter(([label]) => `${group} ${label}`.includes(q));
      if (!shown.length) return "";
      return `<h2><span aria-hidden="true">/${String(i + 1).padStart(2, "0")}</span>${group}</h2>` + shown.map(([label, href]) => href
        ? `<a href="${href}"${href === `#${route}` ? ' aria-current="page"' : ""}>${label}</a>`
        : `<span class="off" title="실제 서비스에는 있지만 둘러보기에는 없는 화면입니다">${label}</span>`).join("");
    }).join("");
    return `<nav class="side" aria-label="업무 메뉴">
      <div class="find"><label for="nav-q">업무 찾기</label><input id="nav-q" type="search" data-input="navQuery" value="${esc(ui.navQuery)}" placeholder="명단, 배차, 정산…"></div>
      <p class="small muted-2 hint" style="padding:8px 12px 0">흐린 메뉴는 실제 서비스에만 있는 화면입니다.</p>
      ${html || '<p class="small muted" style="padding:12px">찾는 업무가 없습니다. 검색어를 바꿔 보세요.</p>'}
    </nav>`;
  }

  const adminShell = (route, body) => `
    <header class="topbar"><div class="topbar-in">
      <h1>Carbus · 차량 운영 <span class="chip strong">총단</span></h1>
      <span class="chip strong" title="보는 행사">${esc(D.event.name)}</span>
    </div></header>
    <div class="layout">${nav(ADMIN_NAV, route)}<main id="workspace-content">${body}</main></div>`;

  const campusShell = (route, body) => `
    <header class="topbar campus"><div class="topbar-in">
      <h1>Carbus · 임역원 · 가상 임역원</h1>
      <span class="chip">${esc(D.event.name)}</span>
      <label class="row small muted" style="margin-left:auto">둘러볼 캠퍼스
        <select id="campus-pick" data-change="campus">${D.campuses.map((c) => `<option value="${c.id}"${c.id === ui.campusId ? " selected" : ""}>${c.name}</option>`).join("")}</select>
      </label>
    </div></header>
    <div class="layout">${nav(CAMPUS_NAV, route)}<main id="workspace-content">${body}</main></div>`;

  // ── 1. 운영 현황 — app/admin/(protected)/e/[eventId]/page.tsx ──
  function dashboard() {
    const L = live();
    const capOf = (buses) => sum(buses, (b) => b.capacity);
    const days = D.trips.filter((t) => t.direction === "up").map((t) => ({ label: t.label, cap: capOf(D.buses.filter((b) => b.trip.up === t.id)), pax: L.filter((p) => p.trip.up === t.id).length }));
    const dayCap = sum(days, (d) => d.cap), dayPax = sum(days, (d) => d.pax);
    const downCap = capOf(D.buses.filter((b) => b.trip.down != null)), downPax = L.filter((p) => p.trip.down != null).length;
    const billable = L.filter((p) => feeOf(p) > 0);
    const paid = billable.filter((p) => p.payment_status === "paid"), unpaid = billable.filter((p) => p.payment_status === "unpaid");
    const waived = billable.length - paid.length - unpaid.length;
    const paidTotal = sum(paid, feeOf), unpaidTotal = sum(unpaid, feeOf);
    const paidRate = Math.round((paid.length / Math.max(1, paid.length + unpaid.length)) * 100);
    // 세 가지 정산 기록은 서로 다른 사실이다. 둘러보기에서는 캠퍼스 송금·총단 확인을 개인 기록보다 조금 적게 둔다.
    const remitted = paidTotal - 150000, received = remitted - 100000;
    const campuses = D.campuses.map((c) => {
      const m = L.filter((p) => p.campus_id === c.id);
      const rt = m.filter((p) => p.trip.up != null && p.trip.down != null).length;
      const self = m.filter((p) => p.trip.up == null && p.trip.down == null).length;
      return { name: c.name, total: m.length, rt, ow: m.length - rt - self, self };
    }).sort((a, b) => b.total - a.total);
    const maxCampus = Math.max(1, ...campuses.map((c) => c.total));
    const used = seatUsed();

    const kpi = (icon, label, value, sub) => `<section class="card kpi"><div class="row"><span class="ico">${icon}</span><span class="small muted">${label}</span></div><p class="val">${value}</p><p class="sub">${sub}</p></section>`;
    const capRow = (label, pax, cap) => {
      const left = cap - pax;
      return `<div><div class="between" style="margin-bottom:6px"><span>${label}</span><span class="num muted">${pax} / ${cap}석 <span class="${left <= 0 ? "bad" : "muted-2"}">잔여 ${left}</span></span></div>${bar(pax, cap, left <= 0 ? "danger" : left < cap * 0.1 ? "warning" : "")}</div>`;
    };
    const workflows = [
      ["명단·참여 정보 점검", "신청자, 부분 참석, 이동수단을 확인하세요.", "#/admin/registrations", I.users],
      ["호차·탑승자 확인", "배정된 호차와 상·하행 탑승자를 보세요.", "#/admin/buses", I.bus],
      ["자동 배차", "상행·하행을 따로 계산해 호차에 나눕니다.", "#/admin/batch", I.play],
    ];

    return `<div class="page">
      <div class="page-head"><h2>운영 현황</h2><p>전체 신청·정원·호차·정산 현황 한눈에 보기</p></div>
      <section class="workflows" aria-labelledby="wf"><h3 id="wf">자주 하는 업무</h3><div class="grid g3">
        ${workflows.map(([t, d, href, icon]) => `<a class="workflow" href="${href}">${icon}<div><b>${t}</b><p>${d}</p></div><span class="go">${I.arrow}</span></a>`).join("")}
      </div></section>
      <div class="grid g4">
        ${kpi(I.users, "총 신청 인원", L.length.toLocaleString("ko-KR"), `${D.campuses.length}개 캠퍼스`)}
        ${kpi(I.bus, "상행 좌석", `${dayPax} / ${dayCap}`, `잔여 ${Math.max(0, dayCap - dayPax)}석`)}
        ${kpi(I.ok, "완납률", `${paidRate}%`, `완납 ${paid.length} · 미납 ${unpaid.length}`)}
        ${kpi(I.wallet, "입금 차이", won(paidTotal - received), `시스템 ${won(paidTotal)} 대비`)}
      </div>
      <div class="grid g2">
        ${card("출발 정원", ui.capView === "up" ? "상행(가는 편) 운행편별 좌석 사용" : "하행(오는 편) 모든 운행편의 좌석 사용 합계",
          `<div class="card-body stack">${ui.capView === "up" ? days.map((d) => capRow(`${d.label} 상행`, d.pax, d.cap)).join("") : capRow("하행 (전 호차)", downPax, downCap)}</div>`,
          `<div class="row">${seg("capView", "up", "상행")}${seg("capView", "down", "하행")}</div>`)}
        ${card("차량비 정산 요약", "납부 상태별 인원·금액", `<div class="card-body stack">
          <div class="between">${badge("success", `완납 ${paid.length}명`)}<span class="num">${won(paidTotal)}</span></div>
          <div class="between">${badge("warning", `미납 ${unpaid.length}명`)}<span class="num">${won(unpaidTotal)}</span></div>
          <div class="between">${badge("", `면제 ${waived}명`)}<span class="num muted-2">차량비 대상 중 · 제외</span></div>
          <div class="between" style="border-top:1px solid var(--border);padding-top:12px"><span>징수 대상 합계</span><span class="num">${won(paidTotal + unpaidTotal)}</span></div>
        </div>`)}
      </div>
      ${card("호차별 탑승 현황", `${D.buses.length}대 · 상행(올라갈 때)·하행(내려올 때) 좌석 사용`, `
        <div class="row" style="padding:12px 20px 0">${seg("occView", "both", "둘 다")}${seg("occView", "up", "상행")}${seg("occView", "down", "하행")}</div>
        <div class="card-body grid g3" style="gap:20px 24px">${D.buses.map((b) => {
          const line = (d) => {
            const n = used[d].get(b.id) || 0;
            return `<div><div class="between small"><span class="muted-2">${DIR[d]}</span><span class="num muted">${n}/${b.capacity} · 빈 ${b.capacity - n}</span></div>${bar(n, b.capacity, n >= b.capacity ? "warning" : d === "down" ? "success" : "")}</div>`;
          };
          return `<div class="stack" style="--gap:6px"><span>${b.name} <span class="small muted-2">${tripLabel(b.trip.up)} 출발</span></span>${ui.occView !== "down" ? line("up") : ""}${ui.occView !== "up" ? line("down") : ""}</div>`;
        }).join("")}</div>`)}
      ${card("캠퍼스별 신청 인원", "왕복·편도 구분", `<div class="card-body stack">${campuses.map((c) => `
        <div class="row" style="flex-wrap:nowrap;gap:12px"><span class="camp-name">${c.name}</span><div style="flex:1">${bar(c.total, maxCampus)}</div>
        <span class="small num muted camp-count"><span class="nowrap">왕복 ${c.rt}</span> · <span class="nowrap">편도 ${c.ow}</span>${c.self ? ` <span class="warn nowrap">· 미이용 ${c.self}</span>` : ""} <span class="nowrap" style="color:var(--fg)">계 ${c.total}</span></span></div>`).join("")}</div>`)}
      <div class="grid g2">
        ${card("정산 금액 비교", "서로 다른 세 가지 기록 · 완료율이 아닌 금액 비교", `<div class="card-body stack">
          ${[["개인 완납 기록", paidTotal], ["캠퍼스 송금 기록", remitted], ["총단 입금 확인", received]].map(([l, v]) => `<div><div class="between" style="margin-bottom:8px"><span class="muted">${l}</span><span class="num">${won(v)}</span></div>${bar(v, paidTotal, "", true)}</div>`).join("")}
          <p class="small muted-2">같은 길이 기준 · 단위 원 · 0 ~ ${paidTotal.toLocaleString("ko-KR")}</p>
          <div class="grid g2" style="gap:12px">${[["개인 기록 − 캠퍼스 송금", paidTotal - remitted], ["캠퍼스 송금 − 총단 확인", remitted - received]].map(([l, v]) => `<div style="background:var(--surface-2);border-radius:8px;padding:12px"><p class="small muted">${l}</p><p class="num ${v === 0 ? "ok" : "warn"}" style="margin-top:4px">${won(v)}</p></div>`).join("")}</div>
        </div>`)}
        ${card("운영 상태", "배차·활동·데이터 상태", `<div class="card-body stack">
          <div class="between"><span class="muted">현재 운영 단계</span>${badge("primary", "배차/마감")}</div>
          <div class="between"><span class="muted">마지막 배차</span><span>${timeAgo(D.lastBatchAt)}</span></div>
          <div class="between"><span class="muted">최근 24시간 변경</span><span class="num">37건</span></div>
          <div class="between"><span class="muted">데이터</span>${badge("warning", "가상 데이터 (브라우저에서 생성)")}</div>
        </div>`)}
      </div>
    </div>`;
  }

  // ── 2. 전체 명단 — registrations/page.tsx + components/admin/registrations-panel.tsx ──
  function registrations() {
    const L = live();
    const q = ui.regQuery.trim().toLowerCase();
    const searching = q.length > 0;
    const base = searching ? D.people.filter((p) => p.name.includes(q) || p.student_id.includes(q))
      : ui.regTab === "all" ? D.people : D.people.filter((p) => p.campus_id === ui.regTab);
    const rank = { unpaid: 0, paid: 1, waived: 2 };
    // 배차/마감 단계: 캠퍼스 안에서 상행 호차별로, 같은 호차 안에서는 미납 먼저.
    const sorted = (list) => [...list].sort((a, b) => (a.bus.up ?? 99) - (b.bus.up ?? 99) || rank[a.payment_status] - rank[b.payment_status]);
    const pins = pinSets(), used = seatUsed();
    const pending = sum(L, (p) => (p.legs.up?.status === "pending") + (p.legs.down?.status === "pending"));

    const row = (p) => `<tr class="${p.cancelled ? "cancelled" : ""}">
      <td class="nowrap" style="min-width:13rem"><div class="stack" style="--gap:4px">
        <span class="row"><span class="who">${esc(p.name)}</span>${p.cancelled ? badge("danger", "취소", false) : ""}</span>
        ${p.cancelled ? `<span class="small muted-2">${esc(p.cancel_reason)}</span>` : ""}
        ${roleChips(p, pins) ? `<span class="row" style="gap:4px">${roleChips(p, pins)}</span>` : ""}
      </div></td>
      <td class="muted-2">${p.student_id}</td>
      <td class="nowrap">${attendanceSummary(p)}</td>
      <td class="nowrap">${payBadge(p)}</td>
      <td>${busSelect(p, "up", used)}</td>
      <td>${busSelect(p, "down", used)}</td>
      <td class="muted-2" style="max-width:14rem"><span class="row" style="gap:6px">${legBadges(p)}<span>${esc(p.note) || (p.legs.up || p.legs.down ? "" : "—")}</span></span></td>
    </tr>`;
    let body;
    if (base.length === 0) body = `<tr><td colspan="7" class="empty">${searching ? `‘${esc(ui.regQuery)}’ 검색 결과가 없습니다.` : "순장/순원이 없습니다."}</td></tr>`;
    else if (searching || ui.regTab === "all") body = D.campuses.map((c) => {
      const members = sorted(base.filter((p) => p.campus_id === c.id));
      return members.length ? `<tr class="group"><td colspan="7">${c.name} <span class="muted-2 num">${members.length}명</span></td></tr>${members.map(row).join("")}` : "";
    }).join("");
    else body = sorted(base).map(row).join("");

    const tab = (id, label, n) => `<button type="button" class="tab" data-act="ui" data-key="regTab" data-val="${id}" aria-pressed="${ui.regTab === id}">${label} <span class="num">${n}</span></button>`;
    return `<div class="page" style="gap:20px">
      <div class="page-head"><h2>전체 순장/순원</h2><p>캠퍼스별 신청·납부·배차 현황 · 배정 수정·제외 가능</p>
        ${pending ? `<p class="warn" style="margin-top:4px">타지구 차량 <b>확정 대기 ${pending}건</b> — 그동안 우리 버스 좌석을 잡아두고 있습니다. <b>이동수단</b> 화면에서 확정하면 자리가 자동으로 반납됩니다.</p>` : ""}
      </div>
      ${msgBox()}
      <div><label class="field" for="reg-q">이름·학번 검색</label><input id="reg-q" type="search" data-input="regQuery" value="${esc(ui.regQuery)}" placeholder="이름·학번 검색"></div>
      <div class="row" style="gap:6px${searching ? ";opacity:.5;pointer-events:none" : ""}">
        ${tab("all", "전체", L.length)}${D.campuses.map((c) => tab(c.id, c.name, L.filter((p) => p.campus_id === c.id).length)).join("")}
      </div>
      ${searching ? `<p class="small muted">‘${esc(ui.regQuery)}’ 검색 — ${base.length}명</p>` : ""}
      <section class="card"><div class="table-wrap" id="reg-scroll"><table style="min-width:1040px">
        <thead><tr><th>이름</th><th>학번</th><th>참석/일정</th><th>납부</th><th>상행 배차</th><th>하행 배차</th><th>비고</th></tr></thead>
        <tbody>${body}</tbody></table></div></section>
      <p class="small muted-2">상행·하행 호차를 직접 바꿀 수 있습니다. 변경은 즉시 저장됩니다(둘러보기에서는 새로고침하면 처음 상태로 돌아갑니다). 취소해도 기록은 남고 좌석만 반납됩니다.</p>
    </div>`;
  }

  // ── 3. 자동 배차 — batch/page.tsx + components/admin/batch-panel.tsx ──
  function pinStatus(dir) {
    let pins = 0, stale = 0;
    for (const b of D.buses) for (const id of new Set([b.pins[dir].driver, ...b.pins[dir].fixed].filter(Boolean))) {
      pins++;
      const p = find(D.people, id);
      if (p && !p.cancelled && p.bus[dir] !== b.id) stale++;
    }
    return { pins, stale };
  }

  function batch() {
    const L = live();
    const used = seatUsed();
    const stat = (dir) => {
      const part = L.filter((p) => p.trip[dir] != null);
      const un = part.filter((p) => p.bus[dir] == null).sort((a, b) => a.name.localeCompare(b.name, "ko"));
      return { part: part.length, assigned: part.length - un.length, un };
    };
    const S = { up: stat("up"), down: stat("down") };
    const P = { up: pinStatus("up"), down: pinStatus("down") };
    const staleText = ["up", "down"].filter((d) => P[d].stale > 0).map((d) => `${DIR[d]} ${P[d].stale}명`).join(", ");

    const runCard = (dir) => `<section class="card card-body">
      <div class="between" style="align-items:center"><span class="row">${I[dir]} ${DIR_LONG[dir]}</span>
        <button type="button" class="btn" data-act="ask-run" data-dir="${dir}"${ui.pending ? " disabled" : ""}>${I.play}${ui.pending === dir ? "계산 중…" : "배차 실행"}</button></div>
      <div class="row" style="gap:16px;margin-top:12px">
        <span class="muted">대상 <b class="num" style="color:var(--fg)">${S[dir].part}</b></span>
        <span class="ok">배정 <b class="num">${S[dir].assigned}</b></span>
        <span class="${S[dir].un.length ? "warn" : "muted-2"}">미배정 <b class="num">${S[dir].un.length}</b></span>
      </div></section>`;

    const unList = (dir) => card(`${DIR[dir]} 미배정`, `${S[dir].un.length}명 — 배차 후 남은 인원`, S[dir].un.length === 0
      ? `<p class="card-body ok">미배정 없음 ✓</p>`
      : `<div class="list" id="un-${dir}">${S[dir].un.map((p) => `<div><span>${esc(p.name)} <span class="small muted-2">${campusName(p.campus_id)} · ${p.student_id} · ${tripLabel(p.trip[dir])}</span></span>${busSelect(p, dir, used, "호차 배정…")}</div>`).join("")}</div>`);

    const r = ui.result;
    const resultCard = r ? card("실행 결과", DIR[r.dir], `<div class="card-body stack" role="status">
      <div class="row">${badge(r.errors.length ? "warning" : "success", r.errors.length ? "경고 포함" : "성공")}<span class="num">배정 ${r.total}명</span><span class="small muted-2">빈 좌석 ${r.empty}석 · ${r.ms}ms</span></div>
      <div class="grid g3" style="gap:12px">${r.byBus.map(([b, ps]) => {
        const camps = new Map();
        for (const p of ps) camps.set(campusName(p.campus_id), (camps.get(campusName(p.campus_id)) || 0) + 1);
        return `<div style="background:var(--surface-2);border-radius:8px;padding:12px"><div class="between"><span>${b.name} <span class="small muted-2">${tripLabel(b.trip[r.dir])}</span></span><span class="num">${ps.length}/${b.capacity}</span></div>${bar(ps.length, b.capacity, ps.length >= b.capacity ? "warning" : "")}<p class="small muted" style="margin-top:6px">${[...camps].sort((x, y) => y[1] - x[1]).map(([n, k]) => `${n} ${k}`).join(" · ")}</p></div>`;
      }).join("")}</div>
      ${r.errors.length ? `<ul class="warn" style="margin:0;padding-left:20px">${r.errors.map((e) => `<li>${esc(e)}</li>`).join("")}</ul>` : ""}
      <p class="small muted">결과는 <a href="#/admin/buses">호차·탑승자</a>와 임역원의 <a href="#/campus/buses">배정 호차 조회</a>에 바로 반영됩니다.</p>
    </div>`) : "";

    const dlg = ui.ask ? `<dialog id="confirm" aria-labelledby="dlg-t">
      <div class="dlg-body"><h3 id="dlg-t">${DIR[ui.ask]} 배차를 다시 실행할까요?</h3>
      <p>${DIR[ui.ask]} 배차를 새로 계산하며 수동으로 옮긴 배정도 덮어씁니다.\n\n배정을 유지할 사람은 먼저 호차 화면에서 '고정 탑승자'로 지정하세요.</p></div>
      <div class="dlg-foot"><button type="button" class="btn secondary" data-act="ask-cancel" autofocus>취소</button><button type="button" class="btn danger" data-act="run">배차 다시 실행</button></div>
    </dialog>` : "";

    return `<div class="page">
      <div class="page-head"><h2>배차 실행</h2><p>버튼을 누르면 전체 인원을 호차에 자동으로 나눠 배정합니다. 같은 캠퍼스는 되도록 같은 호차로, 호차는 정원까지 꽉 채워 미배정이 없게 합니다. 상행·하행은 따로 실행합니다.</p></div>
      ${msgBox()}
      <div class="notice"><b>권장 순서</b> ① 호차 화면에서 차량순장·고정탑승을 먼저 지정 → ② 여기서 배차 실행 → ③ 결과 확인. 고정 지정을 <b>배차 실행 후</b>에 바꾸면 다시 실행해야 반영됩니다. <span class="muted">(현재 고정: 상행 ${P.up.pins}명 · 하행 ${P.down.pins}명)</span></div>
      ${staleText ? `<div class="notice warning row" style="flex-wrap:nowrap;align-items:flex-start">${I.alert}<span><b>재배차 필요</b> — 차량순장·고정탑승 지정이 현재 배차 결과에 반영되지 않았습니다 (${staleText}). 해당 방향 <b>배차 실행</b>을 다시 눌러주세요.</span></div>` : ""}
      ${S.up.un.length || S.down.un.length ? `<div class="notice warning">마지막 배차 뒤에 들어온 신청이 있습니다. <b>배차 실행</b>을 누르면 미배정 인원까지 다시 나눕니다. 직접 배정하려면 아래 목록에서 호차를 고르세요.</div>` : ""}
      <div class="grid g2" style="gap:20px">${runCard("up")}${runCard("down")}</div>
      <p class="small muted-2 row" style="gap:4px">${I.clock} 마지막 배차: ${fmt(D.lastBatchAt)}</p>
      ${resultCard}
      <div class="grid g2" style="gap:20px">${unList("up")}${unList("down")}</div>
      ${card("실행 이력", "최근 8회", `<div style="overflow-x:auto"><table><thead><tr><th>시각</th><th>방향</th><th>결과</th><th>배정</th><th>소요</th></tr></thead><tbody>
        ${D.runs.map((x) => `<tr><td>${fmt(x.run_at)}</td><td class="muted">${DIR[x.dir]}</td><td>${badge(x.success ? "success" : "danger", x.success ? "성공" : "실패")}</td><td class="num">${x.total_assigned}</td><td class="num muted-2">${x.elapsed_ms}ms</td></tr>`).join("")}
      </tbody></table></div>`)}
      ${dlg}
    </div>`;
  }

  // ── 4. 호차·탑승자 — buses/page.tsx + components/admin/buses-panel.tsx ──
  function buses() {
    const dir = ui.busView;
    const L = live();
    const trips = D.trips.filter((t) => t.direction === dir);
    const busCard = (b, dayText) => {
      const pax = sortRoster(L.filter((p) => p.bus[dir] === b.id));
      const cap = b.capacity, filled = pax.length;
      const pins = b.pins[dir];
      const pool = L.filter((p) => p.trip[dir] === b.trip[dir]).sort((x, y) => x.name.localeCompare(y.name, "ko"));
      const dist = new Map();
      for (const p of pax) dist.set(campusName(p.campus_id), (dist.get(campusName(p.campus_id)) || 0) + 1);
      const fixed = pins.fixed.map((id) => find(D.people, id));
      return `<section class="card">
        <div class="bus-head"><div class="row">${I.bus}<div><h3>${b.name}</h3><p class="small muted">${dayText}</p></div></div>
          ${badge(filled > cap ? "danger" : filled >= cap ? "warning" : "success", `${filled} / ${cap}석`)}</div>
        <div class="card-body stack" style="--gap:16px">
          <div class="seats" aria-label="좌석 ${filled}/${cap}">${Array.from({ length: Math.max(cap, filled) }, (_, i) => `<i class="${i < filled ? (i >= cap ? "over" : "on") : ""}"></i>`).join("")}</div>
          <div class="between" style="align-items:center"><span class="small muted row" style="gap:6px">${I.star} ${DIR[dir]} 차량순장</span>
            <select id="drv-${b.id}-${dir}" data-change="driver" data-bus="${b.id}" data-dir="${dir}" aria-label="${b.name} ${DIR[dir]} 차량순장" style="max-width:12rem">
              <option value="">미지정</option>${pool.map((p) => `<option value="${p.id}"${p.id === pins.driver ? " selected" : ""}>${esc(p.name)} (${campusName(p.campus_id)})</option>`).join("")}
            </select></div>
          <div><p class="small muted row" style="gap:6px;margin-bottom:6px">${I.pin} 고정 탑승자 (${fixed.length})</p>
            <div class="row" style="gap:6px">${fixed.length ? fixed.map((p) => badge("primary", esc(p.name), false)).join("") : '<span class="small muted-2">없음</span>'}</div></div>
          ${dist.size ? `<p class="small muted row" style="gap:4px 12px">${[...dist].sort((a, c) => c[1] - a[1]).map(([n, k]) => `<span>${n} <b style="color:var(--fg);font-weight:500">${k}</b></span>`).join("")}</p>` : ""}
          <details class="roster"><summary>전체 명단 (${filled}) ▾</summary>
            <ol>${pax.length ? pax.map((p) => `<li>${esc(p.name)} <span class="small muted-2">${campusName(p.campus_id)} · ${p.student_id}</span>${p.id === pins.driver ? ` ${I.star}` : ""}${pins.fixed.includes(p.id) ? ` ${I.pin}` : ""}</li>`).join("") : '<li style="list-style:none" class="muted-2">배정된 순장/순원이 없습니다.</li>'}</ol>
          </details>
        </div></section>`;
    };
    return `<div class="page" style="gap:20px">
      <div class="page-head"><h2>호차 배차 현황</h2><p>${D.buses.length}대 · 상행/하행 명단 · 차량순장·고정 탑승자 지정(상행·하행 각각)</p></div>
      ${msgBox()}
      <div class="row">${seg("busView", "up", "상행 보기 (올라갈 때)")}${seg("busView", "down", "하행 보기 (내려올 때)")}</div>
      ${trips.map((t) => {
        const tb = D.buses.filter((b) => b.trip[dir] === t.id);
        const dayText = dir === "up" ? `${t.label} 출발` : `${t.label} (내려올 때)`;
        return tb.length ? `<section><h3 class="small muted" style="font-size:14px;margin-bottom:12px">${dayText} · ${tb.length}대${dir === "down" ? " (상행과 독립 배차)" : ""}</h3>
          <div class="grid g2" style="gap:20px;align-items:start">${tb.map((b) => busCard(b, dayText)).join("")}</div></section>` : "";
      }).join("")}
    </div>`;
  }

  // ── 5. 임역원: 순장·순원 명단 — app/campus/page.tsx + components/campus/registration-grid* ──
  function campusRoster() {
    const c = find(D.campuses, ui.campusId);
    const mine = D.people.filter((p) => p.campus_id === c.id);
    const active = mine.filter((p) => !p.cancelled);
    // 통계는 lib/registrations/view.ts summarizeRegistrations 와 같은 규칙
    const st = { paid: 0, unpaid: 0, waived: 0, expected: 0, received: 0 };
    for (const p of active) {
      if (p.payment_status === "waived") { st.waived++; continue; }
      st.expected += feeOf(p);
      if (p.payment_status === "paid") { st.paid++; st.received += feeOf(p); } else st.unpaid++;
    }
    const rank = { unpaid: 0, waived: 1, paid: 2 };
    const visible = mine.filter((p) => ui.listView === "all" || (ui.listView === "cancelled") === p.cancelled)
      .sort((a, b) => rank[a.payment_status] - rank[b.payment_status]);
    const missing = active.filter((p) => (p.trip.up == null && !p.legs.up) || (p.trip.down == null && !p.legs.down)).length;
    const tripSel = (p, dir) => `<label class="row small" style="gap:6px;flex-wrap:nowrap"><span class="muted-2">${DIR[dir]}</span>
      <select id="tr-${p.id}-${dir}" data-change="trip" data-id="${p.id}" data-dir="${dir}" aria-label="${esc(p.name)} ${DIR[dir]} 편"${p.cancelled ? " disabled" : ""}>
        <option value="">이용 안 함</option>${D.trips.filter((t) => t.direction === dir).map((t) => `<option value="${t.id}"${t.id === p.trip[dir] ? " selected" : ""}>${t.label}</option>`).join("")}
      </select></label>`;
    const paySel = (p) => feeOf(p) === 0 ? badge("", "해당없음") : `<select id="pay-${p.id}" data-change="pay" data-id="${p.id}" aria-label="${esc(p.name)} 납부"${p.cancelled ? " disabled" : ""}>
      ${[["unpaid", "미납"], ["paid", "완납"], ["waived", "면제"]].map(([v, l]) => `<option value="${v}"${v === p.payment_status ? " selected" : ""}>${l}</option>`).join("")}</select>`;
    const cell = (id) => (id == null ? '<span style="color:var(--border-2)">—</span>' : busName(id));
    const dot = (color, label, n) => `<span class="row" style="gap:6px"><i style="width:6px;height:6px;border-radius:50%;background:${color}"></i>${label} <b class="num" style="color:var(--fg);font-weight:500">${n}</b></span>`;

    return `<div class="page" style="gap:16px">
      <div class="page-head"><p class="crumb">홈 › <span class="muted">순장/순원 관리</span></p><h2>${c.name} 캠퍼스</h2>
        <div class="row small muted" style="gap:4px 12px;margin-top:6px;font-size:14px"><span>참여 <b class="num" style="color:var(--fg)">${active.length}</b>명</span>
        ${mine.length > active.length ? `<span>취소 ${mine.length - active.length}명 · 취소 행에서 되돌릴 수 있습니다</span>` : ""}<span style="color:var(--border-2)">·</span>
        ${dot("var(--success)", "완납", st.paid)}${dot("var(--warning)", "미납", st.unpaid)}${dot("var(--muted)", "면제", st.waived)}</div>
      </div>
      ${msgBox()}
      <label class="row muted">명단 보기 <select id="list-view" data-change="ui" data-key="listView" style="font-size:14px;min-height:40px">
        ${[["active", `참여 중 ${active.length}명`], ["cancelled", `취소된 신청 ${mine.length - active.length}명 · 되돌리기`], ["all", `전체 ${mine.length}명`]].map(([v, l]) => `<option value="${v}"${v === ui.listView ? " selected" : ""}>${l}</option>`).join("")}
      </select></label>
      <div class="notice quiet"><p>상행(가는 편)과 하행(오는 편)을 각각 고릅니다. 한쪽만 이용하면 그 편만 고르고, 버스를 전혀 이용하지 않으면 두 편 모두 <b>이용 안 함</b>으로 둡니다. 부분 참석·편도는 <b>신청 추가</b>와 <b>정보 수정</b>에서 확정한 시작·종료 일시와 이동수단을 입력합니다. 수송 요청·수강신청은 선택 사항입니다.</p>
        ${missing ? `<p class="warn" style="margin-top:4px">이동수단 확인 필요 ${missing}명 — 정보 수정에서 버스를 이용하지 않는 방향의 이동수단을 선택해 주세요.</p>` : ""}</div>
      <section class="card" style="overflow:hidden"><div class="table-wrap" id="campus-scroll"><table style="min-width:980px">
        <thead><tr><th>이름</th><th>학번</th><th>버스 이용</th><th>비고</th><th>차량비</th><th>납부</th><th>상행 배차</th><th>하행 배차</th></tr></thead>
        <tbody>${visible.length ? visible.map((p) => `<tr class="${p.cancelled ? "cancelled" : ""}">
          <td class="nowrap"><span class="who">${esc(p.name)}</span>${p.cancelled ? `<br><span class="badge danger">취소</span> <span class="small muted-2">${esc(p.cancel_reason)}</span>` : ""}</td>
          <td class="muted-2">${p.student_id}</td>
          <td><div class="stack" style="--gap:4px">${tripSel(p, "up")}${tripSel(p, "down")}</div></td>
          <td class="muted-2" style="max-width:14rem"><span class="row" style="gap:6px">${legBadges(p)}<span>${esc(p.note)}</span></span></td>
          <td class="num ${p.payment_status === "waived" ? "muted-2" : ""}" style="${p.payment_status === "waived" ? "text-decoration:line-through" : ""}">₩${feeOf(p).toLocaleString("ko-KR")}</td>
          <td>${paySel(p)}</td><td>${cell(p.bus.up)}</td><td>${cell(p.bus.down)}</td></tr>`).join("") : `<tr><td colspan="8" class="empty">해당하는 신청이 없습니다.</td></tr>`}</tbody>
      </table></div>
      <div class="table-foot"><span>예상 수입 <b class="num" style="color:var(--fg)">₩${st.expected.toLocaleString("ko-KR")}</b></span><span>수령 <b class="num ok">₩${st.received.toLocaleString("ko-KR")}</b></span><span>잔액 <b class="num warn">₩${(st.expected - st.received).toLocaleString("ko-KR")}</b></span>
        <span class="muted-2 row" style="gap:4px;margin-left:auto">${I.clock} 선택 항목은 바로 저장 · 둘러보기는 새로고침하면 처음 상태로</span></div></section>
    </div>`;
  }

  // ── 6. 임역원: 배정 호차 조회 — app/campus/buses/page.tsx + components/attendance/* ──
  function campusBuses() {
    const dir = ui.campusDir;
    const mine = live().filter((p) => p.campus_id === ui.campusId);
    const groups = D.buses.map((b) => [b, sortRoster(mine.filter((p) => p.bus[dir] === b.id))]).filter(([, m]) => m.length);
    const pick = ui.campusBus === "" ? null : Number(ui.campusBus);
    const shown = pick == null ? groups : groups.filter(([b]) => b.id === pick);
    const checkLabel = dir === "up" ? "출발 버스" : "귀가";
    const waiting = mine.filter((p) => (p.trip.up != null && p.bus.up == null) || (p.trip.down != null && p.bus.down == null));
    const busBtn = (val, label) => `<button type="button" class="seg" data-act="ui" data-key="campusBus" data-val="${val}" aria-pressed="${ui.campusBus === val}">${ui.campusBus === val ? I.check : ""}${label}</button>`;

    return `<div class="page">
      <div class="page-head"><h2>호차 조회</h2><p>우리 캠퍼스 순장/순원의 상행(가는 편)·하행(오는 편) 배차 결과입니다. 이 화면은 조회 전용이며, 탑승 확인은 차량 순장·총단 운영자가 합니다.</p></div>
      <div class="stack" style="border-bottom:1px solid var(--border);padding-bottom:8px">
        <div class="row" style="gap:6px"><button type="button" class="seg" data-act="campus-dir" data-val="up" aria-pressed="${dir === "up"}">${I.up}${dir === "up" ? I.check : ""}상행 (올라갈 때)</button><button type="button" class="seg" data-act="campus-dir" data-val="down" aria-pressed="${dir === "down"}">${I.down}${dir === "down" ? I.check : ""}하행 (내려올 때)</button></div>
        ${groups.length > 1 ? `<div class="row" style="gap:6px">${busBtn("", "전체")}${groups.map(([b, m]) => busBtn(String(b.id), `${b.name} <span class="small num">0/${m.length}</span>`)).join("")}</div>` : ""}
      </div>
      ${groups.length === 0 && waiting.length === 0 ? `<section class="card card-body muted">아직 등록된 순장/순원이 없거나 배차 전입니다.</section>` : ""}
      ${shown.length ? `<section class="stack"><h3 class="small muted row" style="font-size:14px;gap:6px">${I[dir]}${dir === "up" ? "상행 명단 (올라갈 때)" : "하행 명단 (내려올 때)"} <span class="small muted-2">— ${checkLabel} 현황 · 행사 전이라 아직 체크 전입니다</span></h3>
        <div class="cards-auto">${shown.map(([b, members]) => `<section class="card" style="overflow:hidden">
          <div class="between" style="align-items:center;padding:12px 16px;border-bottom:1px solid var(--border)"><span class="row" style="gap:8px;font-weight:600">${I.bus}${b.name}<span class="small muted-2" style="font-weight:400">${dir === "up" ? `${tripLabel(b.trip.up)} 출발` : "하행 (내려올 때)"}</span></span>${badge("primary", `${checkLabel} 0/${members.length}`, false)}</div>
          <ul class="people">${members.map((p) => `<li><span class="who"><span class="ring" aria-hidden="true"></span><span class="nm">${esc(p.name)}</span></span><span class="small muted-2">${p.student_id}</span></li>`).join("")}</ul>
        </section>`).join("")}</div></section>` : ""}
      ${waiting.length ? `<section class="stack"><h3 class="small muted row" style="font-size:14px;gap:6px"><span class="warn">${I.clock}</span> 배차 대기 (${waiting.length}명)</h3>
        <section class="card">${waiting.map((p) => `<div class="between" style="align-items:center;padding:10px 20px;border-top:1px solid var(--border)"><span style="font-size:16px">${esc(p.name)}</span><span class="row small muted-2" style="gap:6px">${p.student_id}${p.trip.up != null && p.bus.up == null ? badge("warning", "상행 대기", false) : ""}${p.trip.down != null && p.bus.down == null ? badge("warning", "하행 대기", false) : ""}</span></div>`).join("")}</section>
        <p class="small muted-2">배차는 총단이 합니다. 총단 화면의 <a href="#/admin/batch">자동 배차</a>를 실행하면 여기서 사라집니다.</p></section>` : ""}
    </div>`;
  }

  // ── 라우팅 · 그리기 ─────────────────────────────────────
  const ROUTES = { "/admin": dashboard, "/admin/registrations": registrations, "/admin/batch": batch, "/admin/buses": buses, "/campus": campusRoster, "/campus/buses": campusBuses };
  const SCROLL_KEEP = ["reg-scroll", "campus-scroll", "un-up", "un-down"];

  function render() {
    let route = location.hash.slice(1);
    if (!ROUTES[route]) route = "/admin";
    const active = document.activeElement;
    const focusId = active && active.id;
    const caret = active && typeof active.selectionStart === "number" ? active.selectionStart : null;
    const scroll = Object.fromEntries(SCROLL_KEEP.map((id) => [id, document.getElementById(id)?.scrollTop || 0]));

    const campus = route.startsWith("/campus");
    document.getElementById("app").innerHTML = (campus ? campusShell : adminShell)(route, ROUTES[route]());
    for (const a of document.querySelectorAll(".demo-banner nav a")) {
      if ((a.dataset.role === "campus") === campus) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    document.title = `${(campus ? CAMPUS_NAV : ADMIN_NAV).flatMap(([, items]) => items).find(([, href]) => href === `#${route}`)?.[0] ?? "Carbus"} · Carbus 둘러보기`;

    for (const id of SCROLL_KEEP) { const el = document.getElementById(id); if (el) el.scrollTop = scroll[id]; }
    const again = focusId && document.getElementById(focusId);
    if (again) {
      again.focus({ preventScroll: true });
      if (caret != null && again.setSelectionRange) again.setSelectionRange(caret, caret);
    }
    if (ui.ask) document.getElementById("confirm")?.showModal();
    document.documentElement.dataset.rendered = route;
  }

  const ACTIONS = {
    ui(el) { ui[el.dataset.key] = el.dataset.val; },
    "campus-dir"(el) { ui.campusDir = el.dataset.val; ui.campusBus = ""; },
    "ask-run"(el) { ui.ask = el.dataset.dir; },
    "ask-cancel"() { ui.ask = null; },
    run() {
      const dir = ui.ask;
      ui.ask = null;
      ui.pending = dir;
      ui.result = null;
      setTimeout(() => {
        const t0 = performance.now();
        const res = runBatch(D.people, D.buses, dir, tripLabel);
        applyBatch(D.people, dir, res);
        const ms = Math.max(1, Math.round(performance.now() - t0));
        D.lastBatchAt = new Date().toISOString();
        D.runs = [{ run_at: D.lastBatchAt, dir, success: true, total_assigned: res.total_assigned, elapsed_ms: ms }, ...D.runs].slice(0, 8);
        const byBus = D.buses.filter((b) => b.trip[dir] != null).map((b) => [b, D.people.filter((p) => !p.cancelled && p.bus[dir] === b.id)]);
        ui.result = { dir, total: res.total_assigned, empty: res.empty_seats, errors: res.errors, ms, byBus };
        ui.pending = false;
        render();
      }, 600);
    },
  };

  const CHANGES = {
    ui(el) { ui[el.dataset.key] = el.value; },
    campus(el) { ui.campusId = el.value; ui.campusBus = ""; },
    assign(el) {
      const p = find(D.people, el.dataset.id);
      p.bus[el.dataset.dir] = el.value === "" ? null : Number(el.value);
    },
    driver(el) {
      const b = find(D.buses, Number(el.dataset.bus));
      const dir = el.dataset.dir;
      const id = el.value || null;
      const elsewhere = id && D.buses.find((x) => x !== b && (x.pins[dir].driver === id || x.pins[dir].fixed.includes(id)));
      if (elsewhere) {
        ui.msg = { type: "err", text: `${find(D.people, id).name}는 이미 ${DIR[dir]} ${elsewhere.name}에 고정되어 있습니다 (먼저 해제하세요)` };
        return;
      }
      b.pins[dir].driver = id;
      ui.msg = { type: "ok", text: id ? `${b.name} ${DIR[dir]} 차량순장: ${find(D.people, id).name} — 자동 배차를 다시 실행해야 반영됩니다` : `${b.name} ${DIR[dir]} 차량순장 해제` };
    },
    trip(el) {
      const p = find(D.people, el.dataset.id);
      const dir = el.dataset.dir;
      const v = el.value === "" ? null : Number(el.value);
      p.trip[dir] = v;
      p.bus[dir] = null; // 편이 바뀌면 그 방향 좌석은 반납된다
      if (v != null) p.legs[dir] = null;
      ui.msg = { type: "ok", text: `${p.name} ${DIR[dir]}: ${v == null ? "이용 안 함" : tripLabel(v)} — 저장됨. 배차는 총단이 다시 지정합니다.` };
    },
    pay(el) { find(D.people, el.dataset.id).payment_status = el.value; },
  };

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (!el || el.disabled) return;
    ACTIONS[el.dataset.act](el);
    render();
  });
  document.addEventListener("change", (e) => {
    const el = e.target.closest("[data-change]");
    if (!el) return;
    CHANGES[el.dataset.change](el);
    render();
  });
  // 한글 입력 중(조합 중)에는 다시 그리지 않는다 — 그리면 조합이 끊긴다.
  document.addEventListener("input", (e) => {
    const el = e.target.closest("[data-input]");
    if (!el) return;
    ui[el.dataset.input] = el.value;
    if (!e.isComposing) render();
  });
  document.addEventListener("compositionend", (e) => {
    const el = e.target.closest("[data-input]");
    if (!el) return;
    ui[el.dataset.input] = el.value;
    render();
  });
  // Esc 로 확인창을 닫으면 상태도 같이 비운다.
  document.addEventListener("cancel", (e) => { if (e.target.id === "confirm") ui.ask = null; }, true);
  window.addEventListener("hashchange", () => { ui.msg = null; render(); window.scrollTo(0, 0); });
  render();
})();
