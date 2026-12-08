/*
 * 가상 데이터 + 배차 엔진.
 *
 * 실제 운영 자료는 한 줄도 쓰지 않는다. 사람·학번·납부·이동수단은 전부 아래
 * 고정 시드(SEED)에서 만들어지므로, 페이지를 열 때마다 똑같은 300명이 나온다.
 * 캠퍼스·운행편 이름·지구 이름은 공개 저장소의 마이그레이션 파일(campuses·
 * departure_slots·org_units 시드)에 있는 값만 쓴다.
 *
 * 배차 엔진은 carbus-web `lib/batch/engine.ts` 의 규칙을 줄여 옮긴 것이다:
 *   ① 차량순장·고정 탑승자를 먼저 그 호차에 고정
 *   ② 차량순장 캠퍼스를 그 호차에 정원까지 먼저 채움
 *   ③ 남은 인원은 캠퍼스 큰 순으로, 통째로 들어가는 호차 중 잔여 최소(best-fit)
 *   ④ 안 들어가면 잔여 큰 호차부터 나눠 담되 1명 조각은 만들지 않음
 *   ⑤ 정원(44)이 차면 보조석(45)까지, 그래도 넘치면 미배정
 * 짐차 후순위(fill_priority)·간사 차량·응집 면제는 이 둘러보기에 없어 뺐다.
 */
(function (root) {
  "use strict";

  const SEED = 20261208;

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 이름은 일부러 「가나다」 음절로만 만든다 — 실존 인물처럼 보이지 않게.
  const SURNAMES = "가나다라마바사아자카타파".split("");
  const GIVEN = "나다라루리마미보소시오유차하".split("");

  // 공개 마이그레이션(20260520020000_initial_schema.sql)의 캠퍼스 순서. 인원은 가상.
  const CAMPUSES = [
    ["전남대", 70], ["조선대", 50], ["호남대", 28], ["광주교육대", 24],
    ["광주대", 22], ["광주여대", 18], ["서영대", 14], ["송원대", 14],
    ["광주보건대", 16], ["동신대", 20], ["남부대", 12], ["동강대", 12],
  ].map(([name, size], i) => ({ id: "c" + (i + 1), name, size, display_order: i }));

  // 운행편. 상행 이름은 공개 마이그레이션의 departure_slots 시드에서 가져왔다.
  const TRIPS = [
    { id: 1, direction: "up", label: "화 오전 9시", display_order: 1 },
    { id: 2, direction: "up", label: "화 오후 7시", display_order: 2 },
    { id: 3, direction: "down", label: "금 오후 1시", display_order: 3 },
  ];

  // 타지구 차량을 얻어 탈 때 고르는 지구 (공개 마이그레이션 org_units 시드 일부).
  const UNITS = ["서울동1", "인천지구", "대전지구", "전주지구", "부산지구", "목포지구", "순천여수", "대구지구"];

  const ROLE_LABELS = [
    { label: "총단", color: "#6d28d9" },
    { label: "차량 순장", color: "#b45309" },
    { label: "고정 탑승자", color: "#1f3a5f" },
  ];

  function buildDemo() {
    const rng = mulberry32(SEED);
    const pick = (arr) => arr[Math.floor(rng() * arr.length)];
    const shuffle = (arr) => {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const weighted = (pairs) => {
      const total = pairs.reduce((s, [, w]) => s + w, 0);
      let r = rng() * total;
      for (const [v, w] of pairs) if ((r -= w) < 0) return v;
      return pairs[pairs.length - 1][0];
    };

    const used = new Set();
    const newName = () => {
      for (;;) {
        const n = pick(SURNAMES) + pick(GIVEN) + pick(GIVEN);
        if (!used.has(n)) { used.add(n); return n; }
      }
    };
    const otherLeg = (modes) => {
      const mode = pick(modes);
      return { mode, status: "confirmed", via: mode === "other_district" ? pick(UNITS) : null };
    };

    const people = [];
    let seq = 0;
    for (const c of CAMPUSES) {
      for (let k = 0; k < c.size; k++) {
        const upTrip = rng() < 0.68 ? 1 : 2;
        const p = {
          id: "p" + String(++seq).padStart(3, "0"),
          name: newName(),
          student_id: weighted([["20", 1], ["21", 2], ["22", 4], ["23", 6], ["24", 7], ["25", 8], ["26", 9]]),
          campus_id: c.id,
          trip: { up: upTrip, down: 3 },
          bus: { up: null, down: null },
          legs: { up: null, down: null }, // null = 우리 버스(기본값)
          payment_status: "unpaid",
          roles: [],
          note: "",
          cancelled: false,
          cancel_reason: null,
          late: false,
        };
        const r = rng();
        if (r < 0.70) {
          p.note = pick(["", "", "", "", "", "", "", "앞좌석 희망", "짐 많음"]);
        } else if (r < 0.76) { // 편도 상행 — 올 때는 다른 수단
          p.trip.down = null;
          p.legs.down = otherLeg(["own_car", "other_district", "ktx"]);
          p.note = pick(["금 오전 먼저 귀가", "", "가족 차로 귀가"]);
        } else if (r < 0.81) { // 편도 하행 — 갈 때는 따로 합류
          p.trip.up = null;
          p.legs.up = otherLeg(["ktx", "own_car"]);
          p.note = pick(["수 저녁 합류", "수업 후 목 오전 합류", ""]);
        } else if (r < 0.85) { // 타지구 차량 확정 대기 — 무산되면 타야 하므로 좌석은 잡아 둔다
          const dir = rng() < 0.5 ? "up" : "down";
          p.legs[dir] = { mode: "other_district", status: "pending", via: pick(UNITS) };
        } else { // 버스 미이용
          p.trip.up = null;
          p.trip.down = null;
          p.legs.up = otherLeg(["other_district", "own_car", "ktx"]);
          p.legs.down = rng() < 0.7 ? { ...p.legs.up } : otherLeg(["own_car", "ktx", "other_district"]);
        }
        if (feeOf(p) > 0) p.payment_status = weighted([["paid", 68], ["unpaid", 27], ["waived", 5]]);
        people.push(p);
      }
    }

    // 취소 5명, 마지막 배차 뒤에 들어온 신청 12명.
    const shuffled = shuffle(people);
    for (const p of shuffled.filter((x) => x.trip.up != null).slice(0, 5)) {
      p.cancelled = true;
      p.cancel_reason = "개인 사정으로 불참";
      p.payment_status = "unpaid";
    }
    for (const p of shuffled.filter((x) => !x.cancelled && (x.trip.up != null || x.trip.down != null)).slice(-12)) p.late = true;

    const buses = [1, 2, 3, 4, 5, 6].map((n) => ({
      id: n,
      name: n + "호차",
      capacity: 44,
      hard_cap: 45,
      trip: { up: n <= 4 ? 1 : 2, down: 3 },
      pins: { up: { driver: null, fixed: [] }, down: { driver: null, fixed: [] } },
    }));

    // 차량순장: 그 편을 왕복으로 타는 고학번 한 명씩 (상·하행 같은 사람).
    const steady = (p) => !p.cancelled && !p.late && !p.legs.up && !p.legs.down;
    const taken = new Set();
    for (const b of buses) {
      const pool = people.filter((p) => steady(p) && !taken.has(p.id) && p.trip.up === b.trip.up && p.trip.down === 3 && p.student_id <= "22");
      const d = pick(pool);
      taken.add(d.id);
      b.pins.up.driver = d.id;
      b.pins.down.driver = d.id;
    }
    // 총단 4명 — 1호차 고정 탑승자(상·하행).
    const staffPool = people.filter((p) => steady(p) && !taken.has(p.id) && p.trip.up === 1 && p.trip.down === 3);
    for (const p of shuffle(staffPool).slice(0, 4)) {
      p.roles.push("총단");
      buses[0].pins.up.fixed.push(p.id);
      buses[0].pins.down.fixed.push(p.id);
    }

    // 처음 상태 = 마지막 배차 결과. 그 뒤에 들어온 12명은 아직 미배정.
    const label = (id) => TRIPS.find((t) => t.id === id)?.label ?? `편 ${id}`;
    const runs = [];
    const now = Date.now();
    for (const dir of ["up", "down"]) {
      const res = runBatch(people.filter((p) => !p.late), buses, dir, label);
      applyBatch(people, dir, res);
      runs.unshift({ run_at: new Date(now - (dir === "up" ? 2 * 3600e3 + 180e3 : 2 * 3600e3)).toISOString(), dir, success: true, total_assigned: res.total_assigned, elapsed_ms: dir === "up" ? 41 : 37 });
    }
    runs.push({ run_at: new Date(now - 26 * 3600e3).toISOString(), dir: "up", success: true, total_assigned: 198, elapsed_ms: 44 });

    return {
      event: { name: "2027 겨울수련회 (예시)" },
      campuses: CAMPUSES.map(({ id, name, display_order }) => ({ id, name, display_order })),
      trips: TRIPS,
      units: UNITS,
      roleLabels: ROLE_LABELS,
      buses,
      people,
      runs,
      lastBatchAt: runs[0].run_at,
    };
  }

  /** 참가비: 왕복 5만, 편도 2만 5천, 미이용 0 (공개 스키마의 fee 계산식). */
  function feeOf(p) {
    const n = (p.trip.up != null) + (p.trip.down != null);
    return n === 2 ? 50000 : n === 1 ? 25000 : 0;
  }

  /**
   * 한 방향 배차. 사람 목록·호차는 바꾸지 않고 결과만 돌려준다(순수 함수).
   * @returns {{assignments: Map<string, number>, errors: string[], total_assigned: number, empty_seats: number}}
   */
  function runBatch(people, buses, dir, tripLabel) {
    const dirText = dir === "up" ? "상행" : "하행";
    const errors = [];
    const out = new Map();
    const live = people.filter((p) => !p.cancelled && p.trip[dir] != null);
    const byId = new Map(live.map((p) => [p.id, p]));
    const work = buses.filter((b) => b.trip[dir] != null).map((b) => ({ ...b, count: 0 }));
    const put = (p, b) => { out.set(p.id, b.id); b.count++; };

    // ① 고정 배정 (차량순장 + 고정 탑승자)
    const pinned = new Set();
    for (const b of work) {
      const ids = [b.pins[dir].driver, ...b.pins[dir].fixed].filter(Boolean);
      for (const id of new Set(ids)) {
        const p = byId.get(id);
        if (!p) continue;
        if (pinned.has(id)) { errors.push(`${dirText} 고정 중복: 같은 인원이 여러 호차에 지정됨 (${p.name})`); continue; }
        if (p.trip[dir] !== b.trip[dir]) { errors.push(`고정 배정 편 불일치: ${p.name} (${tripLabel(p.trip[dir])} → ${b.name})`); continue; }
        if (b.count >= b.hard_cap) { errors.push(`${b.name} 정원 초과로 고정 배정 실패: ${p.name}`); continue; }
        put(p, b);
        pinned.add(id);
      }
    }

    // ② 편별로 채움
    const tripIds = [...new Set(work.map((b) => b.trip[dir]))];
    for (const tid of tripIds) {
      const tb = work.filter((b) => b.trip[dir] === tid);
      let pool = live.filter((p) => p.trip[dir] === tid && !pinned.has(p.id));
      if (pool.length === 0) continue;

      // ②-0 차량순장 캠퍼스 우선
      const taken = new Set();
      for (const b of tb) {
        const d = byId.get(b.pins[dir].driver);
        if (!d) continue;
        const same = pool.filter((p) => p.campus_id === d.campus_id && !taken.has(p.id));
        let take = Math.min(b.capacity - b.count, same.length);
        if (same.length - take === 1 && take > 1) take--; // 흘리는 조각이 1명 되지 않게
        for (const p of same.slice(0, take)) { put(p, b); taken.add(p.id); }
      }
      pool = pool.filter((p) => !taken.has(p.id));

      // ②-1 캠퍼스 큰 순
      const groups = new Map();
      for (const p of pool) (groups.get(p.campus_id) || groups.set(p.campus_id, []).get(p.campus_id)).push(p);
      let unassigned = 0;
      for (const members of [...groups.values()].sort((a, b) => b.length - a.length)) {
        let q = members;
        const left = (b) => b.capacity - b.count;
        const whole = tb.filter((b) => left(b) >= q.length).sort((a, b) => left(a) - left(b))[0];
        if (whole) { for (const p of q) put(p, whole); continue; }
        while (q.length > 0) {
          const b = tb.filter((x) => x.count < x.capacity).sort((a, c) => left(c) - left(a))[0];
          if (!b) break;
          let take = Math.min(left(b), q.length);
          if (q.length - take === 1 && take > 1) take--;
          for (const p of q.slice(0, take)) put(p, b);
          q = q.slice(take);
        }
        while (q.length > 0) { // 보조석
          const b = tb.filter((x) => x.count < x.hard_cap).sort((a, c) => (c.hard_cap - c.count) - (a.hard_cap - a.count))[0];
          if (!b) break;
          put(q[0], b);
          q = q.slice(1);
        }
        unassigned += q.length;
      }
      if (unassigned > 0) errors.push(`미배정: ${dirText} ${tripLabel(tid)} ${unassigned}명 (좌석 부족 — 호차 증편 필요)`);
    }

    const orphan = live.filter((p) => !pinned.has(p.id) && !tripIds.includes(p.trip[dir]));
    if (orphan.length > 0) errors.push(`미배정: 운행 호차 없는 ${dirText} 편 ${orphan.length}명 (호차 배정 필요)`);

    return {
      assignments: out,
      errors,
      total_assigned: out.size,
      empty_seats: work.reduce((s, b) => s + Math.max(0, b.capacity - b.count), 0),
    };
  }

  /** 배차 결과를 사람들에게 반영한다. 대상 밖 사람(취소·그 방향 미이용)은 비운다. */
  function applyBatch(people, dir, result) {
    for (const p of people) {
      if (p.cancelled || p.trip[dir] == null) { p.bus[dir] = null; continue; }
      p.bus[dir] = result.assignments.get(p.id) ?? null;
    }
  }

  const api = { buildDemo, runBatch, applyBatch, feeOf };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CarbusDemo = api;
})(this);
