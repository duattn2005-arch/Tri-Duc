import { likeTerm } from "@/lib/search";
import Link from "@/components/Link";
import { CalendarClock, Cpu, KanbanSquare, List, Plus, UserRound } from "lucide-react";
import { ListExport } from "@/components/ListExport";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { Modal } from "@/components/forms";
import { DataTable, PriorityBadge, StatusBadge } from "@/components/ui";
import { requireTech, isStaff } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { getOptions } from "@/lib/options";
import { createClient } from "@/lib/supabase/server";
import { priorityLabel, statusLabel, ticketSelect, type Ticket, type TicketStatus } from "@/lib/types";
import { createTicket } from "./actions";
import { Kanban } from "./Kanban";
import { CreateTicketForm } from "./OfflineForms";
import { TicketFields } from "./TicketFields";

type SP = { q?: string; trang_thai?: string; ktv?: string; uu_tien?: string; xem?: string; tao?: string };

const isOpen = (s: TicketStatus) => s !== "done" && s !== "cancelled";

export default async function TicketsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { q, trang_thai, ktv, uu_tien, xem } = sp;
  const profile = await requireTech();
  const staff = isStaff(profile.role);
  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  let query = supabase.from("tickets").select(ticketSelect).order("created_at", { ascending: false }).limit(300);
  const term = q?.replace(/[,()%*]/g, " ").trim();
  const like = term ? likeTerm(term) : "";
  if (term) query = query.or(`code.ilike.%${like}%,title.ilike.%${like}%`);
  if (trang_thai === "mo") query = query.not("status", "in", "(done,cancelled)");
  else if (trang_thai === "qua_han") query = query.not("status", "in", "(done,cancelled)").lt("scheduled_end", nowIso);
  else if (trang_thai && trang_thai in statusLabel) query = query.eq("status", trang_thai);
  if (staff && ktv) query = query.eq("technician_id", ktv);
  if (uu_tien && uu_tien in priorityLabel) query = query.eq("priority", uu_tien);
  // Đếm cho chip trạng thái (theo quyền xem của người dùng)
  const [{ data }, { data: all }, o] = await Promise.all([query, supabase.from("tickets").select("status, scheduled_end"), getOptions()]);
  const tickets = (data ?? []) as Ticket[];
  const header = ["Mã phiếu", "Nội dung", "Trạng thái", "Ưu tiên", "Thiết bị", "Khách hàng", "Kỹ thuật viên", "Lịch hẹn", "Ngày tạo"];
  const table = tickets.map((t) => [t.code, t.title, statusLabel[t.status], priorityLabel[t.priority], t.devices?.name ?? "", t.customers?.name ?? "", t.technician?.full_name ?? "", t.scheduled_start ? fmtDateTime(t.scheduled_start) : "", fmtDateTime(t.created_at)]);
  const counts = (all ?? []) as { status: TicketStatus; scheduled_end: string | null }[];
  const count = (k: string) =>
    k === "" ? counts.length
      : k === "mo" ? counts.filter((t) => isOpen(t.status)).length
        : k === "qua_han" ? counts.filter((t) => isOpen(t.status) && t.scheduled_end && +new Date(t.scheduled_end) < Date.now()).length
          : counts.filter((t) => t.status === k).length;

  // 3 chip hay dùng trên 1 hàng; trạng thái chi tiết chọn trong Bộ lọc (đang chọn thì hiện thêm chip của nó)
  const chips: [string, string][] = [["", "Tất cả"], ["mo", "Đang mở"], ["qua_han", "Quá hạn"]];
  if (trang_thai && trang_thai in statusLabel) chips.push([trang_thai, statusLabel[trang_thai as TicketStatus]]);
  const href = (patch: Partial<SP>) => {
    const next = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/phieu${next.size ? `?${next}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Phiếu sửa chữa"
        actions={
          <>
            <div className="hidden lg:flex p-1 bg-soft rounded-xl" role="tablist" aria-label="Kiểu xem">
              <Link href={href({ xem: "" })} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold ${xem !== "kanban" ? "bg-surface shadow-sm text-primary" : "text-muted"}`}><List className="w-4 h-4" />Danh sách</Link>
              <Link href={href({ xem: "kanban" })} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold ${xem === "kanban" ? "bg-surface shadow-sm text-primary" : "text-muted"}`}><KanbanSquare className="w-4 h-4" />Kanban</Link>
            </div>
            {staff && <ListExport title="Danh sách phiếu sửa chữa" header={header} rows={table} fileName="Danh-sach-phieu-sua-chua" />}
            {staff && (
              <Modal title="Tạo phiếu sửa chữa" defaultOpen={sp.tao === "1"} triggerClassName="fab" label="Tạo phiếu" trigger={<><Plus className="w-6 h-6 lg:w-4 lg:h-4" /><span className="hidden lg:inline">Tạo phiếu</span></>}>
                <CreateTicketForm action={createTicket} submit="Tạo phiếu" done="Đã tạo phiếu"><TicketFields o={o} /></CreateTicketForm>
              </Modal>
            )}
          </>
        }
      />

      {/* Chip trạng thái: có số đếm, chia đều 1 hàng trên điện thoại (không vuốt, không chip lẻ xuống dòng) */}
      <nav className="grid gap-2 mb-3 sm:flex" style={{ gridTemplateColumns: `repeat(${chips.length}, minmax(0, 1fr))` }} aria-label="Lọc theo trạng thái">
        {chips.map(([k, label]) => {
          const on = (trang_thai ?? "") === k;
          const n = count(k);
          const red = k === "qua_han" && n > 0;
          return (
            <Link key={k} href={href({ trang_thai: k })} scroll={false}
              className={`inline-flex items-center justify-center text-center leading-tight gap-1.5 min-h-10 sm:min-h-8 py-1 px-2 sm:px-3 rounded-full text-sm font-medium border transition active:scale-95 ${
                on ? (red ? "bg-danger border-danger text-white" : "bg-primary border-primary text-white") : red ? "bg-surface border-danger/40 text-danger" : "bg-surface border-line text-muted"
              }`}>
              {label}
              <span className={`min-w-5 h-5 px-1.5 rounded-full text-[13px] font-bold flex items-center justify-center ${on ? "bg-white/25" : red ? "bg-danger-soft" : "bg-soft"}`}>{n}</span>
            </Link>
          );
        })}
      </nav>

      <ListToolbar
        search="Tìm mã phiếu, tiêu đề..."
        active={(staff && ktv ? 1 : 0) + (uu_tien ? 1 : 0) + (trang_thai && trang_thai in statusLabel ? 1 : 0)}
        filters={
          <>
            <label className="block"><span className="label">Trạng thái</span>
              <select name="trang_thai" defaultValue={trang_thai ?? ""} className="input">
                <option value="">Tất cả</option>
                <option value="mo">Đang mở</option>
                <option value="qua_han">Quá hạn</option>
                {Object.entries(statusLabel).map(([k, v]) => <option key={k} value={k}>{v} ({count(k)})</option>)}
              </select>
            </label>
            {staff && (
              <label className="block"><span className="label">Kỹ thuật viên</span>
                <select name="ktv" defaultValue={ktv ?? ""} className="input">
                  <option value="">Tất cả kỹ thuật viên</option>
                  {o.technicians.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                </select>
              </label>
            )}
            <label className="block"><span className="label">Mức ưu tiên</span>
              <select name="uu_tien" defaultValue={uu_tien ?? ""} className="input">
                <option value="">Tất cả</option>
                {Object.entries(priorityLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
          </>
        }
      />

      {xem === "kanban" && <div className="hidden lg:block"><Kanban tickets={tickets} canDrag={staff} /></div>}
      <div className={xem === "kanban" ? "lg:hidden" : ""}>
        <DataTable
          rows={tickets}
          href={(t) => `/phieu/${t.id}`}
          empty={q || trang_thai || ktv || uu_tien
            ? "Không có phiếu khớp bộ lọc."
            : staff ? "Chưa có phiếu." : "Chưa có phiếu được giao cho bạn."}
          columns={[
            { header: "Mã", className: "whitespace-nowrap", cell: (t) => <span className="font-mono text-[13px] text-primary">{t.code}</span> },
            { header: "Nội dung", className: "min-w-[200px]", cell: (t) => <span className="font-semibold break-words">{t.title}</span> },
            { header: "Trạng thái", mobile: "badge", cell: (t) => <StatusBadge s={t.status} /> },
            { header: "Ưu tiên", mobile: "badge", cell: (t) => <PriorityBadge p={t.priority} /> },
            { header: "Thiết bị", icon: Cpu, cell: (t) => <span className="break-words">{t.devices?.name ?? "—"}<span className="text-subtle">{t.customers?.name && ` · ${t.customers.name}`}</span></span> },
            { header: "Kỹ thuật viên", icon: UserRound, className: "md:whitespace-nowrap", cell: (t) => t.technician?.full_name ?? <span className="text-subtle">Chưa phân công</span> },
            {
              header: "Lịch hẹn", icon: CalendarClock, cell: (t) => {
                const late = isOpen(t.status) && t.scheduled_end && +new Date(t.scheduled_end) < Date.now();
                return <span className={`font-mono text-[13px] ${late ? "text-danger font-semibold" : ""}`}>{t.scheduled_start ? fmtDateTime(t.scheduled_start) : "Chưa hẹn lịch"}{late && " · Quá hạn"}</span>;
              },
            },
          ]}
        />
      </div>
    </>
  );
}
