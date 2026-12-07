import { Bell, BellOff, CheckCheck, ClipboardList, FileText, ShieldX } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { PushToggle } from "@/components/PushToggle";
import { Empty } from "@/components/ui";
import { getProfile } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { markAllRead, openNotification } from "./actions";

export default async function NotificationsPage() {
  const profile = await getProfile();
  const supabase = await createClient();
  const { data } = await supabase.from("notifications").select("*").eq("user_id", profile.id).order("created_at", { ascending: false }).limit(200);
  // Ẩn thông báo "Lượt quét bị từ chối" vì GPS/bán kính cũ (đã gỡ 18/11/2026)
  const list = (data ?? []).filter((n) => !(n.title === "Lượt quét bị từ chối" && /GPS|vị trí khách hàng|bán kính/i.test(n.body ?? "")));
  const unread = list.filter((n) => !n.read_at).length;

  return (
    <>
      <PageHeader
        title="Thông báo"
        subtitle={unread ? `${unread} thông báo chưa đọc` : list.length ? "Bạn đã đọc hết thông báo" : undefined}
        actions={<>
          <PushToggle />
          {unread > 0 && <form action={markAllRead}><button className="btn-outline"><CheckCheck className="w-4 h-4" />Đánh dấu đã đọc hết</button></form>}
        </>}
      />
      {!list.length ? <Empty icon={BellOff}>Chưa có thông báo. Bạn sẽ được báo khi có việc mới cần xử lý (giao phiếu, báo giá chờ duyệt, lượt quét bị từ chối…).</Empty> : (
        <ul className="card divide-y divide-line overflow-hidden">
          {list.map((n) => {
            const Icon = n.title.startsWith("Báo giá") ? FileText : n.title.includes("từ chối") ? ShieldX : n.title.includes("phiếu") ? ClipboardList : Bell;
            return (
              <li key={n.id}>
                <form action={openNotification.bind(null, n.id, n.link)}>
                  <button className={`w-full text-left flex gap-3 px-4 py-3.5 hover:bg-soft ${n.read_at ? "" : "bg-primary-soft/40"}`}>
                    <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${Icon === ShieldX ? "bg-danger-soft text-danger" : "bg-primary-soft text-primary"}`}><Icon className="w-4.5 h-4.5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[15px] lg:text-sm break-words ${n.read_at ? "font-medium" : "font-bold"}`}>{n.title}</span>
                      {n.body && <span className="block text-[15px] lg:text-sm text-muted break-words whitespace-pre-line">{n.body}</span>}
                      <span className="block text-[13px] text-subtle mt-0.5">{fmtDateTime(n.created_at)}</span>
                    </span>
                    {!n.read_at && <span className="w-2 h-2 rounded-full bg-danger mt-2 shrink-0" aria-label="Chưa đọc" />}
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
