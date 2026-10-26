import { Plus, Search } from "lucide-react";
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

      <form className="card p-3 mb-4 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#94a3b8]" />
          <input name="q" defaultValue={q} placeholder="Tìm theo mã phiếu, tiêu đề..." className="input pl-9" />
        </div>
        <select name="trang_thai" defaultValue={trang_thai ?? ""} className="input sm:w-44">
          <option value="">Tất cả trạng thái</option>
          {Object.entries(statusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {staff && (
          <select name="ktv" defaultValue={ktv ?? ""} className="input sm:w-44">
            <option value="">Tất cả KTV</option>
            {o.technicians.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </select>
        )}
        <button className="btn-outline">Lọc</button>
      </form>

      <DataTable
        rows={tickets}
        href={(t) => `/phieu/${t.id}`}
        empty="Không có phiếu nào"
        columns={[
          { header: "Phiếu", cell: (t) => (<div><span className="font-mono text-xs text-[#0e7c86]">{t.code}</span><p className="font-semibold">{t.title}</p></div>) },
          { header: "Thiết bị / Khách", cell: (t) => (<div className="text-sm">{t.devices?.name ?? "—"}<p className="text-xs text-[#64748b]">{t.customers?.name}</p></div>) },
          { header: "KTV", cell: (t) => t.technician?.full_name ?? <span className="text-[#94a3b8]">Chưa phân công</span> },
          { header: "Ưu tiên", cell: (t) => <PriorityBadge p={t.priority} /> },
          { header: "Trạng thái", cell: (t) => <StatusBadge s={t.status} /> },
          { header: "Lịch hẹn", cell: (t) => <span className="text-xs font-mono">{fmtDateTime(t.scheduled_start)}</span> },
        ]}
      />
    </>
  );
}
