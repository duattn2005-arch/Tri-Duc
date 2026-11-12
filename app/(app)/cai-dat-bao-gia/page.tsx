import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { ActionForm } from "@/components/forms";
import { Card } from "@/components/ui";
import { getProfile } from "@/lib/auth";
import { getQuoteSettings, quoteFields } from "@/lib/quote-settings";
import { LogoInput } from "./LogoInput";
import { saveQuoteSettings } from "./actions";

export default async function QuoteSettingsPage() {
  const profile = await getProfile();
  if (profile.role !== "admin") redirect("/");
  const s = await getQuoteSettings();
  const group = (p: string) => quoteFields.filter((f) => f.key.startsWith(p));
  const field = (f: (typeof quoteFields)[number]) => f.key === "company.logo" ? <LogoInput key={f.key} name={f.key} value={s[f.key]} /> : (
    <label key={f.key} className={`block ${"multiline" in f ? "sm:col-span-2" : ""}`}>
      <span className="label">{f.label}</span>
      {"multiline" in f ? <textarea name={f.key} defaultValue={s[f.key]} rows={f.key === "company.bank" || f.key === "quote.payment_terms" ? 4 : 2} className="input" />
        : <input name={f.key} defaultValue={s[f.key]} className="input" />}
    </label>
  );
  return (
    <>
      <PageHeader title="Cài đặt báo giá" subtitle="Thông tin pháp lý, ngân hàng và điều khoản mặc định in trên báo giá" />
      <ActionForm action={saveQuoteSettings} submit="Lưu cài đặt" done="Đã lưu cài đặt báo giá" className="space-y-4">
        <Card title="Thông tin công ty"><div className="grid sm:grid-cols-2 gap-3">{group("company.").map(field)}</div></Card>
        <Card title="Mã và điều khoản mặc định cho báo giá mới"><div className="grid sm:grid-cols-2 gap-3">{group("quote.").map(field)}</div></Card>
      </ActionForm>
    </>
  );
}
