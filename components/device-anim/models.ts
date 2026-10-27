// Cấu hình mô phỏng từng dòng máy. Thêm máy mới: thêm 1 mục vào `deviceModels` (ảnh nền trong suốt trong public/devices/).
// Toạ độ "view" tính trong khung nhìn xuyên kính (viewBox 300×120); led/lid tính theo % ảnh máy.

export type Pt = { x: number; y: number };
export type ChemLayout = {
  sample: Pt & { r: number; tubes: number };   // đĩa mẫu (ống nghiệm)
  reaction: Pt & { r: number; cuvettes: number }; // đĩa phản ứng (cuvette)
  reagent: Pt & { r: number; bottles: number };  // đĩa hóa chất (làm lạnh)
  sampleArm: Pt & { len: number; at: number; to: number };  // trục kim mẫu: góc ở ống mẫu -> góc ở cuvette
  reagentArm: Pt & { len: number; at: number; to: number }; // trục kim hóa chất
  mixer: Pt; photometer: Pt; wash: Pt;          // các trạm trên đĩa phản ứng
};

export type DeviceModel = {
  id: string;
  name: string;
  match: RegExp;          // khớp tên/model thiết bị trong database
  image: string;
  imgW: number; imgH: number;
  glass: { x: number; y: number; w: number; h: number; tilt: number; head: number }; // ô kính nắp máy (% ảnh), góc nghiêng 3D mặt trong, khoảng trống phía trên (tỉ lệ chiều cao ảnh)
  led: Pt;                // đèn trạng thái trên mặt máy (% ảnh)
  cycleMs: number;        // 1 chu trình = 1 xét nghiệm (6 s ≈ 600 test/giờ)
  throughput: number;
  incubation: string;
  tests: { name: string; color: string }[]; // màu dung dịch sau phản ứng
  view: ChemLayout;
};

export const deviceModels: DeviceModel[] = [
  {
    id: "cs-680",
    name: "DIRUI CS-680",
    match: /cs[\s-]?680/i,
    image: "/devices/cs-680.png",
    imgW: 492, imgH: 532,
    glass: { x: 9.8, y: 0.4, w: 66.7, h: 9.2, tilt: 52, head: 0.2 },
    led: { x: 92, y: 33 },
    cycleMs: 6000,
    throughput: 600,
    incubation: "37,0°C",
    tests: [
      { name: "Glucose", color: "#f472b6" },
      { name: "ALT", color: "#a78bfa" },
      { name: "AST", color: "#c084fc" },
      { name: "Ure", color: "#fb923c" },
      { name: "Creatinin", color: "#f59e0b" },
      { name: "Cholesterol", color: "#ec4899" },
    ],
    view: {
      sample: { x: 52, y: 62, r: 38, tubes: 12 },
      reaction: { x: 150, y: 62, r: 27, cuvettes: 24 },
      reagent: { x: 246, y: 62, r: 38, bottles: 10 },
      sampleArm: { x: 108, y: 22, len: 32, at: 145, to: 55 },
      reagentArm: { x: 196, y: 18, len: 37, at: 47, to: 128 },
      mixer: { x: 150, y: 89 }, photometer: { x: 123, y: 62 }, wash: { x: 177, y: 62 },
    },
  },
];

export const findModel = (...texts: (string | null | undefined)[]) => deviceModels.find((m) => texts.some((t) => t && m.match.test(t)));

export type DeviceStatus = "running" | "idle" | "maintenance" | "error" | "off";
export const deviceStatusLabel: Record<DeviceStatus, string> = {
  running: "Đang phân tích", idle: "Đang chờ", maintenance: "Đang bảo trì", error: "Cần kiểm tra", off: "Đã tắt",
};

// Trạng thái máy suy ra từ phiếu đang mở của thiết bị: đang sửa = bảo trì; có phiếu báo lỗi chưa xử lý = cần kiểm tra
export function statusFromTickets(open: { status: string }[]): DeviceStatus {
  if (open.some((t) => t.status === "in_progress")) return "maintenance";
  if (open.some((t) => t.status === "new" || t.status === "assigned" || t.status === "waiting_parts")) return "error";
  return "running";
}
