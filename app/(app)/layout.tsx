import { KeyRound, LogOut } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ActionForm, Field, Modal } from "@/components/forms";
import { MyRecoveryCode } from "@/components/MyRecoveryCode";
import { AvatarUpload } from "@/components/AvatarUpload";
import { getLevels, getProfile } from "@/lib/auth";
import { loadDebt } from "@/lib/debt";
import { dayKey } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { roleLabel } from "@/lib/types";
import { changePassword, signOut } from "../dang-nhap/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  const supabase = await createClient();
  const levels = await getLevels();
  // Badge menu: thông báo chưa đọc + phiếu đang mở (theo quyền xem)
  // Topbar: tổng phải thu + số khách còn nợ (chỉ người xem được Công nợ; lỗi thì ẩn ô, không chặn trang)
  const [{ count }, { count: openTickets }, debt] = await Promise.all([
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", profile.id).is("read_at", null),
    supabase.from("tickets").select("id", { count: "exact", head: true }).not("status", "in", "(done,cancelled)"),
    (levels.cong_no ?? 0) >= 1 ? loadDebt("2000-01-01", dayKey(new Date())).catch(() => null) : null,
  ]);
  const owing = debt?.filter((r) => r.closing > 0);
  const stats = owing ? { receivable: owing.reduce((a, r) => a + r.closing, 0), debtors: owing.length } : null;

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
    <AppShell user={{ id: profile.id, name: profile.full_name, role: roleLabel[profile.role], rawRole: profile.role, avatar: profile.avatar_path, levels }} account={account} unread={count ?? 0} openTickets={openTickets ?? 0} stats={stats}>
      {children}
    </AppShell>
  );
}
