import { PageHeader } from "@/components/PageHeader";
import { getLevels } from "@/lib/auth";
import { modules } from "@/lib/records";
import { DocBrowser } from "./DocBrowser";

export default async function Page() {
  const levels = await getLevels();
  const depts = modules.filter((m) => (levels[m.key] ?? 0) >= 1).map((m) => ({ ...m, canWrite: (levels[m.key] ?? 0) >= 2 }));
  return (
    <>
      <PageHeader title="Tài liệu bộ phận" subtitle="Lưu trữ tài liệu theo bộ phận: tạo thư mục, tải file lên, mở/tải về" />
      {depts.length ? <DocBrowser depts={depts} /> : <p className="card p-6 text-sm text-muted">Bạn chưa được cấp quyền xem tài liệu bộ phận nào.</p>}
    </>
  );
}
