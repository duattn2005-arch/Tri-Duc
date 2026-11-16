import Image from "next/image";
import { brand } from "@/config/brand";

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
            <Image src={brand.logo} alt="" width={brand.logoWidth} height={brand.logoHeight} className="h-7 w-auto" priority />
            <span className="rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold px-2 py-0.5 whitespace-nowrap">● Đang hoạt động</span>
          </div>
          <div className="mt-4 flex gap-4 items-center">
            <svg viewBox={`-1 -1 ${N + 2} ${N + 2}`} className="w-28 h-28 shrink-0 rounded-lg bg-white" shapeRendering="crispEdges">
              {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#102A43" />)}
              <Finder x={0} y={0} /><Finder x={N - 7} y={0} /><Finder x={0} y={N - 7} />
            </svg>
            <div className="min-w-0 text-left">
              <p className="text-[11px] text-slate-500">Thiết bị</p>
              <p className="font-bold text-[#102A43] leading-tight">Máy xét nghiệm sinh hóa</p>
              <p className="mt-2 text-[11px] text-slate-500">Bảo trì kế tiếp</p>
              <p className="font-semibold text-[#0D9488] text-sm">trong 12 ngày</p>
            </div>
          </div>
          <svg viewBox="0 0 300 40" className="mt-4 w-full h-9" fill="none">
            <path className="login-ecg" d="M0 22 H70 l8 -2 l6 2 H110 l6 -18 l8 34 l7 -26 l5 10 H175 l7 -4 l7 4 H300" stroke="#0891B2" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
    </div>
  );
}
