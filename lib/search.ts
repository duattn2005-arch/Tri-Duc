// So khớp ô tìm kiểu người Việt gõ:
// - Gõ không dấu (chỉ chữ ASCII): bỏ hết dấu khi so ("dong nai" ra "Đồng Nai")
// - Gõ có chữ Việt (đ, ô, ơ, ă, â, ê, ư hoặc dấu thanh): giữ đúng chữ cái, chỉ bỏ dấu thanh ("đ" chỉ ra dòng có đ, "đô" ra "Đồng", "Đông")
const TONES = /[̣̀́̃̉]/g; // huyền, sắc, ngã, hỏi, nặng
const ALL = /[̀-ͯ]/g;
const space = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const plain = (s: string) => space(s).normalize("NFD").replace(ALL, "").replace(/đ/g, "d");
const noTone = (s: string) => space(s.normalize("NFD").replace(TONES, "").normalize("NFC"));

export function matcher(query: string): (text: string) => boolean {
  const q = query.toLowerCase().trim();
  if (!q) return () => true;
  if (/^[\x00-\x7f]*$/.test(q)) { const k = plain(q); return (t) => plain(t).includes(k); }
  const k = noTone(q);
  return (t) => noTone(t).includes(k);
}

// Mẫu ilike cho Supabase tìm RỘNG (không phân biệt dấu): nguyên âm, d/đ thành "_" (1 ký tự bất kỳ).
// Máy chủ trả tập lớn hơn, bộ lọc tức thì trên trình duyệt (matcher) giữ đúng dòng khớp. Chữ đã bỏ , ( ) % * như trước.
export function likeTerm(term: string) {
  return term.toLowerCase().normalize("NFD").replace(ALL, "").replace(/[aeiouyđd]/g, "_");
}
