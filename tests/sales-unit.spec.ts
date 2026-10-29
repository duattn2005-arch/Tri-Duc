import { test, expect } from "@playwright/test";
import { lineCalc, quoteTotals, vndInWords } from "../lib/sales";

// Tính tiền phía trình duyệt phải khớp database (xem supabase/test.mjs "sales ok")
test("lineCalc/quoteTotals khớp cách tính của database", () => {
  expect(lineCalc(2, 1500000, 10, 8)).toEqual({ amount: 3000000, discount: 300000, tax: 216000, total: 2916000 });
  expect(lineCalc(1, 333333.4, 0, null).total).toBe(333333);
  expect(lineCalc(2.5, 333333, 0, null).amount).toBe(833333); // .5 làm tròn lên như Postgres round()
  expect(quoteTotals([
    { quantity: 1, unit_price: 1500000, discount_pct: 0, vat_rate: 8 },
    { quantity: 3, unit_price: 850000, discount_pct: 5, vat_rate: 10 },
  ]).total).toBe(4284750);
});

test("vndInWords đọc số tiền tiếng Việt", () => {
  expect(vndInWords(0)).toBe("Không đồng");
  expect(vndInWords(4284750)).toBe("Bốn triệu hai trăm tám mươi tư nghìn bảy trăm năm mươi đồng");
  expect(vndInWords(768600000)).toBe("Bảy trăm sáu mươi tám triệu sáu trăm nghìn đồng");
  expect(vndInWords(1005000)).toBe("Một triệu không trăm linh năm nghìn đồng");
  expect(vndInWords(15)).toBe("Mười lăm đồng");
  expect(vndInWords(21)).toBe("Hai mươi mốt đồng");
  expect(vndInWords(2000000000)).toBe("Hai tỷ đồng");
  expect(vndInWords(1000001)).toBe("Một triệu không trăm linh một đồng");
});
