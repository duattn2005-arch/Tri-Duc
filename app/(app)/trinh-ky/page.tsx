import Link from "@/components/Link";
import { Plus } from "lucide-react";
import { ActionForm, Modal } from "@/components/forms";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, Pill } from "@/components/ui";
import { getProfile } from "@/lib/auth";
import { fmtVND } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { createSign } from "./actions";
import { signKinds, signStatus, type SignRow } from "./shared";

const TABS = [["cho-toi", "Chờ tôi ký"], ["toi-trinh", "Tôi trình"], ["tat-ca", "Tất cả"]] as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ xem?: string; tao?: string }> }) {
  const { xem = "cho-toi", tao } = await searchParams;
  const me = await getProfile();
  const supabase = await createClient();
  const [{ data }, { data: people }] = await Promise.all([
    supabase.from("sign_requests").select("*").order("created_at", { ascending: false }).limit(500),
    supabase.from("profiles").select("id, full_name, role").eq("active", true).order("full_name"),
  ]);
  const all = (data ?? []) as SignRow[];
  const name = new Map((people ?? []).map((p) => [p.id as string, p.full_name as string]));
  const waitingMe = (r: SignRow) => r.status === "pending" && r.approvers[r.step - 1] === me.id;
  const rows = all.filter((r) => (xem === "cho-toi" ? waitingMe(r) : xem === "toi-trinh" ? r.created_by === me.id : true));
  const count = { "cho-toi": all.filter(waitingMe).length, "toi-trinh": all.filter((r) => r.created_by === me.id).length, "tat-ca": all.length };
  const others = (people ?? []).filter((p) => p.id !== me.id);

  return (
    <>
      <PageHeader title="Trình ký" subtitle="Trình hồ sơ qua nhiều cấp duyệt theo thứ tự, có lịch sử và nhắc người đang giữ hồ sơ"
        actions={
          <Modal title="Trình ký hồ sơ mới" triggerClassName="fab" label="Trình ký mới" defaultOpen={tao === "1"} trigger={<><Plus className="w-6 h-6 lg:w-4 lg:h-4" /><span className="hidden lg:inline">Trình ký mới</span></>}>
            <ActionForm action={createSign} submit="Trình ký">
              <label className="block"><span className="label">Tiêu đề *</span><input name="title" required className="input" placeholder="VD: Hợp đồng mua máy BS-240 – BV Đa khoa tỉnh" /></label>
              <label className="block"><span className="label">Loại</span>
                <select name="kind" className="input">{Object.entries(signKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              </label>
              <label className="block"><span className="label">Số tiền (nếu có)</span><input name="amount" inputMode="numeric" className="input" /></label>
              <label className="block"><span className="label">Nội dung trình</span><textarea name="content" rows={3} className="input" /></label>
              {[1, 2, 3, 4, 5].map((i) => (
                <label key={i} className="block"><span className="label">Người duyệt {i}{i === 1 ? " *" : ""}</span>
                  <select name={`ap${i}`} required={i === 1} className="input"><option value="">{i === 1 ? "— Chọn —" : "— Không —"}</option>{others.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select>
                </label>
              ))}
              <p className="text-xs text-muted">Sau khi trình, mở hồ sơ để đính kèm file (hợp đồng, báo giá, hóa đơn…).</p>
            </ActionForm>
          </Modal>
        } />
      <div className="flex flex-wrap gap-2 mb-3">
        {TABS.map(([k, l]) => (
          <Link key={k} href={`/trinh-ky?xem=${k}`} className={xem === k ? "btn-primary" : "btn-outline"}>{l} <span className="tabular-nums">({count[k]})</span></Link>
        ))}
      </div>
      <DataTable rows={rows} href={(r) => `/trinh-ky/${r.id}`} empty={xem === "cho-toi" ? "Không có hồ sơ nào chờ bạn ký" : "Chưa có hồ sơ trình ký"}
        columns={[
          { header: "Số", className: "whitespace-nowrap", cell: (r) => <span className="font-semibold">{r.code}</span> },
          { header: "Tiêu đề", className: "min-w-[240px]", cell: (r) => r.title },
          { header: "Loại", cell: (r) => signKinds[r.kind] ?? r.kind },
          { header: "Số tiền", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (r) => (r.amount != null ? fmtVND(r.amount) : "—") },
          { header: "Người trình", cell: (r) => name.get(r.created_by ?? "") ?? "—" },
          { header: "Đang chờ", cell: (r) => (r.status === "pending" ? `${name.get(r.approvers[r.step - 1]) ?? "?"} (bước ${r.step}/${r.approvers.length})` : "—") },
          { header: "Ngày trình", label: true, className: "whitespace-nowrap", cell: (r) => new Date(r.created_at).toLocaleDateString("vi-VN") },
          { header: "Trạng thái", mobile: "badge", cell: (r) => <Pill className={signStatus[r.status]?.tone ?? ""}>{signStatus[r.status]?.label ?? r.status}</Pill> },
        ]} />
    </>
  );
}
