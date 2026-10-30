import { notFound, redirect } from "next/navigation";
import { canSell, getProfile, isSalesLead } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { VisitInput, VisitNeedInput } from "./actions";

export type VisitCustomer = {
  id: string;
  code: string;
  name: string;
  address: string | null;
  contact_name: string | null;
  phone: string | null;
};

export type VisitDevice = {
  id: string;
  code: string;
  name: string;
  customer_id: string | null;
  model: string | null;
};

export type VisitProduct = {
  id: string;
  code: string;
  name: string;
  kind: string;
  price: number;
};

export type VisitOpportunity = {
  id: string;
  name: string;
  customer_id: string;
};

export type VisitNeedRow = VisitNeedInput & {
  id: string;
  device?: { name: string; model: string | null } | null;
  product?: { name: string; code: string } | null;
};

export type VisitDetail = {
  id: string;
  code: string;
  customer_id: string;
  opportunity_id: string | null;
  visited_at: string;
  checkin_lat: number | null;
  checkin_lng: number | null;
  checkin_accuracy: number | null;
  department: string | null;
  met_name: string | null;
  met_title: string | null;
  met_phone: string | null;
  purpose: string;
  summary: string;
  equipment_notes: string | null;
  competitor: string | null;
  budget: number | null;
  decision_time: string | null;
  potential: "thap" | "trung_binh" | "cao";
  next_step: string | null;
  next_date: string | null;
  status: "nhap" | "hoan_tat";
  created_by: string;
  created_at: string;
  customers?: { name: string; code: string; address: string | null } | null;
  creator?: { full_name: string } | null;
  needs: VisitNeedRow[];
};

export async function loadVisitForm(id: string | null, presetCustomer?: string, presetOpp?: string) {
  const profile = await getProfile();
  if (!canSell(profile.role)) redirect("/");
  const lead = isSalesLead(profile.role);
  const supabase = await createClient();

  const [{ data: cust }, { data: dev }, { data: prods }, { data: opps }, v] = await Promise.all([
    supabase.from("customers").select("id, code, name, address, contact_name, phone").order("name").limit(2000),
    supabase.from("devices").select("id, code, name, customer_id, model").order("name").limit(5000),
    supabase.from("product_services").select("id, code, name, kind, price").eq("active", true).order("kind").order("name").limit(2000),
    supabase.from("sales_opportunities").select("id, name, customer_id").order("updated_at", { ascending: false }).limit(500),
    id ? supabase.from("sales_visits").select("*, needs:sales_visit_needs(*)").eq("id", id).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  let visit: VisitDetail | null = null;
  if (id) {
    if (!v.data) notFound();
    const row = v.data as unknown as VisitDetail;
    if (row.status === "hoan_tat" && !lead) {
      redirect(`/di-vien/${id}`);
    }
    visit = row;
  }

  const preCust = cust?.find((c) => c.id === presetCustomer);
  const defaults: VisitInput = {
    customer_id: preCust?.id ?? visit?.customer_id ?? "",
    opportunity_id: presetOpp ?? visit?.opportunity_id ?? "",
    visited_at: visit?.visited_at ? new Date(visit.visited_at).toISOString().slice(0, 16) : new Date().toISOString().slice(0, 16),
    checkin_lat: visit?.checkin_lat ?? null,
    checkin_lng: visit?.checkin_lng ?? null,
    checkin_accuracy: visit?.checkin_accuracy ?? null,
    department: visit?.department ?? "",
    met_name: visit?.met_name ?? preCust?.contact_name ?? "",
    met_title: visit?.met_title ?? "",
    met_phone: visit?.met_phone ?? preCust?.phone ?? "",
    purpose: visit?.purpose ?? "cham_soc",
    summary: visit?.summary ?? "",
    equipment_notes: visit?.equipment_notes ?? "",
    competitor: visit?.competitor ?? "",
    budget: visit?.budget ?? null,
    decision_time: visit?.decision_time ?? "",
    potential: visit?.potential ?? "trung_binh",
    next_step: visit?.next_step ?? "",
    next_date: visit?.next_date ?? "",
    status: visit?.status ?? "nhap",
  };

  const initialNeeds: VisitNeedInput[] = visit?.needs?.map((n) => ({
    id: n.id,
    kind: n.kind,
    device_id: n.device_id,
    product_service_id: n.product_service_id,
    description: n.description ?? "",
    quantity: Number(n.quantity) || 1,
    priority: n.priority ?? "trung_binh",
    converted_opportunity_id: n.converted_opportunity_id,
    converted_ticket_id: n.converted_ticket_id,
  })) ?? [];

  return {
    id,
    visit,
    defaults,
    initialNeeds,
    customers: (cust ?? []) as VisitCustomer[],
    devices: (dev ?? []) as VisitDevice[],
    products: (prods ?? []) as VisitProduct[],
    opportunities: (opps ?? []) as VisitOpportunity[],
    lead,
    author: profile.full_name,
  };
}
