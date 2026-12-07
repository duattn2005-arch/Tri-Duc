// Kiểm tra chính tả tiếng Việt chạy trên máy (không gọi mạng):
// 1) từ có dấu tiếng Việt phải là âm tiết hợp lệ (phụ âm đầu + vần, c/k, g/gh, ng/ngh, vần tắc c/ch/p/t chỉ đi với sắc/nặng);
// 2) cụm từ hay viết sai (sữa chữa, chuẩn đoán, kỷ thuật...).
// Từ không dấu (tiếng Anh, mã máy, tên hãng) và chữ viết tắt in hoa không kiểm để tránh báo nhầm.

export type SpellIssue = { word: string; suggestion?: string; context: string; count: number };

const ONSETS = ["ngh", "ng", "gh", "gi", "kh", "ph", "th", "tr", "ch", "nh", "qu", "b", "c", "d", "đ", "g", "h", "k", "l", "m", "n", "p", "r", "s", "t", "v", "x", ""];

const RHYMES = new Set(`
a ac ach ai am an ang anh ao ap at au ay ăc ăm ăn ăng ăp ăt âc âm ân âng âp ât âu ây
e ec em en eng eo ep et ê êch êm ên êng ênh êp êt êu
i ia ich im in inh ip it iu iêc iêm iên iêng iêp iêt iêu yêm yên yêng yêt yêu y ych ynh yt yu
o oc oi om on ong op ot ooc oong ô ôc ôi ôm ôn ông ôp ôt ơ ơi ơm ơn ơp ơt
u uc ui um un ung up ut ua uôc uôi uôm uôn uông uôt uân uâng uât uây uê uêch uênh uêt uy uych uyên uyêt uynh uyt uyu uya uơ
ư ưa ưc ưi ưm ưn ưng ưt ưu ươc ươi ươm ươn ương ươp ươt ươu
oa oac oach oai oam oan oang oanh oao oap oat oay oăc oăm oăn oăng oăt oe oen oeo oet
`.trim().split(/\s+/));

// Dấu thanh (dạng tách NFD): sắc, huyền, hỏi, ngã, nặng
const TONES: Record<string, number> = { "́": 1, "̀": 2, "̉": 3, "̃": 4, "̣": 5 };
const VI_MARK = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
const VI_LETTERS = /^[a-zăâđêôơư]+$/;

function spellingOk(o: string, r: string) {
  const front = /^[eêi]/.test(r);
  if (o === "c" && (front || r.startsWith("y"))) return false;
  if (o === "k" && !(front || r.startsWith("y"))) return false;
  if (o === "g" && front) return false;
  if (o === "gh" && !front) return false;
  if (o === "ng" && front) return false;
  if (o === "ngh" && !front) return false;
  if (o === "qu" && /^[uo]/.test(r)) return false;
  if (r.startsWith("y") && r !== "y" && o !== "" && o !== "qu") return false; // yên, quyết; không "tyên"
  if (r.startsWith("iê") && o === "") return false; // không onset thì viết yê
  return true;
}

// Địa danh Tây Nguyên viết theo chữ dân tộc (vần -k)
const ALLOW = new Set(["đắk", "lắk", "đăk", "lăk", "đắc", "krông", "búk", "jút"]);

// Một âm tiết (chữ thường) có hợp lệ không
export function validSyllable(word: string): boolean {
  if (ALLOW.has(word)) return true;
  const d = word.normalize("NFD");
  let tone = 0, marks = 0;
  for (const ch of d) if (TONES[ch]) { tone = TONES[ch]; marks++; }
  if (marks > 1) return false;
  const s = d.replace(/[̣̀́̃̉]/g, "").normalize("NFC");
  if (!VI_LETTERS.test(s)) return false;
  for (const o of ONSETS) {
    if (!s.startsWith(o)) continue;
    const rest = s.slice(o.length);
    const cands = o === "gi" ? [rest || "i", "i" + rest] : [rest];
    for (const r of cands) {
      if (!RHYMES.has(r) || !spellingOk(o, r)) continue;
      if (/(c|ch|p|t)$/.test(r) && tone !== 1 && tone !== 5) continue;
      return true;
    }
  }
  return false;
}

// Gợi ý khi chỉ sai phụ âm đầu (nghành → ngành, ghà → gà, kái → cái)
const SWAPS: [string, string][] = [["ngh", "ng"], ["ng", "ngh"], ["gh", "g"], ["g", "gh"], ["k", "c"], ["c", "k"]];
function suggest(token: string) {
  const low = token.toLowerCase();
  for (const [a, b] of SWAPS) {
    if (!low.startsWith(a)) continue;
    const cand = b + low.slice(a.length);
    if (!validSyllable(cand)) continue;
    if (token === token.toUpperCase()) return cand.toUpperCase();
    return token[0] === token[0].toUpperCase() ? cand[0].toUpperCase() + cand.slice(1) : cand;
  }
  return undefined;
}

// Cụm hay viết sai → cách viết đúng
const COMMON: [string, string][] = [
  ["sữa chữa", "sửa chữa"], ["sửa chửa", "sửa chữa"], ["sữa chửa", "sửa chữa"], ["sữa lỗi", "sửa lỗi"], ["sữa máy", "sửa máy"],
  ["chuẩn đoán", "chẩn đoán"], ["kỷ thuật", "kỹ thuật"], ["kỉ thuật", "kĩ thuật"], ["kỷ năng", "kỹ năng"],
  ["sử lý", "xử lý"], ["sử lí", "xử lí"], ["xử dụng", "sử dụng"], ["sắp sếp", "sắp xếp"], ["xắp xếp", "sắp xếp"],
  ["sản suất", "sản xuất"], ["suất khẩu", "xuất khẩu"], ["xuất sứ", "xuất xứ"], ["sơ xuất", "sơ suất"], ["xuất xắc", "xuất sắc"],
  ["sát nhập", "sáp nhập"], ["chia xẻ", "chia sẻ"], ["chặt trẽ", "chặt chẽ"], ["nguồn ngốc", "nguồn gốc"],
  ["hướng dẩn", "hướng dẫn"], ["đề nghỉ", "đề nghị"], ["chử ký", "chữ ký"], ["chử kí", "chữ kí"], ["lần lược", "lần lượt"],
  ["dám đốc", "giám đốc"], ["bảo đãm", "bảo đảm"], ["đãm bảo", "đảm bảo"], ["bảo dưởng", "bảo dưỡng"], ["bảo hàng", "bảo hành"],
  ["khách hành", "khách hàng"], ["bản giao", "bàn giao"], ["nhiệm thu", "nghiệm thu"], ["lảng phí", "lãng phí"],
  ["kiễm tra", "kiểm tra"], ["kiểm chả", "kiểm tra"], ["dải quyết", "giải quyết"], ["thanh lí hợp đồng", "thanh lý hợp đồng"],
  ["chung chuyển", "trung chuyển"], ["yếu điểm", "điểm yếu"], ["số lượn", "số lượng"],
];

const WORD = /[\p{L}\p{M}\d]+/gu;
const IGNORE_KEY = "spell-ignore";

export function ignoredWords(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(IGNORE_KEY) ?? "[]")); } catch { return new Set(); }
}
export function ignoreWords(words: string[]) {
  const s = ignoredWords();
  words.forEach((w) => s.add(w.toLowerCase()));
  try { localStorage.setItem(IGNORE_KEY, JSON.stringify([...s].slice(-500))); } catch {}
}

const snippet = (text: string, i: number, len: number) => {
  const a = Math.max(0, i - 30), b = Math.min(text.length, i + len + 30);
  return (a > 0 ? "…" : "") + text.slice(a, b).replace(/\s+/g, " ").trim() + (b < text.length ? "…" : "");
};

// Kiểm nhiều đoạn chữ (ô bảng, nội dung trang); trả danh sách từ nghi sai, gộp theo từ
export function checkSpelling(texts: (string | number | null | undefined)[]): SpellIssue[] {
  const ignore = ignoredWords();
  const cache = new Map<string, boolean>();
  const found = new Map<string, SpellIssue>();
  const add = (word: string, context: string, suggestion?: string) => {
    const key = word.toLowerCase();
    if (ignore.has(key)) return;
    const cur = found.get(key);
    if (cur) cur.count++;
    else found.set(key, { word, suggestion, context, count: 1 });
  };

  for (const raw of texts) {
    if (typeof raw !== "string" || !raw) continue;
    const text = raw.normalize("NFC");
    const low = text.toLowerCase();
    for (const [bad, good] of COMMON) {
      let i = low.indexOf(bad);
      while (i >= 0) {
        const before = i === 0 || !/[\p{L}]/u.test(low[i - 1]);
        const after = !/[\p{L}]/u.test(low[i + bad.length] ?? " ");
        if (before && after) add(text.slice(i, i + bad.length), snippet(text, i, bad.length), good);
        i = low.indexOf(bad, i + bad.length);
      }
    }
    for (const m of text.matchAll(WORD)) {
      const tok = m[0];
      if (/\d/.test(tok) || !VI_MARK.test(tok)) continue; // chỉ kiểm từ có dấu tiếng Việt
      const upper = tok === tok.toUpperCase();
      if (upper && tok.length > 1 && !/[^A-ZĐ]/.test(tok)) continue; // viết tắt BVĐK, ĐKKV
      const lowTok = tok.toLowerCase();
      if (!upper && /\p{Lu}/u.test(tok.slice(1))) { add(tok, snippet(text, m.index!, tok.length), tok[0] + tok.slice(1).toLowerCase()); continue; }
      let ok = cache.get(lowTok);
      if (ok === undefined) cache.set(lowTok, (ok = validSyllable(lowTok)));
      if (!ok) add(tok, snippet(text, m.index!, tok.length), suggest(tok));
    }
  }
  return [...found.values()];
}
