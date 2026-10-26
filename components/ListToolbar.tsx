"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { Sheet } from "./Sheet";

// Ô tìm: tìm ngay khi gõ (trễ 300ms), cập nhật ?q= trên địa chỉ trang
export function SearchInput({ placeholder = "Tìm kiếm...", name = "q" }: { placeholder?: string; name?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [value, setValue] = useState(params.get(name) ?? "");
  const [pending, start] = useTransition();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => {
      const next = new URLSearchParams(params.toString());
      if (value.trim()) next.set(name, value.trim()); else next.delete(name);
      start(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className="relative flex-1 min-w-0">
      {pending ? <Loader2 className="w-4.5 h-4.5 absolute left-3 top-1/2 -translate-y-1/2 text-primary animate-spin" />
        : <Search className="w-4.5 h-4.5 absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />}
      <input type="search" value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} className="input pl-10 pr-9" aria-label={placeholder} enterKeyHint="search" />
      {value && (
        <button type="button" onClick={() => setValue("")} className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-subtle hover:bg-soft" aria-label="Xóa tìm kiếm">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

// Nút lọc: mở bảng trượt chứa các ô lọc (children là các <select name=...>), áp dụng vào địa chỉ trang
export function FilterSheet({ active = 0, children }: { active?: number; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);

  const apply = (form: HTMLFormElement | null) => {
    const next = new URLSearchParams(params.toString());
    if (form) for (const el of Array.from(form.elements) as HTMLInputElement[]) {
      if (!el.name) continue;
      if (el.value) next.set(el.name, el.value); else next.delete(el.name);
    }
    router.push(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
    setOpen(false);
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`btn-outline relative shrink-0 px-3 ${active ? "border-primary text-primary" : ""}`} aria-label="Bộ lọc">
        <SlidersHorizontal className="w-4.5 h-4.5" /><span className="hidden sm:inline">Lọc</span>
        {active > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-primary text-white text-[11px] font-bold flex items-center justify-center">{active}</span>}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Bộ lọc">
        <form
          className="space-y-3"
          onSubmit={(e) => { e.preventDefault(); apply(e.currentTarget); }}
        >
          {children}
          <div className="grid grid-cols-2 gap-2 pt-2">
            <button type="button" className="btn-outline" onClick={(e) => {
              const form = e.currentTarget.form!;
              for (const el of Array.from(form.elements) as HTMLInputElement[]) if (el.name) el.value = "";
              apply(form);
            }}>Xóa lọc</button>
            <button className="btn-primary">Áp dụng</button>
          </div>
        </form>
      </Sheet>
    </>
  );
}

// Thanh công cụ danh sách: ô tìm + nút lọc
export function ListToolbar({ search, filters, active }: { search?: string; filters?: React.ReactNode; active?: number }) {
  return (
    <div className="flex gap-2 mb-3">
      {search ? <SearchInput placeholder={search} /> : <div className="flex-1" />}
      {filters && <FilterSheet active={active}>{filters}</FilterSheet>}
    </div>
  );
}
