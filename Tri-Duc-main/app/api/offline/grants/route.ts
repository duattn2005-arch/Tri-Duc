import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { GRANT_FIELDS, publicKeyRaw, signGrant } from "@/lib/offline/scan-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (me?.role !== "technician") return NextResponse.json({ grants: [], pub: publicKeyRaw() });
  const { data } = await supabase.from("scan_permissions").select(GRANT_FIELDS)
    .eq("technician_id", user.id).gt("valid_to", new Date().toISOString());
  const grants = (data ?? []).map((g) => ({ ...g, sig: signGrant(g) }));
  return NextResponse.json({ grants, pub: publicKeyRaw() });
}
