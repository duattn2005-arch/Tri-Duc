// Kiểm tra quy tắc giữ bản sao lưu (lib/backupPrune.ts): node scripts/test-sao-luu.mjs
import assert from "node:assert/strict";
import { toDelete } from "../lib/backupPrune.ts";

const n = (d, t) => `sao-luu-${d}_${t}.json.gz`;
// 5 bản trong 1 ngày, giữ 2 bản mới nhất: xóa 2 bản giữa, giữ bản đầu ngày
assert.deepEqual(toDelete(["0800", "0900", "1000", "1100", "1200"].map((t) => n("2026-12-10", t)), "2026-12-10", 2, 60),
  [n("2026-12-10", "1000"), n("2026-12-10", "0900")]);
// Ngày cũ quá hạn (ngoài 60 ngày) và không thuộc bản mới nhất: xóa
assert.deepEqual(toDelete([n("2026-01-01", "0800"), n("2026-12-09", "0800"), n("2026-12-10", "0800")], "2026-12-10", 1, 60), [n("2026-01-01", "0800")]);
// Ít bản hơn hạn mức: không xóa gì
assert.deepEqual(toDelete([n("2026-12-10", "0800")], "2026-12-10"), []);
console.log("sao-luu prune ok");
