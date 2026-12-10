import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, CircleDot, Clock, X } from "lucide-react";
import { ActionButton, ActionForm } from "@/components/forms";
import { FileFolder } from "@/components/records/FileFolder";
import { PageHeader } from "@/components/PageHeader";
import { Pill } from "@/components/ui";
import { getProfile } from "@/lib/auth";
import { fmtVND } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { deleteSign, signAction } from "../actions";
import { signKinds, signStatus, type SignRow } from "../shared";

const actLabel: Record<string, string> = { submit: "Trình ký", approve: "Duyệt", reject: "Từ chối", cancel: "Rút hồ sơ", comment: "Ý kiến" };
const dt = (s: string) => new Date(s).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await getProfile();
  const supabase = await createClient();
  const [{ data }, { data: steps }] = await Promise.all([
    supabase.from("sign_requests").select("*").eq("id", id).maybeSingle(),
    supabase.from("sign_steps").select("id, step, actor_id, action, note, created_at").eq("request_id", id).order("id"),
  ]);
  if (!data) notFound();
  const r = data as SignRow;
  const ids = [...new Set([...r.approvers, r.created_by, ...(steps ?? []).map((s) => s.actor_id)].filter(Boolean))] as string[];
  const { data: people } = await supabase.from("profiles").select("id, full_name").in("id", ids);
  const name = new Map((people ?? []).map((p) => [p.id as string, p.full_name as string]));
  const myTurn = r.status === "pending" && r.approvers[r.step - 1] === me.id;
  const mine = r.created_by === me.id;
  const approvedAt = (i: number) => (steps ?? []).find((s) => s.step === i + 1 && s.action === "approve");

  return (
    <>
      <PageHeader title={`${r.code} · ${r.title}`} subtitle={`${signKinds[r.kind] ?? r.kind} · trình bởi ${name.get(r.created_by ?? "") ?? "—"} lúc ${dt(r.created_at)}`}
        actions={<Link href="/trinh-ky" className="btn-outline"><ArrowLeft className="w-4 h-4" />Danh sách</Link>} />
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          <section className="card p-4 space-y-2">
            <div className="flex flex-wrap items-center gap-2"><Pill className={signStatus[r.status]?.tone ?? ""}>{signStatus[r.status]?.label}</Pill>
              {r.amount != null && <span className="text-sm">Số tiền: <b className="tabular-nums">{fmtVND(r.amount)}</b></span>}</div>
            {r.content ? <p className="text-sm whitespace-pre-wrap">{r.content}</p> : <p className="text-sm text-muted">Không có nội dung kèm theo.</p>}
          </section>
          <section className="card p-4 space-y-3">
            <h2 className="font-semibold">File đính kèm</h2>
            <FileFolder folder={`sign_requests/${r.id}`} canWrite={r.status === "pending" && (mine || r.approvers.includes(me.id))} />
          </section>
          {myTurn && (
            <section className="card p-4 grid sm:grid-cols-2 gap-4 border-primary">
              <ActionForm action={signAction.bind(null, r.id, "approve")} submit="Duyệt / Ký" done="Đã duyệt">
                <label className="block"><span className="label">Ý kiến khi duyệt</span><textarea name="note" rows={2} className="input" /></label>
              </ActionForm>
              <ActionForm action={signAction.bind(null, r.id, "reject")} submit="Từ chối" done="Đã từ chối">
                <label className="block"><span className="label">Lý do từ chối</span><textarea name="note" rows={2} className="input" required /></label>
              </ActionForm>
            </section>
          )}
          <section className="card p-4 space-y-3">
            <h2 className="font-semibold">Lịch sử</h2>
            <ul className="space-y-2 text-sm">
              {(steps ?? []).map((s) => (
                <li key={s.id} className="flex gap-2">
                  <span className="text-muted whitespace-nowrap tabular-nums">{dt(s.created_at)}</span>
                  <span><b>{name.get(s.actor_id ?? "") ?? "—"}</b> · {actLabel[s.action] ?? s.action}{s.note ? `: ${s.note}` : ""}</span>
                </li>
              ))}
            </ul>
            <ActionForm action={signAction.bind(null, r.id, "comment")} submit="Gửi ý kiến" done="Đã gửi" resetOnSuccess>
              <label className="block"><span className="label">Thêm ý kiến</span><textarea name="note" rows={2} className="input" required /></label>
            </ActionForm>
          </section>
        </div>
        <aside className="card p-4 h-fit space-y-3">
          <h2 className="font-semibold">Các bước duyệt</h2>
          <ol className="space-y-3">
            {r.approvers.map((a, i) => {
              const done = r.status === "approved" || i + 1 < r.step;
              const cur = r.status === "pending" && i + 1 === r.step;
              const rej = r.status === "rejected" && i + 1 === r.step;
              const s = approvedAt(i);
              return (
                <li key={a + i} className="flex items-start gap-2 text-sm">
                  {done ? <Check className="w-5 h-5 text-emerald-600 shrink-0" /> : rej ? <X className="w-5 h-5 text-danger shrink-0" /> : cur ? <CircleDot className="w-5 h-5 text-amber-500 shrink-0" /> : <Clock className="w-5 h-5 text-muted shrink-0" />}
                  <div>
                    <div className="font-semibold">{i + 1}. {name.get(a) ?? "—"}</div>
                    <div className="text-xs text-muted">{done ? `Đã duyệt${s ? ` ${dt(s.created_at)}` : ""}` : rej ? "Từ chối" : cur ? "Đang chờ ký" : "Chờ tới lượt"}</div>
                  </div>
                </li>
              );
            })}
          </ol>
          {mine && r.status === "pending" && <ActionButton action={signAction.bind(null, r.id, "cancel")} confirm="Rút hồ sơ này? Người duyệt sẽ không ký được nữa." className="btn-outline w-full">Rút hồ sơ</ActionButton>}
          {(mine || me.role === "admin") && r.status !== "approved" && <ActionButton action={deleteSign.bind(null, r.id)} confirm="Xóa hồ sơ trình ký này?" className="btn-outline w-full text-danger">Xóa hồ sơ</ActionButton>}
        </aside>
      </div>
    </>
  );
}
