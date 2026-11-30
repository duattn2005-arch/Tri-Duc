import { KeyRound, LogOut } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ActionForm, Field, Modal } from "@/components/forms";
import { MyRecoveryCode } from "@/components/MyRecoveryCode";
import { AvatarUpload } from "@/components/AvatarUpload";
import { getLevels, getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { roleLabel } from "@/lib/types";
import { changePassword, signOut } from "../dang-nhap/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const uid = (await supabase.auth.getClaims()).data?.claims?.sub ?? "";
  // Gọi song song: hồ sơ, quyền phân hệ, badge menu (thông báo chưa đọc + phiếu đang mở theo quyền xem)
  const [profile, levels, { count }, { count: openTickets }] = await Promise.all([
    getProfile(),
    getLevels(),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", uid).is("read_at", null),
    supabase.from("tickets").select("id", { count: "exact", head: true }).not("status", "in", "(done,cancelled)"),
  ]);

  // Phần tài khoản trong menu avatar (chạy phía server: đổi mật khẩu, đăng xuất)
  const account = (
    <>
      <Modal title="Tài khoản của tôi" triggerClassName="btn-outline w-full" trigger={<><KeyRound className="w-4 h-4" />Ảnh, mật khẩu & mã khôi phục</>}>
        <h3 className="text-sm font-semibold mb-2">Ảnh đại diện</h3>
        <div className="mb-5"><AvatarUpload id={profile.id} name={profile.full_name} path={profile.avatar_path} /></div>
        <h3 className="text-sm font-semibold mb-2">Đổi mật khẩu</h3>
        <ActionForm action={changePassword} submit="Đổi mật khẩu" done="Đã đổi mật khẩu">
          <Field label="Mật khẩu mới (tối thiểu 8 ký tự)"><input name="password" type="password" required minLength={8} autoComplete="new-password" className="input" /></Field>
          <Field label="Nhập lại mật khẩu mới"><input name="password2" type="password" required minLength={8} autoComplete="new-password" className="input" /></Field>
        </ActionForm>
        <MyRecoveryCode />
      </Modal>
      <form action={signOut}>
        <button type="submit" className="btn-outline w-full text-danger hover:text-danger hover:bg-danger-soft hover:border-danger/30">
          <LogOut className="w-4 h-4" />Đăng xuất
        </button>
      </form>
    </>
  );

  return (
    <AppShell user={{ id: profile.id, name: profile.full_name, role: roleLabel[profile.role], rawRole: profile.role, avatar: profile.avatar_path, levels }} account={account} unread={count ?? 0} openTickets={openTickets ?? 0}>
      {children}
    </AppShell>
  );
}
