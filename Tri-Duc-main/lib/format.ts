const tz = "Asia/Ho_Chi_Minh";

export const fmtDateTime = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleString("vi-VN", { timeZone: tz, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

export const fmtDate = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleDateString("vi-VN", { timeZone: tz, day: "2-digit", month: "2-digit", year: "numeric" }) : "—";

export const fmtTime = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleTimeString("vi-VN", { timeZone: tz, hour: "2-digit", minute: "2-digit" }) : "—";

// "YYYY-MM-DDTHH:mm" theo giờ VN cho <input type="datetime-local">
export const toLocalInput = (v: string | null | undefined) => {
  if (!v) return "";
  const d = new Date(new Date(v).toLocaleString("en-US", { timeZone: tz }));
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

// Ngược lại: chuỗi datetime-local (giờ VN, +07:00) -> ISO
export const fromLocalInput = (v: FormDataEntryValue | null) => (v ? new Date(`${v}:00+07:00`).toISOString() : null);

// "YYYY-MM-DD" theo giờ VN
export const dayKey = (v: string | Date) => new Date(v).toLocaleDateString("en-CA", { timeZone: tz });
