// Xuất tài liệu phía trình duyệt: In, Tải PDF (file thật, không qua hộp thoại in), Tải Word (.doc dạng HTML)
// Dùng cho: hộp Xem trước bảng (components/PrintPreview) và các trang in A4 (components/PrintButton).

const MM = 96 / 25.4; // px trên 1 mm ở 96 dpi

export const plainName = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "") || "tai-lieu";

// Lưu file: ứng dụng Android (Capacitor) không tải được qua thẻ <a download> nên dùng chia sẻ file nếu có
export async function saveBlob(blob: Blob, fileName: string) {
  const native = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
  if (native && navigator.canShare) {
    const file = new File([blob], fileName, { type: blob.type });
    if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: fileName }); return; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// In một tài liệu HTML độc lập qua iframe ẩn (không rời trang)
export function printHtml(html: string) {
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(f);
  const doc = f.contentWindow!.document;
  doc.open(); doc.write(html); doc.close();
  setTimeout(() => {
    f.contentWindow!.focus();
    f.contentWindow!.print();
    setTimeout(() => f.remove(), 1000);
  }, 150);
}

// Dựng HTML trong iframe ẩn rộng đúng khổ giấy, chờ tải xong (ảnh, phông) rồi trả về iframe
export async function mountHtml(html: string, widthMm: number) {
  const f = document.createElement("iframe");
  f.style.cssText = `position:fixed;left:-10000px;top:0;width:${Math.round(widthMm * MM)}px;height:1000px;border:0;visibility:hidden`;
  document.body.appendChild(f);
  await new Promise<void>((ok) => {
    f.onload = () => ok();
    f.srcdoc = html;
  });
  const doc = f.contentDocument!;
  await Promise.all([...doc.images].map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; }))));
  await doc.fonts?.ready;
  return f;
}

// Các vị trí (px, tính từ đỉnh phần tử) có thể ngắt trang mà không cắt ngang dòng chữ / dòng bảng.
// Không ngắt bên trong khối có break-inside: avoid (dòng bảng, khối chữ ký...).
function breakPoints(el: HTMLElement) {
  const win = el.ownerDocument.defaultView!;
  const top = el.getBoundingClientRect().top;
  const avoid = new Map<Element, boolean>();
  const inAvoid = (n: Element) => {
    for (let a = n.parentElement; a && a !== el; a = a.parentElement) {
      if (!avoid.has(a)) { const b = win.getComputedStyle(a).breakInside; avoid.set(a, b === "avoid" || b === "avoid-page"); }
      if (avoid.get(a)) return true;
    }
    return false;
  };
  const ys = new Set<number>();
  el.querySelectorAll("tr, p, li, h1, h2, h3, header, section, img, table, div").forEach((n) => {
    const r = (n as HTMLElement).getBoundingClientRect();
    if (r.height > 0 && !inAvoid(n)) ys.add(Math.round(r.bottom - top));
  });
  return [...ys].sort((a, b) => a - b);
}

// Chiều cao thật của nội dung (bỏ phần giấy trắng do min-height 297mm) để không sinh trang trắng cuối
function contentHeight(el: HTMLElement) {
  const top = el.getBoundingClientRect().top;
  let bottom = 0;
  el.querySelectorAll("*").forEach((n) => {
    const r = n.getBoundingClientRect();
    if (r.height > 0 && (n as HTMLElement).offsetParent !== null) bottom = Math.max(bottom, r.bottom - top);
  });
  const pad = parseFloat(el.ownerDocument.defaultView!.getComputedStyle(el).paddingBottom) || 0;
  return Math.min(el.offsetHeight, Math.ceil(bottom + pad));
}

type Pdf = import("jspdf").jsPDF;

// Chụp 1 phần tử thành ảnh rồi chia thành các trang A4, ngắt ở ranh giới dòng.
// pad: lề trên/dưới (mm) cho trang thứ 2 trở đi (trang đầu dùng lề sẵn có của tờ giấy).
async function addElement(pdf: Pdf, el: HTMLElement, first: boolean, pad: number) {
  const { default: html2canvas } = await import("html2canvas-pro");
  const scale = 2;
  const canvas = await html2canvas(el, { scale, backgroundColor: "#ffffff", useCORS: true, logging: false, windowWidth: el.ownerDocument.documentElement.scrollWidth });
  const pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight();
  const pxPerMm = el.offsetWidth / pw; // px CSS trên 1 mm giấy
  const total = contentHeight(el);
  const breaks = breakPoints(el);
  let y = 0, page = 0;
  while (y < total - 1) {
    const topPad = page === 0 ? 0 : pad;
    const room = (ph - topPad - pad) * pxPerMm;
    let end = Math.min(total, y + room);
    if (end < total) {
      const b = breaks.filter((v) => v > y + room * 0.5 && v <= end).pop();
      if (b) end = b;
    }
    const h = end - y;
    const slice = document.createElement("canvas");
    slice.width = canvas.width;
    slice.height = Math.max(1, Math.round(h * scale));
    slice.getContext("2d")!.drawImage(canvas, 0, Math.round(y * scale), canvas.width, slice.height, 0, 0, canvas.width, slice.height);
    if (!(first && page === 0)) pdf.addPage();
    pdf.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", 0, topPad, pw, h / pxPerMm, undefined, "FAST");
    y = end;
    page++;
  }
}

// Tải PDF từ các tờ giấy (mỗi phần tử bắt đầu trang mới)
export async function elementsToPdfBlob(els: HTMLElement[], landscape = false): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: landscape ? "landscape" : "portrait", compress: true });
  for (let i = 0; i < els.length; i++) await addElement(pdf, els[i], i === 0, 12);
  return pdf.output("blob");
}
export async function elementsToPdf(els: HTMLElement[], fileName: string, landscape = false) {
  await saveBlob(await elementsToPdfBlob(els, landscape), fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`);
}

// Tải Word: Word mở được tệp HTML lưu đuôi .doc (giữ bảng, chữ đậm, căn lề)
export async function htmlToWord(bodyHtml: string, fileName: string, { title = "", landscape = false, css = "" } = {}) {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${title.replace(/</g, "&lt;")}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>
@page WordSection1 { size: ${landscape ? "29.7cm 21cm; mso-page-orientation: landscape" : "21cm 29.7cm"}; margin: 1.5cm 1.5cm 1.5cm 2cm; }
div.WordSection1 { page: WordSection1; }
body { font-family: "Times New Roman", serif; font-size: 12pt; }
table { border-collapse: collapse; }
${css}
</style></head><body><div class="WordSection1">${bodyHtml}</div></body></html>`;
  await saveBlob(new Blob(["﻿" + html], { type: "application/msword" }), fileName.endsWith(".doc") ? fileName : `${fileName}.doc`);
}

// ---- Chuyển trang in (Tailwind) sang HTML Word: chép kiểu đã tính vào style="", flex/grid -> bảng ----

let ctx: CanvasRenderingContext2D | null = null;
const colorCache = new Map<string, string>();
// Word không hiểu oklch()/color-mix: đổi mọi màu sang #rrggbb
function hex(c: string) {
  if (!c || c === "transparent" || /rgba?\(0, 0, 0, 0\)/.test(c)) return "";
  if (colorCache.has(c)) return colorCache.get(c)!;
  ctx ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = "#000";
  ctx.fillStyle = c;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  const out = a < 20 ? "" : `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  colorCache.set(c, out);
  return out;
}
const px2pt = (v: string) => `${Math.round(parseFloat(v) * 0.75 * 10) / 10}pt`;

function styleOf(cs: CSSStyleDeclaration, tag: string) {
  const s: string[] = [`font-size:${px2pt(cs.fontSize)}`];
  if (Number(cs.fontWeight) >= 600) s.push("font-weight:bold");
  if (cs.fontStyle === "italic") s.push("font-style:italic");
  if (cs.textDecorationLine.includes("underline")) s.push("text-decoration:underline");
  if (cs.textTransform === "uppercase") s.push("text-transform:uppercase");
  if (["center", "right", "justify"].includes(cs.textAlign)) s.push(`text-align:${cs.textAlign}`);
  const color = hex(cs.color);
  if (color && color !== "#000000") s.push(`color:${color}`);
  const bg = hex(cs.backgroundColor);
  if (bg && bg !== "#ffffff") s.push(`background:${bg}`);
  for (const side of ["Top", "Right", "Bottom", "Left"] as const) {
    const w = parseFloat(cs.getPropertyValue(`border-${side.toLowerCase()}-width`));
    const st = cs.getPropertyValue(`border-${side.toLowerCase()}-style`);
    if (w > 0 && st !== "none") s.push(`border-${side.toLowerCase()}:${Math.max(0.5, w * 0.75)}pt ${st} ${hex(cs.getPropertyValue(`border-${side.toLowerCase()}-color`)) || "#000"}`);
  }
  if (tag === "td" || tag === "th") {
    s.push(`padding:${px2pt(cs.paddingTop)} ${px2pt(cs.paddingRight)} ${px2pt(cs.paddingBottom)} ${px2pt(cs.paddingLeft)}`, `vertical-align:${cs.verticalAlign === "middle" ? "middle" : "top"}`);
  } else {
    const mt = parseFloat(cs.marginTop) + parseFloat(cs.paddingTop), mb = parseFloat(cs.marginBottom) + parseFloat(cs.paddingBottom);
    if (mt > 0) s.push(`margin-top:${px2pt(String(mt))}`);
    if (mb > 0) s.push(`margin-bottom:${px2pt(String(mb))}`);
    const ml = parseFloat(cs.paddingLeft) + parseFloat(cs.marginLeft);
    if (ml > 0 && ml < 200) s.push(`margin-left:${px2pt(String(ml))}`);
  }
  if (cs.whiteSpace.startsWith("pre")) s.push("white-space:pre-wrap");
  return s.join(";");
}

function convert(src: Element, doc: Document, root: boolean): Node | null {
  if (src.nodeType !== 1) return null;
  const el = src as HTMLElement;
  const cs = getComputedStyle(el);
  if (cs.display === "none" || cs.visibility === "hidden" || el.matches(".print\\:hidden, [aria-hidden=true]")) return null;
  const tag = el.tagName.toLowerCase();
  if (tag === "svg" || tag === "canvas") {
    // Logo/QR vẽ bằng SVG/canvas: đổi thành ảnh PNG nhúng (Word mới hiển thị được)
    const r = el.getBoundingClientRect();
    if (!r.width) return null;
    const img = doc.createElement("img");
    if (tag === "canvas") img.src = (el as HTMLCanvasElement).toDataURL("image/png");
    else img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(el))}`;
    img.width = Math.round(r.width); img.height = Math.round(r.height);
    return img;
  }
  if (tag === "img") {
    const img = doc.createElement("img");
    img.src = (el as HTMLImageElement).currentSrc || (el as HTMLImageElement).src;
    const r = el.getBoundingClientRect();
    img.width = Math.round(r.width); img.height = Math.round(r.height);
    return img;
  }
  if (tag === "br") return doc.createElement("br");

  const kids = () => [...el.childNodes].map((c) => (c.nodeType === 3 ? doc.createTextNode(c.textContent ?? "") : convert(c as Element, doc, false))).filter(Boolean) as Node[];
  const blockKids = [...el.children].filter((c) => getComputedStyle(c).display !== "none" && getComputedStyle(c).position !== "absolute");

  // flex ngang / grid nhiều cột -> bảng không viền để Word giữ bố cục cột
  const cols = cs.display.includes("grid") ? cs.gridTemplateColumns.split(" ").filter(Boolean).length : cs.display.includes("flex") && !cs.flexDirection.startsWith("column") ? blockKids.length : 1;
  if (!root && cols > 1 && blockKids.length > 1) {
    const t = doc.createElement("table");
    t.setAttribute("style", `width:100%;border:none;${styleOf(cs, "table")}`);
    t.setAttribute("cellpadding", "0");
    let tr: HTMLTableRowElement | null = null;
    blockKids.forEach((c, i) => {
      if (i % cols === 0) { tr = doc.createElement("tr"); t.appendChild(tr); }
      const td = doc.createElement("td");
      const ccs = getComputedStyle(c);
      td.setAttribute("style", `vertical-align:${cs.alignItems === "center" ? "middle" : "top"};border:none;padding:0 4pt;width:${Math.round((c as HTMLElement).offsetWidth * 0.75)}pt;${["center", "right"].includes(ccs.textAlign) ? `text-align:${ccs.textAlign}` : ""}`);
      const n = convert(c, doc, false);
      if (n) td.appendChild(n);
      tr!.appendChild(td);
    });
    return t;
  }

  const keep = ["table", "thead", "tbody", "tfoot", "tr", "td", "th", "p", "ul", "ol", "li", "h1", "h2", "h3", "h4", "b", "strong", "i", "em", "u", "span", "a"];
  const block = ["block", "flex", "grid", "list-item", "flow-root"].some((d) => cs.display === d);
  const out = doc.createElement(keep.includes(tag) ? (tag === "a" ? "span" : tag) : block ? "div" : "span");
  for (const a of ["colspan", "rowspan"]) if (el.hasAttribute(a)) out.setAttribute(a, el.getAttribute(a)!);
  if (!root) out.setAttribute("style", styleOf(cs, tag));
  if (tag === "table") {
    out.setAttribute("style", `${styleOf(cs, tag)};border-collapse:collapse;width:${Math.min(100, Math.round((el.offsetWidth / (el.closest(".sheet, .page") as HTMLElement ?? el).clientWidth) * 100))}%`);
    out.setAttribute("cellspacing", "0");
  }
  if ((tag === "th" || tag === "td") && el.offsetWidth) out.setAttribute("width", String(Math.round(el.offsetWidth * 0.75)));
  kids().forEach((k) => out.appendChild(k));
  return out;
}

// HTML Word từ các tờ giấy đang hiện trên trang (ngắt trang giữa các tờ)
export function elementsToWordHtml(els: HTMLElement[]) {
  const doc = document.implementation.createHTMLDocument("");
  return els.map((el, i) => {
    const n = convert(el, doc, true) as HTMLElement | null;
    return `${i ? '<br clear="all" style="page-break-before:always">' : ""}${n?.innerHTML ?? ""}`;
  }).join("");
}
