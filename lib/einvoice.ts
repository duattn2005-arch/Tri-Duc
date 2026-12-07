// Đọc file XML hóa đơn điện tử (chuẩn Tổng cục Thuế, TT78/2021 – NĐ123/2020) ngay trên trình duyệt.
// Cấu trúc: HDon > DLHDon > TTChung (KHMSHDon, KHHDon, SHDon, NLap) · NDHDon > NBan/NMua (Ten, MST) · DSHHDVu > HHDVu · TToan

export type EInvoiceLine = { code: string; name: string; unit: string; quantity: number; price: number; amount: number; vat: string };
export type EInvoice = {
  form: string; series: string; number: string; date: string;
  seller: { name: string; tax: string; address: string }; buyer: { name: string; tax: string };
  lines: EInvoiceLine[]; beforeTax: number; tax: number; total: number;
};

const num = (s: string | undefined) => Number(String(s ?? "").replace(/,/g, "")) || 0;

export function parseEInvoice(xml: string): EInvoice {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("File XML hỏng hoặc không đúng định dạng");
  // Bỏ qua namespace: tìm theo localName
  const all = (root: Element | Document, tag: string) => [...root.getElementsByTagName("*")].filter((e) => e.localName === tag);
  const one = (root: Element | Document, tag: string) => all(root, tag)[0];
  const txt = (root: Element | Document | undefined, tag: string) => (root ? one(root, tag)?.textContent?.trim() ?? "" : "");

  const ttc = one(doc, "TTChung");
  const ban = one(doc, "NBan"), mua = one(doc, "NMua");
  if (!ttc || !ban) throw new Error("Không phải file XML hóa đơn điện tử (thiếu TTChung/NBan)");
  const lines = all(doc, "HHDVu").map((h) => ({
    code: txt(h, "MHHDVu"), name: txt(h, "THHDVu"), unit: txt(h, "DVTinh"),
    quantity: num(txt(h, "SLuong")), price: num(txt(h, "DGia")), amount: num(txt(h, "ThTien")), vat: txt(h, "TSuat"),
  })).filter((l) => l.name && (l.quantity > 0 || l.amount > 0));
  const tt = one(doc, "TToan");
  return {
    form: txt(ttc, "KHMSHDon"), series: txt(ttc, "KHHDon"), number: txt(ttc, "SHDon"), date: txt(ttc, "NLap").slice(0, 10),
    seller: { name: txt(ban, "Ten"), tax: txt(ban, "MST"), address: txt(ban, "DChi") },
    buyer: { name: txt(mua, "Ten"), tax: txt(mua, "MST") },
    lines,
    beforeTax: num(txt(tt, "TgTCThue")), tax: num(txt(tt, "TgTThue")), total: num(txt(tt, "TgTTTBSo")),
  };
}

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Ghép dòng hóa đơn với danh mục hàng: trùng mã, trùng tên, rồi tên này chứa tên kia (tên dài nhất thắng)
export function matchItem<T extends { id: string; code: string; name: string }>(line: EInvoiceLine, items: T[]): T | undefined {
  const code = line.code.trim().toLowerCase();
  if (code) { const m = items.find((i) => i.code.toLowerCase() === code); if (m) return m; }
  const n = fold(line.name);
  const exact = items.find((i) => fold(i.name) === n);
  if (exact) return exact;
  return items.filter((i) => { const f = fold(i.name); return f.length >= 4 && (n.includes(f) || f.includes(n)); })
    .sort((a, b) => b.name.length - a.name.length)[0];
}
