"use client";

import { useEffect } from "react";
import { startAutoSync } from "@/lib/offline/queue";

// Bật đồng bộ nền: đẩy hàng đợi, tải dữ liệu theo quyền + quyền quét đã ký
export function OfflineBoot() {
  useEffect(() => startAutoSync(), []);
  return null;
}
