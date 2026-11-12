"use client";

import { useState } from "react";
import { DatabaseBackup, Loader2 } from "lucide-react";
import { toast } from "@/components/Toaster";
import { createClient } from "@/lib/supabase/client";

const tables = [
  "profiles", "customers", "devices", "tickets", "ticket_parts", "maintenance_plans", "scan_permissions", "scan_logs",
  "product_services", "sales_opportunities", "sales_activities", "sales_visits", "quotations", "quotation_items",
  "suppliers", "warehouses", "stock_docs", "stock_doc_items",
  "invoices", "cash_vouchers", "payment_requests", "bank_lines", "loans", "purchase_orders", "import_plans", "new_products",
  "carriers", "shipments", "tech_requests", "sales_plans", "sales_projects", "user_perms",
];

// Đọc từng bảng theo quyền admin (RLS), 1000 dòng/lượt, gộp vào 1 file JSON
export function BackupButton() {
  const [busy, setBusy] = useState("");
  return (
    <button type="button" className="btn-primary" disabled={!!busy} onClick={async () => {
      const supabase = createClient();
      const out: Record<string, unknown[]> = {};
      try {
        for (const t of tables) {
          setBusy(t);
          const rows: unknown[] = [];
          for (let from = 0; ; from += 1000) {
            const { data, error } = await supabase.from(t).select("*").range(from, from + 999);
            if (error) { if (from === 0) break; throw error; }
            rows.push(...(data ?? []));
            if (!data || data.length < 1000) break;
          }
          out[t] = rows;
        }
        const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), tables: out }, null, 1)], { type: "application/json" });
        const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `tri-duc-sao-luu-${new Date().toISOString().slice(0, 10)}.json` });
        a.click();
        URL.revokeObjectURL(a.href);
        toast("Đã tải file sao lưu");
      } catch {
        toast("Sao lưu bị lỗi giữa chừng, thử lại sau", true);
      } finally {
        setBusy("");
      }
    }}>
      {busy ? <><Loader2 className="w-4 h-4 animate-spin" />Đang đọc {busy}…</> : <><DatabaseBackup className="w-4 h-4" />Sao lưu (JSON)</>}
    </button>
  );
}
