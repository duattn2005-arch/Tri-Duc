import { KeyRound, LogOut } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ActionForm, Field, Modal } from "@/components/forms";
import { MyRecoveryCode } from "@/components/MyRecoveryCode";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { roleLabel } from "@/lib/types";
import { changePassword, signOut } from "../dang-nhap/actions";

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
      <Modal title="Mật khẩu & khôi phục" triggerClassName="p-2 rounded-lg text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#0e7c86]" trigger={<KeyRound className="w-4 h-4" aria-label="Đổi mật khẩu" />}>
        <h3 className="text-sm font-semibold mb-2">Đổi mật khẩu</h3>
        <ActionForm action={changePassword} submit="Đổi mật khẩu">
          <Field label="Mật khẩu mới (tối thiểu 8 ký tự)"><input name="password" type="password" required minLength={8} autoComplete="new-password" className="input" /></Field>
          <Field label="Nhập lại mật khẩu mới"><input name="password2" type="password" required minLength={8} autoComplete="new-password" className="input" /></Field>
        </ActionForm>
        <MyRecoveryCode />
      </Modal>
      <form action={signOut}>
        <button type="submit" className="p-2 rounded-lg text-[#64748b] hover:bg-[#f1f5f9] hover:text-rose-600" title="Đăng xuất" aria-label="Đăng xuất">
          <LogOut className="w-4 h-4" />
        </button>
      </form>
    </div>
  );

  return <AppShell userSlot={user} unread={count ?? 0}>{children}</AppShell>;
}
