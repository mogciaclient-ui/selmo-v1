import test from "node:test";
import assert from "node:assert/strict";
import { requiredReportFields } from "../src/domain/schedules/report-requirements.ts";
import { scheduleReportDefaults } from "../src/domain/schedules/rules.ts";
test("削除した面談者・同席者・面談者区分は結果入力の必須項目にしない", () => {
  for (const type of ["IT営業活動", "IT同行活動", "IT営業外活動", "CS営業活動", "CS営業外活動", "アルファサポート"]) {
    for (const status of ["提案中", "受注", "失注"]) {
      const fields = requiredReportFields(type, status);
      for (const field of ["customerContact", "attendeeEmployeeIds", "contactRole", "holdReason"]) assert(!fields.includes(field));
    }
  }
});
test("スケジュールのカテゴリー・活動種別から営業タイプとプロセスを引き継ぐ", () => {
  assert.deepEqual(scheduleReportDefaults("sales", "visit"), { salesType: "IT営業活動", salesProcess: "IT営業活動" });
  assert.deepEqual(scheduleReportDefaults("accompaniment", "online"), { salesType: "IT同行活動", salesProcess: "IT同行活動" });
  assert.deepEqual(scheduleReportDefaults("non_sales", "construction"), { salesType: "IT営業外活動", salesProcess: "工事立ち会い" });
});
test("削除した進行工程・電気提案・提案商材・受注粗利は登録時に要求しない", () => {
  for (const status of ["提案中", "受注", "失注"]) {
    for (const actual of [true, false]) {
      const fields = requiredReportFields("IT営業活動", status, actual);
      for (const field of ["progressStep", "electricityProposal", "proposedProducts", "orderGrossProfit"]) assert(!fields.includes(field));
    }
  }
});

test("IT活動の削除項目は保存時も要求せず、提案時だけ確度と商談情報を要求する", () => {
  for (const type of ["IT営業活動", "IT同行活動", "IT営業外活動"]) {
    for (const status of ["提案中", "受注", "失注"]) {
      const fields = requiredReportFields(type, status);
      for (const removed of ["activityDate", "orderQuantity", "companionOwnerId"]) assert(!fields.includes(removed));
      assert.equal(fields.includes("confidence"), type !== "IT営業外活動" && status === "提案中");
      assert.equal(fields.includes("activityStatus"), type !== "IT営業外活動");
      assert.equal(fields.includes("customerAttribute"), type === "IT営業活動" && status === "提案中");
      assert.equal(fields.includes("dealChange"), type === "IT営業活動" && status === "提案中");
      assert.equal(fields.includes("orderAmount"), type !== "IT営業外活動" && status === "受注");
    }
  }
});

 test("3つの営業タイプで指定された営業プロセスを選択できる", async () => {
  const { salesProcesses } = await import("../src/domain/activities/report-options.ts");
  assert.deepEqual(Object.keys(salesProcesses), ["IT営業活動", "IT営業外活動", "IT同行活動"]);
  for (const options of Object.values(salesProcesses)) {
    assert.deepEqual(options, ["新規", "GUP（AXCEL加入済）", "GUP（AXCEL未加入）", "他商材", "AXCEL加入済", "AXCEL未加入", "その他ストック"]);
  }
});

test("IT同行の提案は次回アクションを必須にし、旧共通項目を要求しない", () => {
  const proposal = requiredReportFields("IT同行活動", "提案中");
  for (const key of ["nextVisitDate", "nextActionDetails"]) {
    assert(proposal.includes(key));
    for (const status of ["受注", "失注"]) assert(!requiredReportFields("IT同行活動", status).includes(key));
  }
  for (const status of ["提案中", "受注", "失注"]) {
    for (const key of ["activityLocation", "priority", "commonNotes"]) assert(!requiredReportFields("IT同行活動", status).includes(key));
  }
});
