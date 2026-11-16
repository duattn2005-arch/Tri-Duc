import { CalendarCheck, QrCode, Wrench } from "lucide-react";

// Hình bệnh viện isometric vẽ bằng SVG: điểm 3D (x, y, z) → toạ độ màn hình
const C = Math.cos(Math.PI / 6);
const pt = (x: number, y: number, z: number) => `${((x - y) * C).toFixed(2)},${((x + y) * 0.5 - z).toFixed(2)}`;
const quad = (ps: [number, number, number][]) => ps.map((p) => pt(...p)).join(" ");

type B = { x: number; y: number; w: number; d: number; h: number; z?: number; win?: boolean; id: string };
function Box({ x, y, w, d, h: top, z: z0 = 0, win = true, id }: B) {
  const X = x + w, Y = y + d, h = top, wins: string[][] = [[], []];
  if (win)
    for (let z = z0 + 6; z + 5 < h; z += 8) {
      for (let i = x + 2; i + 3 <= X - 1; i += 5) wins[0].push(quad([[i, Y, z], [i + 3, Y, z], [i + 3, Y, z + 4.5], [i, Y, z + 4.5]]));
      for (let j = y + 2; j + 3 <= Y - 1; j += 5) wins[1].push(quad([[X, j, z], [X, j + 3, z], [X, j + 3, z + 4.5], [X, j, z + 4.5]]));
    }
  return (
    <g>
      <polygon points={quad([[x, Y, z0], [X, Y, z0], [X, Y, h], [x, Y, h]])} fill="#E3EFF6" />
      <polygon points={quad([[X, y, z0], [X, Y, z0], [X, Y, h], [X, y, h]])} fill="#C9DEEA" />
      <polygon points={quad([[x, y, h], [X, y, h], [X, Y, h], [x, Y, h]])} fill="#FFFFFF" />
      {wins[0].map((p) => <polygon key={p} points={p} fill={`url(#${id}w)`} />)}
      {wins[1].map((p) => <polygon key={p} points={p} fill={`url(#${id}v)`} />)}
    </g>
  );
}
function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  const [gx, gy] = pt(x, y, 0).split(",").map(Number), [cx, cy] = pt(x, y, 11 * s).split(",").map(Number);
  return (
    <g>
      <ellipse cx={gx} cy={gy} rx={5 * s} ry={2.5 * s} fill="#0F3D4A" opacity="0.12" />
      <line x1={gx} y1={gy} x2={cx} y2={cy} stroke="#8B5E3C" strokeWidth={1.6 * s} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={5.5 * s} fill="#34C38F" />
      <circle cx={cx - 1.8 * s} cy={cy - 1.8 * s} r={2.6 * s} fill="#6EE7B7" opacity="0.8" />
    </g>
  );
}

function Hospital({ id }: { id: string }) {
  const top = 78; // mái toà chính
  return (
    <svg viewBox="-100 -92 200 190" className="w-full h-auto" aria-hidden>
      <defs>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#38BDF8" /><stop offset="1" stopColor="#0891B2" /></linearGradient>
        <linearGradient id={`${id}v`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0EA5E9" /><stop offset="1" stopColor="#0E7490" /></linearGradient>
        <radialGradient id={`${id}s`}><stop offset="0" stopColor="#0B5566" stopOpacity="0.25" /><stop offset="1" stopColor="#0B5566" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="0" cy="62" rx="95" ry="30" fill={`url(#${id}s)`} />
      {/* nền */}
      <polygon points={quad([[0, 100, -4], [100, 100, -4], [100, 100, 0], [0, 100, 0]])} fill="#D5E6EF" />
      <polygon points={quad([[100, 0, -4], [100, 100, -4], [100, 100, 0], [100, 0, 0]])} fill="#BFD6E2" />
      <polygon points={quad([[0, 0, 0], [100, 0, 0], [100, 100, 0], [0, 100, 0]])} fill="#F7FBFD" />
      <polygon points={quad([[4, 66, 0], [34, 66, 0], [34, 96, 0], [4, 96, 0]])} fill="#BBF0D5" />
      <polygon points={quad([[66, 62, 0], [96, 62, 0], [96, 96, 0], [66, 96, 0]])} fill="#BBF0D5" />
      <polygon points={quad([[40, 56, 0], [58, 56, 0], [58, 100, 0], [40, 100, 0]])} fill="#E2ECF2" />
      <Tree x={8} y={10} /><Tree x={90} y={8} s={0.9} />
      <Box id={id} x={8} y={32} w={26} d={26} h={42} />
      <Box id={id} x={36} y={18} w={26} d={28} h={top} />
      <Box id={id} x={38} y={46} w={22} d={9} h={10} win={false} />
      <Box id={id} x={64} y={30} w={28} d={24} h={34} />
      {/* biển chữ thập đỏ trên mái */}
      <Box id={id} x={45} y={28} w={8} d={2} z={top} h={top + 14} win={false} />
      <polygon points={quad([[48, 30, top + 4], [50, 30, top + 4], [50, 30, top + 12], [48, 30, top + 12]])} fill="#E11D2E" />
      <polygon points={quad([[46, 30, top + 7], [52, 30, top + 7], [52, 30, top + 9], [46, 30, top + 9]])} fill="#E11D2E" />
      <Tree x={12} y={76} /><Tree x={24} y={88} s={1.1} /><Tree x={30} y={72} s={0.8} />
      <Tree x={72} y={70} s={0.9} /><Tree x={86} y={80} s={1.1} /><Tree x={76} y={90} />
    </svg>
  );
}

const chips = [
  { icon: QrCode, text: "Mã QR từng thiết bị", cls: "left-[2%] top-[6%]" },
  { icon: CalendarCheck, text: "Lịch bảo trì", cls: "right-[0%] top-[18%]" },
  { icon: Wrench, text: "Phiếu sửa chữa", cls: "right-[10%] bottom-[2%]" },
];

// Minh họa trang đăng nhập: bệnh viện isometric + thẻ tính năng nổi
export function HospitalScene({ small = false }: { small?: boolean }) {
  return (
    <div className={`relative mx-auto ${small ? "w-[260px]" : "w-full max-w-[560px]"}`} aria-hidden>
      <div className="login-float"><Hospital id={small ? "lgm" : "lgd"} /></div>
      {!small && chips.map(({ icon: Icon, text, cls }) => (
        <div key={text} className={`login-chip absolute ${cls}`}>
          <span className="grid place-items-center size-10 rounded-xl bg-primary-soft text-primary"><Icon className="size-5" /></span>
          <span className="font-semibold text-fg">{text}</span>
        </div>
      ))}
    </div>
  );
}
