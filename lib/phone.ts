// Đăng nhập bằng SĐT: Supabase Auth cần email nên mỗi SĐT được gắn một email nội bộ <sđt>@sdt.triduc.vn (không gửi thư)
export const PHONE_DOMAIN = "sdt.triduc.vn";

// "+84 903-123-456" | "0903123456" -> "0903123456"; không hợp lệ -> null
export function normalizePhone(input: string) {
  let d = input.replace(/\D/g, "");
  if (d.startsWith("84") && d.length === 11) d = `0${d.slice(2)}`;
  return /^0\d{9}$/.test(d) ? d : null;
}

export const phoneEmail = (phone: string) => `${phone}@${PHONE_DOMAIN}`;
export const isPhoneEmail = (email: string | null) => !!email?.endsWith(`@${PHONE_DOMAIN}`);

// Ô đăng nhập nhận SĐT hoặc email
export const loginEmail = (id: string) => (id.includes("@") ? id.trim().toLowerCase() : phoneEmail(normalizePhone(id) ?? id.trim()));
