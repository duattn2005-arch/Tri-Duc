import Image from "next/image";
import { brand } from "@/config/brand";
import { CheckCircle2, MapPin } from "lucide-react";

// Mẫu QR trang trí cố định (không phải mã thật): 21×21 ô, 3 ô định vị ở góc
const N = 21;
const finder = (x: number, y: number) =>
  [[0, 0], [N - 7, 0], [0, N - 7]].some(([fx, fy]) => x >= fx && x < fx + 7 && y >= fy && y < fy + 7);
const cells: [number, number][] = [];
for (let y = 0; y < N; y++)
  for (let x = 0; x < N; x++) {
    if (finder(x, y)) continue;
    if (((x * 7 + y * 13 + x * y * 3) % 5) < 2) cells.push([x, y]);
  }
function Finder({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x} y={y} width={7} height={7} fill="#102A43" />
      <rect x={x + 1} y={y + 1} width={5} height={5} fill="#fff" />
      <rect x={x + 2} y={y + 2} width={3} height={3} fill="#0891B2" />
    </g>
  );
}

// Tem thiết bị 3D (đúng loại tem app in ra) xếp lớp chiều sâu – điểm nhấn duy nhất của trang đăng nhập
export function TagScene({ small = false }: { small?: boolean }) {
  return (
    <div className={`login-scene ${small ? "login-scene-sm" : ""}`} aria-hidden>
      <div className="login-stack">
        <div className="login-layer login-layer-3" />
        <div className="login-layer login-layer-2" />
        <div className="login-tag">
          <div className="flex items-center justify-between gap-3">
            <Image src={brand.logo} alt="" width={brand.logoWidth} height={brand.logoHeight} className="h-9 w-auto" priority />
            <span className="rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold px-2.5 py-1 whitespace-nowrap">● Đang hoạt động</span>
          </div>
          <div className="mt-5 flex gap-5 items-center">
            <svg viewBox={`-1 -1 ${N + 2} ${N + 2}`} className="w-36 h-36 shrink-0 rounded-lg bg-white" shapeRendering="crispEdges">
              {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#102A43" />)}
              <Finder x={0} y={0} /><Finder x={N - 7} y={0} /><Finder x={0} y={N - 7} />
            </svg>
            <div className="min-w-0 text-left">
              <p className="text-xs text-slate-500">Thiết bị</p>
              <p className="font-bold text-lg text-[#102A43] leading-snug">Máy xét nghiệm sinh hóa</p>
              <p className="mt-3 text-xs text-slate-500">Bảo trì kế tiếp</p>
              <p className="font-semibold text-[#0D9488]">trong 12 ngày</p>
            </div>
          </div>
          <svg viewBox="0 0 300 40" className="mt-4 w-full h-9" fill="none">
            <path className="login-ecg" d="M0 22 H70 l8 -2 l6 2 H110 l6 -18 l8 34 l7 -26 l5 10 H175 l7 -4 l7 4 H300" stroke="#0891B2" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div className="login-chip login-chip-1">
          <span className="grid place-items-center w-8 h-8 rounded-lg bg-cyan-50 text-[#0891B2]"><MapPin className="w-4 h-4" /></span>
          <span><b className="block">Check-in 08:12</b><span className="text-slate-500 text-xs">Đã ghi GPS</span></span>
        </div>
        <div className="login-chip login-chip-2">
          <span className="grid place-items-center w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600"><CheckCircle2 className="w-4 h-4" /></span>
          <span><b className="block">Phiếu đã hoàn thành</b><span className="text-slate-500 text-xs">Khách đã ký xác nhận</span></span>
        </div>
      </div>
    </div>
  );
}
