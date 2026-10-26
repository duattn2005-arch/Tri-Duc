"use client";

import { motion } from "motion/react";

// Danh sách hiện lần lượt từng phần tử (stagger); dùng được trong server component
const container = { hidden: {}, show: { transition: { staggerChildren: 0.045 } } };
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.2, 0.8, 0.2, 1] as const } } };

export function StaggerList({ className, children, as = "ul" }: { className?: string; children: React.ReactNode; as?: "ul" | "div" }) {
  const C = as === "ul" ? motion.ul : motion.div;
  return <C className={className} variants={container} initial="hidden" animate="show">{children}</C>;
}

export function StaggerItem({ className, children, as = "li" }: { className?: string; children: React.ReactNode; as?: "li" | "div" }) {
  const C = as === "li" ? motion.li : motion.div;
  return <C className={className} variants={item}>{children}</C>;
}

// Phần tử bấm được: thu nhỏ khi nhấn
export function Pressable({ className, children }: { className?: string; children: React.ReactNode }) {
  return <motion.div className={className} whileTap={{ scale: 0.97 }}>{children}</motion.div>;
}
