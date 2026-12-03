// Đọc các biểu mẫu Excel xuất từ MISA (public/bieu-mau/) thành dòng dữ liệu để nhập vào app.
// Tìm dòng tiêu đề theo tên cột (không phụ thuộc vị trí), bỏ dòng tiêu đề nhóm và dòng "Số dòng = …".
// Dùng được ở trình duyệt lẫn Node (không import gì).

export type MisaKind =
  | "hang_hoa" | "khach_hang" | "nha_cung_cap" | "nhan_vien"
  | "ton_kho" | "ban_hang"
  | "phai_thu" | "phai_tra" | "tien_vay" | "tien_gui";

export type Parsed = {
  rows: Record<string, unknown>[];
  meta: Record<string, string>;
  preview: { header: string[]; rows: (string | number)[][] };
};

type Cell = unknown;
const fold = (v: Cell) => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/\s+/g, " ").trim();
const str = (v: Cell) => (v === null || v === undefined ? "" : v instanceof Date ? iso(v) : String(v).replace(/\s+/g, " ").trim());
const iso = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;

export function toDate(v: Cell): string | null {
  if (v instanceof Date && !isNaN(v.getTime())) return iso(v);
  const s = str(v);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
}

export function toNum(v: Cell): number {
  if (typeof v === "number") return v;
  const s = str(v);
  if (!s) return 0;
  // 1.234.567,5 (kiểu Việt) hoặc 1,234,567.5
  const t = /,\d{1,2}$/.test(s) || /\.\d{3}(\.|$)/.test(s) ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  const n = Number(t.replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

// Dòng có đủ các tiêu đề (so khớp nguyên ô, bỏ dấu); trả về chỉ số dòng + hàm lấy cột theo tên
function findHeader(data: Cell[][], need: string[]) {
  const idx = data.findIndex((r) => need.every((n) => r.some((c) => fold(c) === n)));
  if (idx < 0) throw new Error(`Không thấy dòng tiêu đề (${need.join(", ")}). Kiểm tra đúng biểu mẫu chưa.`);
  const head = data[idx].map(fold);
  const col = (name: string) => head.indexOf(name);
  return { idx, col };
}

const isTotal = (r: Cell[]) => r.some((c) => fold(c).startsWith("so dong ="));
const blank = (r: Cell[]) => r.every((c) => str(c) === "");
// "… đến ngày 25/11/2026" ở dòng mô tả đầu báo cáo
function endDate(data: Cell[][]) {
  for (const r of data.slice(0, 8)) for (const c of r) {
    const m = fold(c).match(/den ngay (\d{1,2}\/\d{1,2}\/\d{4})/);
    if (m) return toDate(m[1]) ?? "";
  }
  return "";
}
const afterColon = (s: string) => s.includes(":") ? s.slice(s.indexOf(":") + 1).replace(/[.…]+/g, " ").trim() : "";

type Spec = { need: string[]; map: Record<string, string> };
// Biểu mẫu dạng bảng 1 dòng tiêu đề: cột MISA -> khóa dữ liệu
const simple: Partial<Record<MisaKind, Spec>> = {
  hang_hoa: { need: ["ma", "ten", "dvt chinh"], map: { ma: "code", ten: "name", "tinh chat": "kind", "nhom vthh": "group", "dvt chinh": "unit" } },
  khach_hang: { need: ["ma khach hang", "ten khach hang"], map: { "ma khach hang": "code", "ten khach hang": "name", "dia chi": "address", "ma so thue": "tax_code" } },
  nha_cung_cap: { need: ["ma nha cung cap", "ten nha cung cap"], map: { "ma nha cung cap": "code", "ten nha cung cap": "name", "dia chi": "address", "ma so thue": "tax_code" } },
  nhan_vien: { need: ["ma nhan vien", "ten nhan vien"], map: { "ma nhan vien": "code", "ten nhan vien": "name", "ma so thue": "tax_code", "chuc danh": "title", "ten don vi": "department", "so tai khoan": "bank_account", "ten ngan hang": "bank_name" } },
};

const kindLabel: Record<string, string> = { dich_vu: "Dịch vụ", vat_tu: "Hàng hóa", thu: "Thu", chi: "Chi" };
const previewOf = (rows: Record<string, unknown>[], cols: [string, string][]): Parsed["preview"] => ({
  header: cols.map(([, l]) => l),
  rows: rows.slice(0, 5).map((r) => cols.map(([k]) => (typeof r[k] === "number" ? (r[k] as number) : k === "kind" ? kindLabel[String(r[k])] ?? str(r[k]) : str(r[k])))),
});

export function parseMisa(kind: MisaKind, data: Cell[][]): Parsed {
  const spec = simple[kind];
  if (spec) {
    const { idx, col } = findHeader(data, spec.need);
    const cols = Object.entries(spec.map).map(([h, k]) => [k, col(h)] as const).filter(([, i]) => i >= 0);
    const rows = data.slice(idx + 1).filter((r) => !blank(r) && !isTotal(r)).map((r) => {
      const o: Record<string, unknown> = Object.fromEntries(cols.map(([k, i]) => [k, str(r[i])]));
      if (kind === "hang_hoa") o.kind = fold(o.kind).includes("dich vu") ? "dich_vu" : "vat_tu";
      return o;
    }).filter((o) => o.code && o.name);
    const labels: Record<string, string> = { code: "Mã", name: "Tên", unit: "ĐVT", kind: "Loại", address: "Địa chỉ", tax_code: "MST", title: "Chức danh", department: "Đơn vị" };
    return { rows, meta: {}, preview: previewOf(rows, Object.keys(labels).filter((k) => cols.some(([c]) => c === k)).map((k) => [k, labels[k]])) };
  }

  if (kind === "ton_kho") {
    const { idx, col } = findHeader(data, ["ma hang", "ten hang", "cuoi ky"]);
    const [code, name, unit, end] = [col("ma hang"), col("ten hang"), col("dvt"), col("cuoi ky")];
    const rows: Record<string, unknown>[] = [];
    const khos: string[] = [];
    let kho = "";
    for (const r of data.slice(idx + 1)) {
      const first = fold(r[0]);
      if (first.startsWith("ten kho")) { kho = str(r[0]).replace(/^[^:]*:/, "").replace(/\(\s*\d+\s*\)\s*$/, "").trim(); khos.push(kho); continue; }
      if (isTotal(r) || !str(r[code])) continue;
      rows.push({ code: str(r[code]), name: str(r[name]), unit: str(r[unit]), qty: toNum(r[end]), value: toNum(r[end + 1]), kho });
    }
    const inStock = rows.filter((r) => (r.qty as number) > 0);
    return {
      rows: inStock, meta: { date: endDate(data), kho: khos.join(", "), skipped: String(rows.length - inStock.length) },
      preview: previewOf(inStock, [["code", "Mã hàng"], ["name", "Tên hàng"], ["unit", "ĐVT"], ["qty", "SL cuối kỳ"], ["value", "Giá trị cuối kỳ"]]),
    };
  }

  if (kind === "ban_hang") {
    const { idx, col } = findHeader(data, ["ngay chung tu", "so chung tu", "ma hang"]);
    const c = (h: string) => col(h);
    const rows = data.slice(idx + 1).filter((r) => !blank(r) && !isTotal(r) && toDate(r[c("ngay chung tu")]) && str(r[c("so chung tu")])).map((r) => ({
      doc_date: toDate(r[c("ngay chung tu")]), doc_no: str(r[c("so chung tu")]), invoice_no: str(r[c("so hoa don")]) || null,
      customer_name: str(r[c("ten khach hang")]) || null, item_code: str(r[c("ma hang")]) || null, item_name: str(r[c("ten hang")]) || null, unit: str(r[c("dvt")]) || null,
      quantity: toNum(r[c("tong so luong ban")]), unit_price: toNum(r[c("don gia")]), revenue: Math.round(toNum(r[c("doanh so ban")])),
      return_qty: toNum(r[c("tong so luong tra lai")]), return_amount: Math.round(toNum(r[c("gia tri tra lai")])), vat: Math.round(toNum(r[c("thue gtgt")])),
      note: str(r[c("ghi chu")]) || null,
    }));
    return { rows, meta: {}, preview: previewOf(rows, [["doc_date", "Ngày"], ["doc_no", "Số CT"], ["customer_name", "Khách hàng"], ["item_name", "Tên hàng"], ["quantity", "SL"], ["revenue", "Doanh số"]]) };
  }

  if (kind === "phai_thu" || kind === "phai_tra") {
    const who = kind === "phai_thu" ? "khach hang" : "nha cung cap";
    const { idx, col } = findHeader(data, [`ma ${who}`, `ten ${who}`, "so du cuoi ky"]);
    const [code, name, end] = [col(`ma ${who}`), col(`ten ${who}`), col("so du cuoi ky")];
    const rows = data.slice(idx + 1).filter((r) => !isTotal(r) && str(r[code]) && str(r[name]))
      .map((r) => ({ code: str(r[code]), name: str(r[name]), debit: toNum(r[end]), credit: toNum(r[end + 1]) }));
    return { rows, meta: { date: endDate(data) }, preview: previewOf(rows, [["code", "Mã"], ["name", "Tên"], ["debit", "Dư Nợ cuối kỳ"], ["credit", "Dư Có cuối kỳ"]]) };
  }

  if (kind === "tien_gui") {
    const { idx, col } = findHeader(data, ["so chung tu", "dien giai", "thu", "chi"]);
    const [dHt, dCt, no, desc, tk, tin, tout, bal] = ["ngay hach toan", "ngay chung tu", "so chung tu", "dien giai", "tk doi ung", "thu", "chi", "ton"].map(col);
    const rows: Record<string, unknown>[] = [];
    let account = "";
    let opening: number | null = null;
    const openings: { account: string; amount: number }[] = [];
    for (const r of data.slice(idx + 1)) {
      if (fold(r[0]).startsWith("tai khoan ngan hang")) { account = afterColon(str(r[0])); continue; }
      if (fold(r[desc]) === "so du dau ky") { opening = toNum(r[bal]); if (opening) openings.push({ account, amount: opening }); continue; }
      const code = str(r[no]);
      const date = toDate(r[dCt]) ?? toDate(r[dHt]);
      if (!code || !date || isTotal(r)) continue;
      const a = toNum(r[tin]), b = toNum(r[tout]);
      if (!a && !b) continue;
      rows.push({ code, date, kind: a ? "thu" : "chi", amount: Math.round(a || b), reason: str(r[desc]) + (str(r[tk]) ? ` (TK ${str(r[tk])})` : ""), account });
    }
    // Số dư đầu kỳ: 1 phiếu thu (hoặc chi nếu âm) trước ngày giao dịch đầu tiên của tài khoản
    for (const o of openings) {
      const first = rows.filter((r) => r.account === o.account).map((r) => String(r.date)).sort()[0];
      if (!first) continue;
      const d = new Date(`${first}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - 1);
      rows.unshift({ code: `SDDK-${o.account || "NH"}`.slice(0, 60), date: iso(d), kind: o.amount > 0 ? "thu" : "chi", amount: Math.round(Math.abs(o.amount)), reason: "Số dư đầu kỳ tiền gửi" + (o.account ? ` TK ${o.account}` : ""), account: o.account });
    }
    return { rows, meta: {}, preview: previewOf(rows, [["date", "Ngày"], ["code", "Số CT"], ["reason", "Diễn giải"], ["kind", "Thu/Chi"], ["amount", "Số tiền"]]) };
  }

  // tien_vay: Sổ chi tiết tiền vay S15-DNN (tiêu đề 2 dòng, thông tin khế ước ở đầu sổ)
  const h = data.findIndex((r) => r.some((c) => fold(c) === "dien giai") && r.some((c) => fold(c).startsWith("ngay den han")));
  if (h < 0) throw new Error("Không thấy dòng tiêu đề (Diễn giải, Ngày đến hạn thanh toán). Kiểm tra đúng biểu mẫu chưa.");
  const top = data[h].map(fold), sub = (data[h + 1] ?? []).map(fold);
  const [no, dCt, debit, credit] = [sub.indexOf("so hieu"), sub.indexOf("ngay thang"), sub.indexOf("no"), sub.indexOf("co")];
  const [desc, due] = [top.indexOf("dien giai"), top.findIndex((c) => c.startsWith("ngay den han"))];
  const meta: Record<string, string> = {};
  const labels: [string, string][] = [["doi tuong cho vay", "bank"], ["khe uoc vay", "contract"], ["muc dich su dung von", "purpose"], ["ty le lai vay", "rate"], ["tai khoan", "account"]];
  for (const r of data.slice(0, h)) r.forEach((c, i) => {
    const f = fold(c);
    const hit = labels.find(([l]) => f.startsWith(l));
    if (!hit || meta[hit[1]]) return;
    const v = afterColon(str(c)) || str(r.slice(i + 1).find((x) => str(x) !== "") ?? "");
    if (v) meta[hit[1]] = v;
  });
  if (meta.rate) meta.rate = (meta.rate.match(/\d+(?:[.,]\d+)?/)?.[0] ?? "").replace(",", ".");
  const skip = ["so du dau ky", "so phat sinh trong ky", "cong so phat sinh", "so du cuoi ky"];
  const rows = data.slice(h + 2).filter((r) => str(r[0]) !== "A" && !skip.includes(fold(r[desc])) && str(r[no]) && (toNum(r[debit]) || toNum(r[credit])))
    .map((r) => ({ code: str(r[no]), date: toDate(r[dCt]) ?? toDate(r[0]), reason: str(r[desc]), due: toDate(r[due]), debit: Math.round(toNum(r[debit])), credit: Math.round(toNum(r[credit])) }))
    .filter((r) => r.date);
  return { rows, meta, preview: previewOf(rows, [["date", "Ngày"], ["code", "Số hiệu"], ["reason", "Diễn giải"], ["credit", "Vay (Có)"], ["debit", "Trả (Nợ)"], ["due", "Đến hạn"]]) };
}
