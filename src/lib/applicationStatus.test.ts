/* eslint-disable no-console */
import { getOfficialApplicationLinkLabel, parseApplicationStatus } from "./applicationStatus";
import assert from "node:assert";

// 기준 테스트 일자: 2026-10-31
const refDate = new Date("2026-10-31T12:00:00+09:00");

// 1. 상시 접수 테스트
const always1 = parseApplicationStatus("상시신청 가능", refDate);
assert.strictEqual(always1.status, "always");
assert.strictEqual(always1.label, "상시 접수");

const always2 = parseApplicationStatus("예산 소진 시까지", refDate);
// Budget exhaustion alone does not prove that applications are currently open.
assert.strictEqual(always2.status, "unknown");

// 2. 이미 마감된 과거 일정 테스트
const past = parseApplicationStatus("2026.03.01 ~ 2026.05.31", refDate);
assert.strictEqual(past.status, "closed");
assert.strictEqual(past.label, "접수 마감");

// 3. 마감 임박 (7일 이내)
const soon = parseApplicationStatus("2026-10-01 ~ 2026-11-03", refDate);
assert.strictEqual(soon.status, "closing_soon");
assert.ok(soon.label.includes("마감 임박"));

// 4. 여유 있는 접수중 (> 7일)
const open = parseApplicationStatus("2026.10.15 ~ 2026.12.31", refDate);
assert.strictEqual(open.status, "open");
assert.ok(open.label.includes("접수중"));

// 5. 날짜 정보 없는 경우
const unknown = parseApplicationStatus("각 주민센터 문의", refDate);
assert.strictEqual(unknown.status, "unknown");


const kstRange = "신청기간: 2026년 12월 10일부터 2026년 12월 31일까지";
assert.strictEqual(parseApplicationStatus(kstRange, new Date("2026-12-09T14:59:59.999Z")).status, "upcoming");
assert.strictEqual(parseApplicationStatus(kstRange, new Date("2026-12-09T15:00:00Z")).status, "open");
assert.strictEqual(parseApplicationStatus(kstRange, new Date("2026-12-30T15:00:00Z")).label, "오늘 마감");
assert.strictEqual(parseApplicationStatus(kstRange, new Date("2026-12-31T14:59:59.999Z")).label, "오늘 마감");
assert.strictEqual(parseApplicationStatus(kstRange, new Date("2026-12-31T15:00:00Z")).status, "closed");
assert.strictEqual(parseApplicationStatus("2026.12.30. ～ 2026.12.10.", refDate).status, "unknown");
assert.strictEqual(parseApplicationStatus("2026.02.30 ~ 2026.03.12", refDate).status, "unknown");
assert.strictEqual(parseApplicationStatus("2026.12.31까지", refDate).status, "unknown");
assert.strictEqual(parseApplicationStatus("2026.12.31까지", new Date("2027-01-01T00:00:00+09:00")).status, "closed");
assert.strictEqual(parseApplicationStatus("2026.12.10 ~ 2026.12.31 18:00", refDate).status, "unknown");
assert.strictEqual(parseApplicationStatus("접수 마감", refDate).status, "closed");
for (const state of ["upcoming", "closed", "unknown"] as const) {
  assert.strictEqual(getOfficialApplicationLinkLabel(state), "공식 일정·상세 확인");
}
assert.strictEqual(getOfficialApplicationLinkLabel("open"), "공식 신청 안내 확인");

console.log("All applicationStatus tests passed successfully!");
