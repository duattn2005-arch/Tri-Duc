import { LogOut } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { roleLabel } from "@/lib/types";
import { signOut } from "../dang-nhap/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", profile.id)
    .is("read_at", null);

  const user = (
    <div className="flex items-center gap-2.5">
      <div className="w-9 h-9 rounded-full bg-[#ddfbff] text-[#00626a] flex items-center justify-center text-sm font-bold shrink-0">
        {profile.full_name.split(" ").pop()?.[0] ?? "?"}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold truncate">{profile.full_name}</p>
        <p className="text-[11px] text-[#64748b]">{roleLabel[profile.role]}</p>
      </div>
      <form action={signOut}>
        <button type="submit" className="p-2 rounded-lg text-[#64748b] hover:bg-[#f1f5f9] hover:text-rose-600" title="Đăng xuất" aria-label="Đăng xuất">
          <LogOut className="w-4 h-4" />
        </button>
      </form>
    </div>
  );

  return <AppShell userSlot={user} unread={count ?? 0}>{children}</AppShell>;
}
