"use client";

import NextLink from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";

// Máy chủ chỉ 1 luồng: Link mặc định tải trước MỌI link đang hiện (menu ~55 mục + link từng dòng bảng) → dồn hàng chục request, trang chậm.
// Chỉ tải trước khi rê chuột / chạm vào link.
export default function Link({ prefetch, onMouseEnter, onTouchStart, ...props }: ComponentProps<typeof NextLink>) {
  const router = useRouter();
  const warm = () => { if (prefetch !== false && typeof props.href === "string") router.prefetch(props.href); };
  return (
    <NextLink {...props} prefetch={false}
      onMouseEnter={(e) => { warm(); onMouseEnter?.(e); }}
      onTouchStart={(e) => { warm(); onTouchStart?.(e); }} />
  );
}
