import Link from "@/components/Link";
import { Download, Eye, Search } from "lucide-react";
import { search as searchFiles, who } from "@/lib/fileStore";
import { PageHeader } from "@/components/PageHeader";
import { getProfile } from "@/lib/auth";
import { modules, resources } from "@/lib/records";
import { createClient } from "@/lib/supabase/server";

const like = (s: string) => `%${s.replace(/[%_,()]/g, " ").trim()}%`;
const tableLabel: Record<string, string> = Object.fromEntries(Object.values(resources).map((r) => [r.table, r.title]));

// Nơi chứa file (thư mục đầu của đường dẫn) → nhãn + link trang
function place(full: string, me: string): { label: string; href?: string } {
  const [bucket, a, b] = full.split("/");
  if (bucket === "ca-nhan") return { label: a === me ? "File của tôi" : "File cá nhân", href: "/file" };
  if (a.startsWith("tai-lieu-")) return { label: `Tài liệu bộ phận › ${modules.find((m) => m.key === a.slice(9))?.label ?? a.slice(9)}`, href: "/tai-lieu" };
  if (a === "sign_requests") return { label: "Trình ký", href: `/trinh-ky/${b}` };
  if (a === "legal_docs") return { label: "Giấy tờ & hạn", href: "/giay-to" };
  return { label: tableLabel[a] ?? a };
}

// Tìm tập trung: tên file trong mọi kho hồ sơ (theo quyền người tìm) + giấy tờ + hồ sơ trình ký
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const me = await getProfile();
  const term = q.trim();
  const supabase = await createClient();
  const [files, docs, signs] = term.length >= 2 ? await Promise.all([
    who().then((w) => (w ? searchFiles(w, term) : [])),
    supabase.from("legal_doc_status").select("id, code, title, doc_no, expiry_date, state").or(`title.ilike.${like(term)},doc_no.ilike.${like(term)},code.ilike.${like(term)}`).limit(50),
    supabase.from("sign_requests").select("id, code, title, status").or(`title.ilike.${like(term)},code.ilike.${like(term)}`).limit(50),
  ]) : [{ data: [] }, { data: [] }, { data: [] }];
  const fileRows = (Array.isArray(files) ? files : []) as { path: string; size: number; at: string }[];
  const docRows = (docs.data ?? []) as { id: string; code: string; title: string; doc_no: string | null; expiry_date: string | null }[];
  const signRows = (signs.data ?? []) as { id: string; code: string; title: string; status: string }[];
  const none = term.length >= 2 && !fileRows.length && !docRows.length && !signRows.length;

  return (
    <>
      <PageHeader title="Tìm hồ sơ" subtitle="Tìm file trong mọi kho hồ sơ (tài liệu bộ phận, hồ sơ đính kèm, file của tôi), giấy tờ và hồ sơ trình ký" />
      <form className="flex gap-2 max-w-2xl mb-4">
        <input name="q" defaultValue={q} autoFocus className="input flex-1" placeholder="Gõ tên file, số hợp đồng, tên khách, số máy… (ít nhất 2 ký tự)" />
        <button className="btn-primary"><Search className="w-4 h-4" />Tìm</button>
      </form>
      {none && <p className="card p-6 text-sm text-muted">Không tìm thấy hồ sơ nào khớp “{term}”.</p>}
      {(docRows.length > 0 || signRows.length > 0) && (
        <section className="card p-4 mb-4">
          <h2 className="font-semibold mb-2">Giấy tờ & trình ký</h2>
          <ul className="divide-y divide-line text-sm">
            {docRows.map((d) => <li key={d.id} className="py-2"><Link className="text-primary hover:underline" href={`/giay-to?q=${encodeURIComponent(d.code)}`}>{d.code} · {d.title}</Link>{d.doc_no && <span className="text-muted"> · số {d.doc_no}</span>}{d.expiry_date && <span className="text-muted"> · hạn {d.expiry_date.split("-").reverse().join("/")}</span>}</li>)}
            {signRows.map((s) => <li key={s.id} className="py-2"><Link className="text-primary hover:underline" href={`/trinh-ky/${s.id}`}>{s.code} · {s.title}</Link><span className="text-muted"> · trình ký</span></li>)}
          </ul>
        </section>
      )}
      {fileRows.length > 0 && (
        <section className="card p-4">
          <h2 className="font-semibold mb-2">File ({fileRows.length}{fileRows.length >= 200 ? "+" : ""})</h2>
          <ul className="divide-y divide-line text-sm">
            {fileRows.map((f) => {
              const p = place(f.path, me.id);
              return (
                <li key={f.path} className="flex items-center gap-2 py-2">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium break-all">{f.path.split("/").pop()}</div>
                    <div className="text-xs text-muted">{p.href ? <Link href={p.href} className="hover:underline">{p.label}</Link> : p.label} · {Math.max(1, Math.round(f.size / 1024))} KB · {new Date(f.at).toLocaleDateString("vi-VN")}</div>
                  </div>
                  <a className="btn-outline px-2" title="Mở" href={`/api/files?p=${encodeURIComponent(f.path)}`} target="_blank" rel="noopener"><Eye className="w-4 h-4" /></a>
                  <a className="btn-outline px-2" title="Tải về" href={`/api/files?p=${encodeURIComponent(f.path)}&dl=1`}><Download className="w-4 h-4" /></a>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
