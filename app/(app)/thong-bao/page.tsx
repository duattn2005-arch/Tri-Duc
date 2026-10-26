import { Bell, CheckCheck, ClipboardList, ShieldX } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Empty } from "@/components/ui";
import { getProfile } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { markAllRead, openNotification } from "./actions";

export default async function NotificationsPage() {
  const profile = await getProfile();
  const supabase = await createClient();
  const { data } = await supabase.from("notifications").select("*").eq("user_id", profile.id).order("created_at", { ascending: false }).limit(200);
  const list = data ?? [];
  const unread = list.filter((n) => !n.read_at).length;

  return (
    <>
      <PageHeader
        title="Thông báo"
        subtitle={unread ? `${unread} thông báo chưa đọc` : "Đã đọc hết"}
        actions={unread > 0 && (
          <form action={markAllRead}><button className="btn-outline"><CheckCheck className="w-4 h-4" />Đánh dấu đã đọc hết</button></form>
        )}
      />
      {!list.length ? <Empty>Chưa có thông báo. Bạn sẽ được báo khi được giao phiếu hoặc có lượt quét bị từ chối.</Empty> : (
        <ul className="card divide-y divide-[#f1f5f9] overflow-hidden">
          {list.map((n) => {
            const Icon = n.title.includes("từ chối") ? ShieldX : n.title.includes("phiếu") ? ClipboardList : Bell;
            return (
              <li key={n.id}>
                <form action={openNotification.bind(null, n.id, n.link)}>
                  <button className={`w-full text-left flex gap-3 px-4 py-3.5 hover:bg-[#f8fafc] ${n.read_at ? "" : "bg-[#ddfbff]/40"}`}>
                    <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${Icon === ShieldX ? "bg-rose-50 text-rose-600" : "bg-[#ddfbff] text-[#0e7c86]"}`}><Icon className="w-4.5 h-4.5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${n.read_at ? "font-medium" : "font-bold"}`}>{n.title}</span>
                      {n.body && <span className="block text-sm text-[#505f76]">{n.body}</span>}
                      <span className="block text-xs text-[#94a3b8] mt-0.5">{fmtDateTime(n.created_at)}</span>
                    </span>
                    {!n.read_at && <span className="w-2 h-2 rounded-full bg-rose-600 mt-2 shrink-0" aria-label="Chưa đọc" />}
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
