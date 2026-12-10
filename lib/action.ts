import type { ActionResult } from "@/components/forms";
import { backupSoon } from "@/lib/backup";

// Chạy thân server action, chuyển lỗi thành { error } để form hiển thị
export async function run(fn: () => Promise<unknown>): Promise<ActionResult> {
  try {
    await fn();
    backupSoon(); // ghi thành công -> sao lưu lên hosting (gộp các lần ghi sát nhau)
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Có lỗi xảy ra" };
  }
}

// Lỗi Postgres thường gặp -> câu tiếng Việt; P0001 là raise exception tiếng Việt từ trigger, giữ nguyên
const pgErrors: Record<string, string> = {
  "23505": "Dữ liệu bị trùng (mã hoặc giá trị này đã tồn tại)",
  "23503": "Dữ liệu đang được dùng ở nơi khác hoặc tham chiếu không tồn tại",
  "23514": "Dữ liệu không hợp lệ",
  "23502": "Thiếu thông tin bắt buộc",
  "42501": "Bạn không có quyền thực hiện thao tác này",
  "22P02": "Dữ liệu không đúng định dạng",
};

// Ném lỗi nếu truy vấn Supabase thất bại
export function must<T>(res: { data: T; error: { message: string; code?: string } | null }): T {
  if (res.error) {
    const { code = "", message } = res.error;
    throw new Error(code === "P0001" ? message : pgErrors[code] ?? (/[À-ỹ]/.test(message) ? message : "Có lỗi xảy ra, vui lòng thử lại"));
  }
  return res.data;
}

export const str = (fd: FormData, k: string) => {
  const v = String(fd.get(k) ?? "").trim();
  return v || null;
};
