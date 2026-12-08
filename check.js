// 가상 데이터와 배차 엔진 자체 점검: `node check.js`
const assert = require("node:assert");
const { buildDemo, runBatch, applyBatch } = require("./data.js");

const a = buildDemo();
const b = buildDemo();
const strip = (d) => JSON.stringify({ ...d, runs: d.runs.map((r) => ({ ...r, run_at: 0 })), lastBatchAt: 0 });
assert.equal(strip(a), strip(b), "같은 시드면 매번 같은 데이터");
assert.ok(a.people.length >= 290 && a.people.length <= 310, "약 300명");
assert.ok(a.people.some((p) => p.trip.up == null && p.trip.down == null), "버스 미이용자 있음");
assert.ok(a.people.some((p) => p.late && (p.bus.up == null || p.bus.down == null)), "마지막 배차 뒤 신청자는 미배정");

const label = (id) => a.trips.find((t) => t.id === id).label;
for (const dir of ["up", "down"]) {
  const res = runBatch(a.people, a.buses, dir, label);
  applyBatch(a.people, dir, res);
  assert.deepEqual(res.errors, [], `${dir} 경고 없음`);
  for (const p of a.people) {
    const riding = !p.cancelled && p.trip[dir] != null;
    assert.equal(p.bus[dir] != null, riding, `${p.name} ${dir}: 타는 사람만 배정`);
    if (riding) assert.equal(a.buses.find((x) => x.id === p.bus[dir]).trip[dir], p.trip[dir], "신청한 편의 호차에만");
  }
  for (const bus of a.buses) {
    const n = a.people.filter((p) => p.bus[dir] === bus.id).length;
    assert.ok(n <= bus.hard_cap, `${bus.name} ${dir} 보조석 초과 없음`);
    for (const id of [bus.pins[dir].driver, ...bus.pins[dir].fixed]) {
      assert.equal(a.people.find((p) => p.id === id).bus[dir], bus.id, "고정 인원은 그 호차");
    }
  }
}
console.log("ok", a.people.length, "명");
