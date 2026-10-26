"use client";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";

// Bộ lọc GET: máy tính hiện đủ trên một hàng; điện thoại chỉ hiện ô tìm + nút bộ lọc, bấm mới mở các ô lọc
export function FilterPanel({ search, active = 0, children }: { search?: React.ReactNode; active?: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <form className="card p-3 mb-4">
      <div className="flex flex-wrap items-end gap-2">
        {search && <div className="flex-1 min-w-40">{search}</div>}
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label="Bộ lọc"
          className={`md:hidden btn-outline relative px-3 ${active ? "border-[#0e7c86] text-[#0e7c86]" : ""} ${search ? "" : "flex-1"}`}
        >
          <SlidersHorizontal className="w-4 h-4" />{!search && "Bộ lọc"}
          {active > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-[#0e7c86] text-white text-[11px] flex items-center justify-center">{active}</span>}
        </button>
        <div className={`filter-items ${open ? "grid" : "hidden"} basis-full gap-2 md:contents`}>{children}</div>
        <button className="btn-primary px-4">{search ? "Tìm" : "Lọc"}</button>
      </div>
    </form>
  );
}
