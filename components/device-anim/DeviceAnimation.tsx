"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { Building2, Cpu, UserRound, Wrench } from "lucide-react";
import { deviceModels, deviceStatusLabel, type DeviceModel, type DeviceStatus } from "./models";

// Mô phỏng máy xét nghiệm sinh hóa đang chạy: ảnh máy + khung nhìn xuyên nắp kính (SVG nhìn từ trên xuống).
// Chỉ animate transform/opacity; dừng hẳn khi ra khỏi màn hình; giảm chuyển động thì chỉ còn đèn LED.
// Khung thiết kế 440×330: mọi vị trí bên dưới là % của khung này.
const pct = (v: number, of: number) => `${(v / of) * 100}%`;
const X = (v: number) => pct(v, 440), Y = (v: number) => pct(v, 330);

const led: Record<DeviceStatus, string> = {
  running: "bg-emerald-400 shadow-[0_0_8px_2px_rgba(52,211,153,0.8)] animate-[led-blink_1.2s_ease-in-out_infinite]",
  idle: "bg-sky-400 shadow-[0_0_8px_2px_rgba(56,189,248,0.7)] animate-[led-breathe_3.2s_ease-in-out_infinite]",
  maintenance: "bg-amber-400 shadow-[0_0_8px_2px_rgba(251,191,36,0.8)] animate-[led-breathe_2s_ease-in-out_infinite]",
  error: "bg-red-500 shadow-[0_0_10px_3px_rgba(239,68,68,0.85)] animate-[led-blink_0.6s_steps(2,jump-none)_infinite]",
  off: "bg-slate-400",
};
const dot: Record<DeviceStatus, string> = { running: "bg-emerald-500", idle: "bg-sky-500", maintenance: "bg-amber-500", error: "bg-red-500", off: "bg-slate-400" };

const corner = [
  { text: "Thiết bị", icon: Cpu, x: 4, y: 18, to: [116, 136], mobile: true },
  { text: "Kỹ thuật viên", icon: Wrench, x: 436, y: 18, to: [324, 136], mobile: true, right: true },
  { text: "Bệnh viện", icon: Building2, x: 4, y: 292, to: [118, 292], mobile: false },
  { text: "Người bệnh", icon: UserRound, x: 436, y: 292, to: [322, 292], mobile: false, right: true },
];

export function DeviceAnimation({ modelId, status = "running", className = "", baseCount }: { modelId: string; status?: DeviceStatus; className?: string; baseCount?: number }) {
  const model = deviceModels.find((m) => m.id === modelId) ?? deviceModels[0];
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.15 });
  const reduced = useReducedMotion();
  const live = status === "running" && inView && !reduced;
  const [cycle, setCycle] = useState(0);
  const [count, setCount] = useState<number | null>(null);

  // Số mẫu đã chạy: lấy từ dữ liệu thật nếu có, không thì ước theo giờ trong ngày (600 test/giờ từ 7:00)
  useEffect(() => {
    if (baseCount != null) return setCount(baseCount);
    const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Ho_Chi_Minh" }));
    setCount(Math.max(0, Math.round(((now.getHours() - 7) * 60 + now.getMinutes()) * (model.throughput / 60))));
  }, [baseCount, model.throughput]);
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => { setCycle((c) => c + 1); setCount((n) => (n ?? 0) + 1); }, model.cycleMs);
    return () => clearInterval(t);
  }, [live, model.cycleMs]);

  const test = model.tests[cycle % model.tests.length];
  const off = status === "off";

  return (
    <div ref={ref} className={`relative w-full select-none ${className}`} style={{ aspectRatio: "440 / 330" }} aria-label={`${model.name}: ${deviceStatusLabel[status]}`} role="img">
      {/* Đường nét đứt nối nhãn vào máy + khung nhìn xuống nắp kính */}
      <svg viewBox="0 0 440 330" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
        {corner.map((c) => (
          <line key={c.text} x1={c.right ? c.x - 40 : c.x + 40} y1={c.y + 14} x2={c.to[0]} y2={c.to[1]} stroke="var(--c-primary)" strokeOpacity="0.35" strokeDasharray="3 4" vectorEffect="non-scaling-stroke"
            className={c.mobile ? "" : "max-sm:hidden"} />
        ))}
        <path d="M95 104 L154 128 M345 104 L286 128" stroke="var(--c-primary)" strokeOpacity="0.3" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
      </svg>

      {/* Bóng dưới chân máy "thở" nhẹ */}
      <motion.div className="absolute rounded-[50%] bg-[radial-gradient(closest-side,rgba(8,60,70,0.35),transparent)] dark:bg-[radial-gradient(closest-side,rgba(0,0,0,0.6),transparent)]"
        style={{ left: X(115), top: Y(300), width: X(210), height: Y(20) }}
        animate={live ? { scaleX: [1, 1.04, 1], opacity: [0.85, 1, 0.85] } : undefined} transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }} />

      {/* Ảnh máy */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={model.image} alt="" draggable={false} className={`absolute object-contain transition ${off ? "grayscale opacity-60" : ""} ${status === "error" ? "drop-shadow-[0_0_0_rgba(0,0,0,0)]" : ""}`}
        style={{ left: X(110), top: Y(128), width: X(220), height: Y(180.6) }} />
      {status === "error" && <span className="absolute rounded-xl ring-2 ring-red-500/70 animate-pulse pointer-events-none" style={{ left: X(106), top: Y(124), width: X(228), height: Y(189) }} />}

      {/* Đèn trạng thái trên mặt máy */}
      <span className={`absolute w-[1.6%] aspect-square rounded-full ${led[status]}`} style={{ left: X(110 + 0.86 * 220), top: Y(128 + 0.33 * 180.6) }} />

      {/* Khung nhìn xuyên nắp kính */}
      <div className={`absolute overflow-hidden rounded-2xl border border-white/70 dark:border-white/15 shadow-[0_10px_30px_-12px_rgba(14,124,134,0.45)] backdrop-blur-[2px] ${off ? "opacity-40 grayscale" : ""}`}
        style={{ left: X(95), top: Y(4), width: X(250), height: Y(100) }}>
        <ChemView model={model} status={status} live={live} cycle={cycle} color={test.color} />
      </div>

      {/* Nhãn 4 góc (điện thoại chỉ 2 nhãn trên) */}
      {corner.map(({ text, icon: I, x, y, mobile, right }) => (
        <span key={text} className={`absolute inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-surface/90 border border-line shadow-[0_4px_14px_-6px_rgba(15,60,70,0.25)] text-[11px] sm:text-xs font-medium whitespace-nowrap ${mobile ? "" : "max-sm:hidden"}`}
          style={{ top: Y(y), ...(right ? { right: X(440 - x) } : { left: X(x) }) }}>
          <I className="w-3.5 h-3.5 text-primary" />{text}
        </span>
      ))}

      {/* Nhãn dữ liệu cạnh máy */}
      <div className="absolute flex flex-col gap-1.5" style={{ left: X(4), top: Y(150) }}>
        <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] sm:text-xs font-semibold whitespace-nowrap bg-surface/90 ${status === "error" ? "border-red-300 text-red-600" : "border-line"}`}>
          <i className={`w-2 h-2 rounded-full ${dot[status]} ${status === "running" ? "animate-[led-blink_1.2s_ease-in-out_infinite]" : ""}`} />{deviceStatusLabel[status]}
          {status === "maintenance" && <Wrench className="w-3.5 h-3.5 text-amber-600" />}
        </span>
        {!off && <span className="max-sm:hidden px-2 py-1 rounded-lg bg-surface/90 border border-line text-[11px] sm:text-xs whitespace-nowrap"><b className="tabular-nums">{model.throughput}</b> test/giờ</span>}
      </div>
      {!off && (
        <div className="absolute w-[26%] min-w-[96px] rounded-lg bg-surface/90 border border-line p-1.5 sm:p-2 text-[11px] sm:text-xs leading-tight shadow-[0_4px_14px_-6px_rgba(15,60,70,0.25)]" style={{ right: X(4), top: Y(146) }}>
          <p className="font-semibold text-primary-strong">{status === "running" ? test.name : status === "error" ? "Dừng giữa chu trình" : "—"}</p>
          <p className="text-muted mt-0.5">Mẫu <b className="text-fg tabular-nums">{count == null ? "—" : `#${count.toLocaleString("vi-VN")}`}</b></p>
          <p className="text-muted max-sm:hidden">Ủ <b className="text-fg">{model.incubation}</b></p>
          <div className="mt-1 h-1 rounded-full bg-soft overflow-hidden">
            {live
              ? <motion.div key={cycle} className="h-full bg-primary origin-left" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: model.cycleMs / 1000, ease: "linear" }} />
              : <div className={`h-full origin-left ${status === "error" ? "bg-red-500 scale-x-50" : "bg-line-strong scale-x-0"}`} />}
          </div>
        </div>
      )}
    </div>
  );
}

// Bên trong máy nhìn từ trên xuống (viewBox 300×120)
function ChemView({ model, status, live, cycle, color }: { model: DeviceModel; status: DeviceStatus; live: boolean; cycle: number; color: string }) {
  const v = model.view;
  const d = model.cycleMs / 1000;
  const step = (n: number) => ({ rotate: cycle * (360 / n) });
  const stepT = { duration: 0.6, ease: "easeInOut" as const };
  // Tư thế đứng yên theo trạng thái: chờ/tắt = về vị trí gốc; bảo trì = nâng kim ở giữa; lỗi = kẹt trên cuvette
  const rest = status === "maintenance" ? { s: (v.sampleArm.at + v.sampleArm.to) / 2, r: (v.reagentArm.at + v.reagentArm.to) / 2, tip: 1.25 }
    : status === "error" ? { s: v.sampleArm.to, r: v.reagentArm.at, tip: 0.65 } : { s: v.sampleArm.at, r: v.reagentArm.at, tip: 1 };
  // Keyframe trong 1 chu trình (khởi động lại mỗi chu trình nhờ key={cycle})
  const k = (prop: "rotate" | "scale" | "opacity", times: number[], values: number[]) => ({ animate: { [prop]: values }, transition: { duration: d, times, ease: "easeInOut" as const } });

  const Arm = ({ arm, rot, tip, tone, restAngle }: { arm: DeviceModel["view"]["sampleArm"]; rot: ReturnType<typeof k>; tip: ReturnType<typeof k>; tone: string; restAngle: number }) => (
    <motion.g key={live ? `a${cycle}` : "a"} initial={{ rotate: live ? arm.at : restAngle }} animate={live ? rot.animate : { rotate: restAngle }} transition={live ? rot.transition : { duration: 0.5 }}>
      {/* vòng tròn ẩn tâm tại trục: tâm khung bao = trục quay */}
      <circle cx={arm.x} cy={arm.y} r={arm.len + 5} fill="none" />
      <line x1={arm.x} y1={arm.y} x2={arm.x + arm.len} y2={arm.y} stroke="#64748b" strokeWidth="3.2" strokeLinecap="round" />
      <line x1={arm.x} y1={arm.y} x2={arm.x + arm.len} y2={arm.y} stroke="#e2e8f0" strokeWidth="1.2" strokeLinecap="round" />
      <motion.circle cx={arm.x + arm.len} cy={arm.y} r="3.4" fill={tone} stroke="#fff" strokeWidth="1"
        animate={live ? tip.animate : { scale: rest.tip }} transition={live ? tip.transition : { duration: 0.4 }} />
      <circle cx={arm.x} cy={arm.y} r="4.5" fill="#94a3b8" stroke="#fff" strokeWidth="1.2" />
    </motion.g>
  );

  const ring = (n: number, r: number, cx: number, cy: number) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { i, x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), deg: (i / n) * 360 };
  });
  const caps = ["#ef4444", "#8b5cf6", "#3b82f6"];
  const at = (arm: DeviceModel["view"]["sampleArm"], deg: number) => ({ x: arm.x + arm.len * Math.cos((deg * Math.PI) / 180), y: arm.y + arm.len * Math.sin((deg * Math.PI) / 180) });
  const B = at(v.sampleArm, v.sampleArm.to), D = at(v.reagentArm, v.reagentArm.to);

  return (
    <svg viewBox="0 0 300 120" className="w-full h-full" aria-hidden>
      <defs>
        <linearGradient id="dv-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#e9fbff" /><stop offset="100%" stopColor="#c7ecf3" /></linearGradient>
        <linearGradient id="dv-sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#fff" stopOpacity="0.55" /><stop offset="45%" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <radialGradient id="dv-frost"><stop offset="0%" stopColor="#fff" stopOpacity="0.75" /><stop offset="100%" stopColor="#dff6ff" stopOpacity="0" /></radialGradient>
        <linearGradient id="dv-beam" x1="0" x2="1"><stop offset="0%" stopColor="#fef08a" stopOpacity="0" /><stop offset="50%" stopColor="#fde047" /><stop offset="100%" stopColor="#fef08a" stopOpacity="0" /></linearGradient>
      </defs>
      <rect width="300" height="120" fill="url(#dv-glass)" className="dark:opacity-80" />
      <rect x="6" y="6" width="288" height="108" rx="10" fill="#0e7c86" fillOpacity="0.05" stroke="#0e7c86" strokeOpacity="0.15" />

      {/* Đĩa mẫu: xoay từng nấc đưa ống tới vị trí hút */}
      <motion.g animate={step(v.sample.tubes)} transition={stepT}>
        <circle cx={v.sample.x} cy={v.sample.y} r={v.sample.r + 4} fill="#fff" fillOpacity="0.55" stroke="#94a3b8" strokeOpacity="0.6" />
        <circle cx={v.sample.x} cy={v.sample.y} r={v.sample.r - 9} fill="#fff" fillOpacity="0.4" stroke="#94a3b8" strokeOpacity="0.4" />
        {ring(v.sample.tubes, v.sample.r * 0.97, v.sample.x, v.sample.y).map((p) => (
          <circle key={p.i} cx={p.x} cy={p.y} r="4.3" fill={caps[p.i % 3]} stroke="#fff" strokeWidth="1.2" />
        ))}
        <circle cx={v.sample.x} cy={v.sample.y} r="5" fill="#cbd5e1" />
      </motion.g>

      {/* Đĩa hóa chất (làm lạnh, có sương mờ) */}
      <motion.g animate={step(v.reagent.bottles)} transition={stepT}>
        <circle cx={v.reagent.x} cy={v.reagent.y} r={v.reagent.r + 4} fill="#f0f9ff" fillOpacity="0.8" stroke="#7dd3fc" strokeOpacity="0.7" />
        {ring(v.reagent.bottles, v.reagent.r * 0.8, v.reagent.x, v.reagent.y).map((p) => (
          <rect key={p.i} x={p.x - 4.5} y={p.y - 6} width="9" height="12" rx="2.5" fill={p.i % 2 ? "#e0f2fe" : "#fff"} stroke="#38bdf8" strokeOpacity="0.8" transform={`rotate(${p.deg + 90} ${p.x} ${p.y})`} />
        ))}
        <circle cx={v.reagent.x} cy={v.reagent.y} r="6" fill="#bae6fd" />
      </motion.g>
      <motion.circle cx={v.reagent.x} cy={v.reagent.y} r={v.reagent.r + 6} fill="url(#dv-frost)" animate={live ? { opacity: [0.6, 0.95, 0.6] } : { opacity: 0.7 }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }} />

      {/* Đĩa phản ứng: nhiều cuvette trong suốt, xoay đều mỗi chu trình */}
      <circle cx={v.reaction.x} cy={v.reaction.y} r={v.reaction.r + 8} fill="#fff" fillOpacity="0.5" stroke="#0e7c86" strokeOpacity="0.35" />
      <motion.g animate={step(v.reaction.cuvettes)} transition={stepT}>
        {ring(v.reaction.cuvettes, v.reaction.r, v.reaction.x, v.reaction.y).map((p) => (
          <rect key={p.i} x={p.x - 2.2} y={p.y - 3.4} width="4.4" height="6.8" rx="1" fill="#fff" fillOpacity="0.85" stroke="#0e7c86" strokeOpacity="0.5" strokeWidth="0.8" transform={`rotate(${p.deg + 90} ${p.x} ${p.y})`} />
        ))}
      </motion.g>
      <circle cx={v.reaction.x} cy={v.reaction.y} r={v.reaction.r - 9} fill="#ecfeff" stroke="#0e7c86" strokeOpacity="0.25" />
      <text x={v.reaction.x} y={v.reaction.y + 3} textAnchor="middle" fontSize="8" fontWeight="700" fill="#0e7c86" fillOpacity="0.7">37°C</text>

      {/* Bộ đo quang: tia sáng quét qua cuvette */}
      <rect x={v.photometer.x - 14} y={v.photometer.y - 5} width="6" height="10" rx="1.5" fill="#334155" />
      {live && (
        <motion.rect x={v.photometer.x - 8} y={v.photometer.y - 1.2} width="16" height="2.4" rx="1.2" fill="url(#dv-beam)"
          animate={{ x: [0, 10, 0], opacity: [0, 1, 0] }} transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }} />
      )}

      {/* Trạm rửa: kim rửa hạ xuống, bọt nước, cuvette trong lại */}
      <motion.circle cx={v.wash.x + 6} cy={v.wash.y} r="3" fill="#94a3b8" stroke="#fff"
        key={live ? `w${cycle}` : "w"} {...(live ? k("scale", [0, 0.08, 0.14, 0.3, 0.36, 1], [1, 1, 0.65, 0.65, 1, 1]) : {})} />
      {live && [0, 1, 2].map((i) => (
        <motion.circle key={`${cycle}-${i}`} cx={v.wash.x + 2 + i * 3} cy={v.wash.y + 2} r="1.2" fill="#7dd3fc"
          initial={{ opacity: 0, y: 0 }} animate={{ opacity: [0, 0, 1, 0], y: [0, 0, -5, -8] }} transition={{ duration: d * 0.36, times: [0, 0.4, 0.7, 1], delay: i * 0.12 }} />
      ))}

      {/* Que khuấy + cuvette đổi màu dần (vàng nhạt -> màu xét nghiệm) */}
      <rect x={v.mixer.x - 3} y={v.mixer.y - 5} width="6" height="10" rx="1.2" fill="#fff" stroke="#0e7c86" strokeOpacity="0.6" />
      {live && <>
        <motion.rect x={v.mixer.x - 2.2} y={v.mixer.y - 4} width="4.4" height="8" rx="0.8" fill="#fde68a" key={`y${cycle}`} initial={{ opacity: 0 }} {...k("opacity", [0, 0.6, 0.66, 0.84, 1], [0, 0, 1, 0, 0])} />
        <motion.rect x={v.mixer.x - 2.2} y={v.mixer.y - 4} width="4.4" height="8" rx="0.8" fill={color} key={`c${cycle}`} initial={{ opacity: 0 }} {...k("opacity", [0, 0.7, 0.86, 0.96, 1], [0, 0, 1, 1, 0])} />
      </>}
      <motion.g key={live ? `m${cycle}` : "m"} animate={live ? { rotate: [0, 0, 720, 720] } : { rotate: 0 }}
        transition={live ? { duration: d, times: [0, 0.66, 0.82, 1], ease: "linear" } : { duration: 0 }}>
        <line x1={v.mixer.x - 4} y1={v.mixer.y + 9} x2={v.mixer.x + 4} y2={v.mixer.y + 9} stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx={v.mixer.x} cy={v.mixer.y + 9} r="1.8" fill="#64748b" />
      </motion.g>

      {/* Giọt mẫu / hóa chất nhả vào cuvette */}
      {live && <>
        <motion.circle key={`b${cycle}`} cx={B.x} cy={B.y} r="2" fill="#f87171" initial={{ opacity: 0 }} {...k("opacity", [0, 0.36, 0.4, 0.5, 1], [0, 0, 1, 0, 0])} />
        <motion.circle key={`d${cycle}`} cx={D.x} cy={D.y} r="2" fill="#60a5fa" initial={{ opacity: 0 }} {...k("opacity", [0, 0.58, 0.62, 0.72, 1], [0, 0, 1, 0, 0])} />
      </>}

      {/* Kim hút mẫu: ống mẫu -> hạ/nâng -> sang cuvette -> nhả -> về */}
      <Arm arm={v.sampleArm} tone="#f97316" restAngle={rest.s}
        rot={k("rotate", [0, 0.22, 0.32, 0.42, 0.52, 1], [v.sampleArm.at, v.sampleArm.at, v.sampleArm.to, v.sampleArm.to, v.sampleArm.at, v.sampleArm.at])}
        tip={k("scale", [0, 0.12, 0.2, 0.22, 0.34, 0.38, 0.41, 1], [1, 0.6, 0.6, 1, 0.6, 0.6, 1, 1])} />
      {/* Kim hóa chất: hút ở đĩa lạnh -> nhỏ vào cùng cuvette */}
      <Arm arm={v.reagentArm} tone="#0ea5e9" restAngle={rest.r}
        rot={k("rotate", [0, 0.5, 0.56, 0.64, 0.72, 1], [v.reagentArm.at, v.reagentArm.at, v.reagentArm.to, v.reagentArm.to, v.reagentArm.at, v.reagentArm.at])}
        tip={k("scale", [0, 0.42, 0.48, 0.5, 0.58, 0.62, 0.64, 1], [1, 0.6, 0.6, 1, 1, 0.6, 1, 1])} />

      {/* Ánh kính phủ trên cùng */}
      <rect width="300" height="120" fill="url(#dv-sheen)" />
    </svg>
  );
}
