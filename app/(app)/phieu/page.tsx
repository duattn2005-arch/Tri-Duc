import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { FilterPanel } from "@/components/FilterPanel";
import { PageHeader } from "@/components/PageHeader";
import { ActionForm, Modal } from "@/components/forms";
import { DataTable, PriorityBadge, StatusBadge } from "@/components/ui";
import { getProfile, isStaff } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { getOptions } from "@/lib/options";
import { createClient } from "@/lib/supabase/server";
import { statusLabel, ticketSelect, type Ticket } from "@/lib/types";
import { createTicket } from "./actions";
import { TicketFields } from "./TicketFields";

export default async function TicketsPage({ searchParams }: { searchParams: Promise<{ q?: string; trang_thai?: string; ktv?: string }> }) {
  const { q, trang_thai, ktv } = await searchParams;
  const profile = await getProfile();
  const staff = isStaff(profile.role);
  const supabase = await createClient();

  let query = supabase.from("tickets").select(ticketSelect).order("created_at", { ascending: false }).limit(300);
  const term = q?.replace(/[,()%*]/g, " ").trim();
  if (term) query = query.or(`code.ilike.%${term}%,title.ilike.%${term}%`);
  if (trang_thai && trang_thai in statusLabel) query = query.eq("status", trang_thai);
  if (staff && ktv) query = query.eq("technician_id", ktv);
  const [{ data }, o] = await Promise.all([query, getOptions()]);
  const tickets = (data ?? []) as Ticket[];

  return (
    <>
      <PageHeader
        title="Phiếu sửa chữa"
        subtitle={staff ? "Tạo, phân công và theo dõi phiếu" : "Các phiếu được giao cho bạn"}
        actions={staff && (
          <Modal title="Tạo phiếu sửa chữa" trigger={<><Plus className="w-4 h-4" />Tạo phiếu</>}>
            <ActionForm action={createTicket} submit="Tạo phiếu"><TicketFields o={o} /></ActionForm>
          </Modal>
        )}
      />

      {/* Lọc nhanh theo trạng thái: thanh nhãn cuộn ngang, giữ nguyên các bộ lọc khác */}
      <nav className="flex gap-1.5 overflow-x-auto pb-1 mb-3 -mx-4 px-4 sm:mx-0 sm:px-0" aria-label="Lọc theo trạng thái">
        {[["", "Tất cả"], ...Object.entries(statusLabel).filter(([k]) => k !== "cancelled")].map(([k, v]) => {
          const qs = new URLSearchParams({ ...(q && { q }), ...(ktv && { ktv }), ...(k && { trang_thai: k }) });
          const on = (trang_thai ?? "") === k;
          return (
            <Link key={k} href={`/phieu${qs.size ? `?${qs}` : ""}`} className={`shrink-0 px-3 py-1.5 rounded-full text-[13px] border ${on ? "bg-[#0e7c86] border-[#0e7c86] text-white font-semibold" : "bg-white border-[#e2e8f0] text-[#505f76]"}`}>
              {v}
            </Link>
          );
        })}
      </nav>

      <FilterPanel
        active={staff && ktv ? 1 : 0}
        search={
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#94a3b8]" />
            <input name="q" defaultValue={q} placeholder="Mã phiếu, tiêu đề..." className="input pl-9" />
          </div>
        }
      >
        {trang_thai && <input type="hidden" name="trang_thai" value={trang_thai} />}
        {staff && (
          <select name="ktv" defaultValue={ktv ?? ""} className="input" aria-label="Kỹ thuật viên">
            <option value="">Tất cả KTV</option>
            {o.technicians.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </select>
        )}
      </FilterPanel>

      <DataTable
        rows={tickets}
        href={(t) => `/phieu/${t.id}`}
        empty="Không có phiếu nào"
        columns={[
          { header: "Phiếu", cell: (t) => (<div><span className="font-mono text-xs text-[#0e7c86]">{t.code}</span><p className="font-semibold">{t.title}</p></div>) },
          { header: "Trạng thái", mobile: "badge", cell: (t) => <StatusBadge s={t.status} /> },
          { header: "Ưu tiên", mobile: "badge", cell: (t) => <PriorityBadge p={t.priority} /> },
          { header: "Thiết bị", cell: (t) => (<div className="text-sm">{t.devices?.name ?? "—"}<p className="text-xs text-[#64748b]">{t.customers?.name}</p></div>) },
          { header: "KTV", cell: (t) => t.technician?.full_name ?? <span className="text-[#94a3b8]">Chưa phân công</span> },
          { header: "Lịch hẹn", cell: (t) => <span className="text-xs font-mono">{fmtDateTime(t.scheduled_start)}</span> },
        ]}
      />
    </>
  );
}
