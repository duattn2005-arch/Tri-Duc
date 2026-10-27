"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { deviceModels, deviceStatusLabel, type DeviceModel, type DeviceStatus } from "./models";

// Mô phỏng máy xét nghiệm sinh hóa đang chạy: bên trong máy (SVG nhìn từ trên xuống) đặt nghiêng 3D (perspective + rotateX)
// đúng sau ô kính nắp máy trong ảnh, phủ lớp kính xanh + ánh phản chiếu. Chỉ animate transform/opacity;
// dừng khi ra khỏi màn hình; giảm chuyển động thì chỉ còn đèn LED.
const led: Record<DeviceStatus, string> = {
  running: "bg-emerald-400 shadow-[0_0_8px_2px_rgba(52,211,153,0.8)] animate-[led-blink_1.2s_ease-in-out_infinite]",
  idle: "bg-sky-400 shadow-[0_0_8px_2px_rgba(56,189,248,0.7)] animate-[led-breathe_3.2s_ease-in-out_infinite]",
  maintenance: "bg-amber-400 shadow-[0_0_8px_2px_rgba(251,191,36,0.8)] animate-[led-breathe_2s_ease-in-out_infinite]",
  error: "bg-red-500 shadow-[0_0_10px_3px_rgba(239,68,68,0.85)] animate-[led-blink_0.6s_steps(2,jump-none)_infinite]",
  off: "bg-slate-400",
};

export function DeviceAnimation({ modelId, status = "running", className = "", crop }: { modelId: string; status?: DeviceStatus; className?: string; crop?: number }) {
  const model = deviceModels.find((m) => m.id === modelId) ?? deviceModels[0];
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.15 });
  const reduced = useReducedMotion();
  const live = status === "running" && inView && !reduced;
  const [cycle, setCycle] = useState(0);
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => setCycle((c) => c + 1), model.cycleMs);
    return () => clearInterval(t);
  }, [live, model.cycleMs]);

  // Đơn vị: điểm ảnh của ảnh gốc. Phía trên chừa chỗ cho mặt trong máy nhô lên dưới nắp kính trong;
  // crop (0..1) chỉ hiện phần trên của máy (cận cảnh nắp + mặt máy), mờ dần ở đáy
  const { imgW: W, imgH: H, glass: g } = model;
  const head = H * g.head;
  const shown = crop ? H * crop : H * 1.07;
  const total = head + shown;
  const L = (x: number) => `${(x / W) * 100}%`;
  const T = (y: number) => `${((head + y) / total) * 100}%`;
  const gx = (g.x / 100) * W, gw = (g.w / 100) * W, gb = ((g.y + g.h) / 100) * H; // ô kính: trái, rộng, đáy
  const off = status === "off";
  const fade = crop ? { WebkitMaskImage: "linear-gradient(#000 78%, transparent)", maskImage: "linear-gradient(#000 78%, transparent)" } : undefined;

  return (
    <div ref={ref} className={`relative w-full select-none ${className}`} style={{ aspectRatio: `${W} / ${total}`, ...fade }}
      role="img" aria-label={`${model.name}: ${deviceStatusLabel[status]}`}>
      {/* Bóng dưới chân máy "thở" nhẹ (chỉ khi hiện cả máy) */}
      {!crop && (
        <motion.div className="absolute rounded-[50%] bg-[radial-gradient(closest-side,rgba(8,60,70,0.35),transparent)] dark:bg-[radial-gradient(closest-side,rgba(0,0,0,0.6),transparent)]"
          style={{ left: "6%", right: "6%", top: T(H * 0.97), height: `${((H * 0.08) / total) * 100}%` }}
          animate={live ? { scaleX: [1, 1.04, 1], opacity: [0.85, 1, 0.85] } : undefined} transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }} />
      )}

      {/* Ảnh máy (vỏ) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={model.image} alt="" draggable={false} className={`absolute max-w-none ${off ? "grayscale opacity-60" : ""}`}
        style={{ left: 0, top: T(0), width: "100%", height: `${(H / total) * 100}%` }} />

      {/* Mặt trong máy nghiêng 3D dưới nắp kính trong: đáy khớp mép dưới ô kính, nhô lên phía trên */}
      <div className={`absolute ${off ? "grayscale opacity-50" : ""}`} style={{ left: L(gx), width: L(gw), top: 0, height: T(gb), perspective: `${gw * 2.2}px`, perspectiveOrigin: "50% 30%" }}>
        <div className="absolute inset-x-0 bottom-0" style={{ aspectRatio: "300 / 120", transform: `rotateX(${g.tilt}deg)`, transformOrigin: "50% 100%" }}>
          <ChemView model={model} status={status} live={live} cycle={cycle} color={model.tests[cycle % model.tests.length].color} />
          {/* Nắp kính trong: ánh xanh + vệt phản chiếu, viền sáng */}
          <div className="absolute inset-0 rounded-[6%] ring-1 ring-white/80 bg-gradient-to-b from-white/10 via-sky-200/10 to-sky-400/25 shadow-[inset_0_0_18px_rgba(14,124,134,0.25)]" />
          <div className="absolute inset-0 rounded-[6%] bg-[linear-gradient(110deg,transparent_28%,rgba(255,255,255,0.5)_40%,transparent_50%)]" />
        </div>
      </div>

      {status === "error" && <span className="absolute inset-x-0 rounded-2xl ring-2 ring-red-500/70 animate-pulse pointer-events-none" style={{ top: T(-H * 0.02), bottom: crop ? "8%" : T(H * 1.0) }} />}

      {/* Đèn trạng thái trên mặt máy */}
      <span className="absolute aspect-square rounded-full" style={{ width: `${crop ? 2.6 : 2.2}%`, left: `${model.led.x}%`, top: T((model.led.y / 100) * H) }}>
        <span className={`block w-full h-full rounded-full ${led[status]}`} />
      </span>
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
