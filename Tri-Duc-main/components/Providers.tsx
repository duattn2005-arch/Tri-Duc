"use client";

import { MotionConfig } from "motion/react";

// reducedMotion="user": tự tắt chuyển động khi máy bật "Giảm chuyển động"
export function Providers({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 420, damping: 34 }}>{children}</MotionConfig>;
}
