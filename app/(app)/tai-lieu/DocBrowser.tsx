"use client";

import { useState } from "react";
import { FileBrowser } from "@/components/FileBrowser";

type Dept = { key: string; label: string; canWrite: boolean };

// Tài liệu theo bộ phận (bucket ho-so/tai-lieu-<phân hệ>/…): dùng chung trình quản lý file với "File của tôi"
export function DocBrowser({ depts }: { depts: Dept[] }) {
  const [dept, setDept] = useState(depts[0]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {depts.map((d) => (
          <button key={d.key} type="button" onClick={() => setDept(d)} className={d.key === dept.key ? "btn-primary" : "btn-outline"}>{d.label}</button>
        ))}
      </div>
      <FileBrowser key={dept.key} bucket="ho-so" root={`tai-lieu-${dept.key}`} rootLabel={dept.label} canWrite={dept.canWrite} />
    </div>
  );
}
