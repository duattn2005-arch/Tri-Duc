import { notFound, redirect } from "next/navigation";
import { canSell, getProfile, isSalesLead } from "@/lib/auth";
import { addDay } from "../_dash/data";
import { dayKey } from "@/lib/format";
import { getQuoteSettings } from "@/lib/quote-settings";
import { createClient } from "@/lib/supabase/server";
import type { QuoteInput, QuoteItemInput } from "./actions";
import type { Cust, Prod } from "./QuoteForm";

const fields = ["customer_id", "opportunity_id", "subject", "contact_name", "address", "phone", "email", "device_id", "issue_date", "valid_until", "price_terms", "delivery_terms", "delivery_place", "warranty_terms", "payment_terms", "validity_terms", "note"] as const;

// Dữ liệu cho form tạo/sửa báo giá; id = null là tạo mới (điền sẵn điều khoản mặc định từ Cài đặt báo giá)
export async function loadQuoteForm(id: string | null, presetCustomer?: string, presetOpp?: string) {
  const profile = await getProfile();
  if (!canSell(profile.role)) redirect("/");
  const supabase = await createClient();
  const [s, { data: c }, { data: dv }, { data: p }, q] = await Promise.all([
    getQuoteSettings(),
    supabase.from("customers").select("id, code, name, address, contact_name, phone, email").order("name").limit(2000),
    supabase.from("devices").select("id, name, code, customer_id").order("name").limit(5000),
    supabase.from("product_services").select("id, code, name, description, unit, price, vat_rate").eq("active", true).order("kind").order("name").limit(2000),
    id ? supabase.from("quotations").select("*, quotation_items(*)").eq("id", id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  let quote: ({ id: string; code: string } & QuoteInput) | null = null;
  let items: QuoteItemInput[] = [];
  if (id) {
    const row = q.data as (Record<string, unknown> & { id: string; code: string; status: string; quotation_items: (QuoteItemInput & { position: number })[] }) | null;
    if (!row) notFound();
    if (!["draft", "rejected"].includes(row.status)) redirect(`/bao-gia/${id}`);
    quote = { id: row.id, code: row.code, ...(Object.fromEntries(fields.map((f) => [f, (row[f] as string | null) ?? ""])) as QuoteInput) };
    items = [...row.quotation_items].sort((a, b) => a.position - b.position).map((it) => ({
      product_service_id: it.product_service_id, code: it.code ?? "", name: it.name, description: it.description ?? "", unit: it.unit,
      quantity: Number(it.quantity), unit_price: Number(it.unit_price), discount_pct: Number(it.discount_pct), vat_rate: it.vat_rate == null ? null : Number(it.vat_rate),
    }));
  }
  const today = dayKey(new Date());
  const cust = (c ?? []) as Cust[];
  const pre = cust.find((x) => x.id === presetCustomer);
  const defaults: QuoteInput = {
    customer_id: pre?.id ?? "", opportunity_id: presetOpp ?? "", subject: "", contact_name: pre?.contact_name ?? "", address: pre?.address ?? "", phone: pre?.phone ?? "", email: pre?.email ?? "",
    device_id: "", issue_date: today, valid_until: addDay(today, Math.max(0, Number(s["quote.validity_days"]) || 0)) ,
    price_terms: s["quote.price_terms"], delivery_terms: s["quote.delivery_terms"], delivery_place: s["quote.delivery_place"], warranty_terms: s["quote.warranty_terms"],
    payment_terms: s["quote.payment_terms"], validity_terms: s["quote.validity_terms"], note: "",
  };
  return {
    quote, items, customers: cust, devices: dv ?? [], products: (p ?? []) as Prod[], defaults,
    bank: s["company.bank"], lead: isSalesLead(profile.role), author: profile.full_name,
  };
}
