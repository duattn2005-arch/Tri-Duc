"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { deviceModels, deviceStatusLabel, type DeviceModel, type DeviceStatus } from "./models";

// Mô phỏng máy xét nghiệm sinh hóa đang chạy: mặt trong máy (SVG nhìn từ trên xuống) nghiêng 3D (perspective + rotateX)
// nhô lên dưới nắp kính trong của ảnh máy. Chỉ animate transform/opacity; dừng khi ra khỏi màn hình;
// giảm chuyển động thì chỉ còn đèn LED.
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
      <div className={`absolute ${off ? "grayscale opacity-50" : ""}`} style={{ left: L(gx), width: L(gw), top: 0, height: T(gb), perspective: "700px", perspectiveOrigin: "50% 20%" }}>
        <div className="absolute inset-x-0 bottom-0" style={{ aspectRatio: "300 / 120", transform: `rotateX(${g.tilt}deg)`, transformOrigin: "50% 100%" }}>
          <ChemView model={model} status={status} live={live} cycle={cycle} color={model.tests[cycle % model.tests.length].color} />
          {/* Nắp kính trong: viền sáng + vệt phản chiếu nhẹ (không phủ màu để khỏi mờ) */}
          <div className="absolute inset-0 rounded-[3%] ring-1 ring-white/70" />
          <div className="absolute inset-0 rounded-[3%] bg-[linear-gradient(110deg,transparent_30%,rgba(255,255,255,0.22)_40%,transparent_48%)]" />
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

// Mặt trong máy nhìn từ trên xuống (viewBox 300×120): nền khoang tối, đĩa trắng nét, màu bão hòa để rõ ở cỡ nhỏ
function ChemView({ model, status, live, cycle, color }: { model: DeviceModel; status: DeviceStatus; live: boolean; cycle: number; color: string }) {
  const v = model.view;
  const d = model.cycleMs / 1000;
  const stepT = { duration: 0.7, ease: "easeInOut" as const };
  // Tư thế đứng yên: chờ/tắt = về gốc; bảo trì = nâng kim ở giữa; lỗi = kẹt trên cuvette
  const rest = status === "maintenance" ? { s: (v.sampleArm.at + v.sampleArm.to) / 2, r: (v.reagentArm.at + v.reagentArm.to) / 2, tip: 1.3 }
    : status === "error" ? { s: v.sampleArm.to, r: v.reagentArm.at, tip: 0.6 } : { s: v.sampleArm.at, r: v.reagentArm.at, tip: 1 };
  // Keyframe trong 1 chu trình (khởi động lại mỗi chu trình nhờ key={cycle})
  const k = (prop: "rotate" | "scale" | "opacity", times: number[], values: number[]) => ({ animate: { [prop]: values }, transition: { duration: d, times, ease: "easeInOut" as const } });

  const Arm = ({ arm, rot, tip, tone, restAngle }: { arm: DeviceModel["view"]["sampleArm"]; rot: ReturnType<typeof k>; tip: ReturnType<typeof k>; tone: string; restAngle: number }) => (
    <motion.g key={live ? `a${cycle}` : "a"} initial={{ rotate: live ? arm.at : restAngle }} animate={live ? rot.animate : { rotate: restAngle }} transition={live ? rot.transition : { duration: 0.5 }}>
      {/* vòng tròn ẩn tâm tại trục: tâm khung bao = trục quay */}
      <circle cx={arm.x} cy={arm.y} r={arm.len + 6} fill="none" />
      <line x1={arm.x} y1={arm.y} x2={arm.x + arm.len} y2={arm.y} stroke="#0f172a" strokeOpacity="0.35" strokeWidth="6" strokeLinecap="round" transform="translate(1.5 2)" />
      <line x1={arm.x} y1={arm.y} x2={arm.x + arm.len} y2={arm.y} stroke="#cbd5e1" strokeWidth="5" strokeLinecap="round" />
      <line x1={arm.x} y1={arm.y - 1} x2={arm.x + arm.len} y2={arm.y - 1} stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
      <motion.g animate={live ? tip.animate : { scale: rest.tip }} transition={live ? tip.transition : { duration: 0.4 }}>
        <circle cx={arm.x + arm.len} cy={arm.y} r="5.2" fill={tone} stroke="#fff" strokeWidth="1.6" />
        <circle cx={arm.x + arm.len} cy={arm.y} r="1.6" fill="#fff" />
      </motion.g>
      <circle cx={arm.x} cy={arm.y} r="6.5" fill="#94a3b8" stroke="#fff" strokeWidth="1.6" />
    </motion.g>
  );

  const ring = (n: number, r: number, cx: number, cy: number) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { i, x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), deg: (i / n) * 360 };
  });
  const caps = ["#ef4444", "#8b5cf6", "#2563eb"];
  const at = (arm: DeviceModel["view"]["sampleArm"], deg: number) => ({ x: arm.x + arm.len * Math.cos((deg * Math.PI) / 180), y: arm.y + arm.len * Math.sin((deg * Math.PI) / 180) });
  const B = at(v.sampleArm, v.sampleArm.to), D = at(v.reagentArm, v.reagentArm.to);
  const tubeStep = 360 / v.sample.tubes;
  // Đĩa mẫu bước 2 nấc mỗi chu trình, đĩa hóa chất 1 nấc, đĩa phản ứng quay đều liên tục
  const sampleRot = cycle * 2 * tubeStep;

  return (
    <svg viewBox="0 0 300 120" className="w-full h-full" aria-hidden shapeRendering="geometricPrecision">
      <defs>
        <radialGradient id="dv-bay" cx="50%" cy="40%" r="75%"><stop offset="0%" stopColor="#1f5f6b" /><stop offset="100%" stopColor="#0b2f36" /></radialGradient>
        <radialGradient id="dv-frost"><stop offset="0%" stopColor="#e0f7ff" stopOpacity="0.85" /><stop offset="100%" stopColor="#e0f7ff" stopOpacity="0" /></radialGradient>
        <linearGradient id="dv-beam" x1="0" x2="1"><stop offset="0%" stopColor="#fde047" stopOpacity="0" /><stop offset="50%" stopColor="#fef08a" /><stop offset="100%" stopColor="#fde047" stopOpacity="0" /></linearGradient>
      </defs>
      {/* Khoang máy */}
      <rect width="300" height="120" rx="8" fill="url(#dv-bay)" />
      <rect x="3" y="3" width="294" height="114" rx="7" fill="none" stroke="#5eead4" strokeOpacity="0.25" />

      {/* Đĩa mẫu: xoay từng nấc đưa ống tới vị trí hút (giữa chu trình 1 nấc, cuối chu trình 1 nấc) */}
      <motion.g key={live ? `s${cycle}` : "s"}
        animate={live ? { rotate: [sampleRot, sampleRot, sampleRot + tubeStep, sampleRot + tubeStep, sampleRot + 2 * tubeStep] } : { rotate: sampleRot }}
        transition={live ? { duration: d, times: [0, 0.44, 0.52, 0.92, 1], ease: "easeInOut" } : stepT}>
        <circle cx={v.sample.x} cy={v.sample.y} r={v.sample.r + 6} fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.2" />
        <circle cx={v.sample.x} cy={v.sample.y} r={v.sample.r - 10} fill="#e2e8f0" />
        {ring(v.sample.tubes, v.sample.r * 0.97, v.sample.x, v.sample.y).map((p) => (
          <g key={p.i}><circle cx={p.x} cy={p.y} r="5.6" fill={caps[p.i % 3]} stroke="#fff" strokeWidth="1.6" /><circle cx={p.x - 1.4} cy={p.y - 1.4} r="1.4" fill="#fff" fillOpacity="0.6" /></g>
        ))}
        <circle cx={v.sample.x} cy={v.sample.y} r="6" fill="#64748b" />
      </motion.g>

      {/* Đĩa hóa chất (làm lạnh, có sương) */}
      <motion.g animate={{ rotate: cycle * (360 / v.reagent.bottles) }} transition={stepT}>
        <circle cx={v.reagent.x} cy={v.reagent.y} r={v.reagent.r + 6} fill="#f0f9ff" stroke="#38bdf8" strokeWidth="1.2" />
        {ring(v.reagent.bottles, v.reagent.r * 0.8, v.reagent.x, v.reagent.y).map((p) => (
          <rect key={p.i} x={p.x - 5.5} y={p.y - 7.5} width="11" height="15" rx="3" fill={p.i % 2 ? "#bae6fd" : "#fff"} stroke="#0284c7" strokeWidth="1" transform={`rotate(${p.deg + 90} ${p.x} ${p.y})`} />
        ))}
        <circle cx={v.reagent.x} cy={v.reagent.y} r="7" fill="#7dd3fc" />
      </motion.g>
      <motion.circle cx={v.reagent.x} cy={v.reagent.y} r={v.reagent.r + 8} fill="url(#dv-frost)" animate={live ? { opacity: [0.35, 0.7, 0.35] } : { opacity: 0.45 }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }} />

      {/* Đĩa phản ứng: cuvette trong suốt, quay đều liên tục; cứ 4 cuvette có 1 cuvette đang phản ứng (màu xét nghiệm) */}
      <circle cx={v.reaction.x} cy={v.reaction.y} r={v.reaction.r + 10} fill="#f8fafc" stroke="#14b8a6" strokeWidth="1.4" />
      <motion.g animate={live ? { rotate: [0, 360] } : { rotate: 0 }} transition={live ? { duration: 24, repeat: Infinity, ease: "linear" } : { duration: 0 }}>
        {ring(v.reaction.cuvettes, v.reaction.r, v.reaction.x, v.reaction.y).map((p) => (
          <rect key={p.i} x={p.x - 2.8} y={p.y - 4.2} width="5.6" height="8.4" rx="1.2" fill={p.i % 4 === 0 ? color : "#ecfeff"} fillOpacity={p.i % 4 === 0 ? 0.85 : 1} stroke="#0e7c86" strokeWidth="0.9" transform={`rotate(${p.deg + 90} ${p.x} ${p.y})`} />
        ))}
      </motion.g>
      <circle cx={v.reaction.x} cy={v.reaction.y} r={v.reaction.r - 10} fill="#0e7c86" />
      <text x={v.reaction.x} y={v.reaction.y + 3.5} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">37°C</text>

      {/* Bộ đo quang: tia sáng quét qua cuvette */}
      <rect x={v.photometer.x - 17} y={v.photometer.y - 6} width="8" height="12" rx="2" fill="#1e293b" stroke="#fde047" strokeWidth="0.8" />
      {live && (
        <motion.rect x={v.photometer.x - 9} y={v.photometer.y - 2} width="22" height="4" rx="2" fill="url(#dv-beam)"
          animate={{ opacity: [0, 1, 1, 0], scaleX: [0.3, 1, 1, 0.3] }} transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }} />
      )}

      {/* Trạm rửa: kim rửa hạ xuống, bọt nước */}
      <motion.circle cx={v.wash.x + 8} cy={v.wash.y} r="4" fill="#cbd5e1" stroke="#fff" strokeWidth="1.2"
        key={live ? `w${cycle}` : "w"} {...(live ? k("scale", [0, 0.08, 0.14, 0.3, 0.36, 1], [1, 1, 0.6, 0.6, 1, 1]) : {})} />
      {live && [0, 1, 2].map((i) => (
        <motion.circle key={`${cycle}-${i}`} cx={v.wash.x + 3 + i * 4} cy={v.wash.y + 3} r="1.8" fill="#7dd3fc"
          initial={{ opacity: 0, y: 0 }} animate={{ opacity: [0, 0, 1, 0], y: [0, 0, -6, -10] }} transition={{ duration: d * 0.36, times: [0, 0.4, 0.7, 1], delay: i * 0.12 }} />
      ))}

      {/* Que khuấy + cuvette đổi màu dần (vàng nhạt -> màu xét nghiệm) */}
      <rect x={v.mixer.x - 4} y={v.mixer.y - 6} width="8" height="12" rx="1.6" fill="#fff" stroke="#0e7c86" strokeWidth="1" />
      {live && <>
        <motion.rect key={`y${cycle}`} x={v.mixer.x - 3} y={v.mixer.y - 5} width="6" height="10" rx="1" fill="#fde047" initial={{ opacity: 0 }} {...k("opacity", [0, 0.6, 0.66, 0.84, 1], [0, 0, 1, 0, 0])} />
        <motion.rect key={`c${cycle}`} x={v.mixer.x - 3} y={v.mixer.y - 5} width="6" height="10" rx="1" fill={color} initial={{ opacity: 0 }} {...k("opacity", [0, 0.7, 0.86, 0.96, 1], [0, 0, 1, 1, 0])} />
      </>}
      <motion.g key={live ? `m${cycle}` : "m"} animate={live ? { rotate: [0, 0, 1080, 1080] } : { rotate: 0 }}
        transition={live ? { duration: d, times: [0, 0.64, 0.84, 1], ease: "linear" } : { duration: 0 }}>
        <line x1={v.mixer.x - 6} y1={v.mixer.y + 12} x2={v.mixer.x + 6} y2={v.mixer.y + 12} stroke="#e2e8f0" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx={v.mixer.x} cy={v.mixer.y + 12} r="2.6" fill="#94a3b8" stroke="#fff" />
      </motion.g>

      {/* Giọt mẫu / hóa chất nhả vào cuvette */}
      {live && <>
        <motion.circle key={`b${cycle}`} cx={B.x} cy={B.y} r="3" fill="#f87171" stroke="#fff" initial={{ opacity: 0 }} {...k("opacity", [0, 0.36, 0.4, 0.5, 1], [0, 0, 1, 0, 0])} />
        <motion.circle key={`d${cycle}`} cx={D.x} cy={D.y} r="3" fill="#60a5fa" stroke="#fff" initial={{ opacity: 0 }} {...k("opacity", [0, 0.58, 0.62, 0.72, 1], [0, 0, 1, 0, 0])} />
      </>}

      {/* Kim hút mẫu: ống mẫu -> hạ/nâng -> sang cuvette -> nhả -> về */}
      <Arm arm={v.sampleArm} tone="#f97316" restAngle={rest.s}
        rot={k("rotate", [0, 0.22, 0.32, 0.42, 0.52, 1], [v.sampleArm.at, v.sampleArm.at, v.sampleArm.to, v.sampleArm.to, v.sampleArm.at, v.sampleArm.at])}
        tip={k("scale", [0, 0.12, 0.2, 0.22, 0.34, 0.38, 0.41, 1], [1, 0.55, 0.55, 1, 0.55, 0.55, 1, 1])} />
      {/* Kim hóa chất: hút ở đĩa lạnh -> nhỏ vào cùng cuvette */}
      <Arm arm={v.reagentArm} tone="#0ea5e9" restAngle={rest.r}
        rot={k("rotate", [0, 0.5, 0.56, 0.64, 0.72, 1], [v.reagentArm.at, v.reagentArm.at, v.reagentArm.to, v.reagentArm.to, v.reagentArm.at, v.reagentArm.at])}
        tip={k("scale", [0, 0.42, 0.48, 0.5, 0.58, 0.62, 0.64, 1], [1, 0.55, 0.55, 1, 1, 0.55, 1, 1])} />
    </svg>
  );
}
