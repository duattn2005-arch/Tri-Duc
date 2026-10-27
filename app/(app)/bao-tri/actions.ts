"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { must, run, str } from "@/lib/action";

const refresh = () => { revalidatePath("/bao-tri"); revalidatePath("/phieu"); revalidatePath("/lich"); revalidatePath("/"); };

function planFields(fd: FormData) {
  const title = str(fd, "title");
  const customer_id = str(fd, "customer_id");
  const next_due = str(fd, "next_due");
  const interval_months = Number(fd.get("interval_months"));
  const lead_days = Number(fd.get("lead_days") ?? 7);
  if (!title) throw new Error("Nhập tên kế hoạch");
  if (!customer_id) throw new Error("Chọn bệnh viện");
  if (!next_due || !/^\d{4}-\d{2}-\d{2}$/.test(next_due)) throw new Error("Chọn ngày bảo trì tới");
  if (!Number.isInteger(interval_months) || interval_months < 1 || interval_months > 60) throw new Error("Chu kỳ từ 1 đến 60 tháng");
  if (!Number.isInteger(lead_days) || lead_days < 0 || lead_days > 60) throw new Error("Số ngày tạo phiếu trước từ 0 đến 60");
  return { title, customer_id, device_id: str(fd, "device_id"), technician_id: str(fd, "technician_id"), next_due, interval_months, lead_days, note: str(fd, "note") };
}

export async function savePlan(id: string | null, fd: FormData) {
  return run(async () => {
    await requireRole("admin", "manager");
    const f = planFields(fd);
    const supabase = await createClient();
    // Thiết bị phải thuộc đúng bệnh viện đã chọn
    if (f.device_id) {
      const d = must(await supabase.from("devices").select("customer_id").eq("id", f.device_id).maybeSingle());
      if (!d || d.customer_id !== f.customer_id) throw new Error("Thiết bị không thuộc bệnh viện đã chọn");
    }
    if (id) must(await supabase.from("maintenance_plans").update({ ...f, active: fd.get("active") === "on" }).eq("id", id));
    else must(await supabase.from("maintenance_plans").insert(f));
    // Kế hoạch đã tới hạn thì tạo phiếu ngay
    must(await supabase.rpc("generate_maintenance_tickets"));
    refresh();
  });
}

export async function setPlanActive(id: string, active: boolean) {
  return run(async () => {
    await requireRole("admin", "manager");
    const supabase = await createClient();
    must(await supabase.from("maintenance_plans").update({ active }).eq("id", id));
    if (active) must(await supabase.rpc("generate_maintenance_tickets"));
    refresh();
  });
}

export async function deletePlan(id: string) {
  return run(async () => {
    await requireRole("admin", "manager");
    const supabase = await createClient();
    must(await supabase.from("maintenance_plans").delete().eq("id", id));
    refresh();
  });
}
