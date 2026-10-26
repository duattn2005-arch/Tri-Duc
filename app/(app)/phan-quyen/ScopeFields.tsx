"use client";

import { useState } from "react";
import { Field } from "@/components/forms";
import type { Options } from "@/lib/options";
import { scopeLabel, type ScanScope } from "@/lib/types";

export function ScopeFields({ o, tickets }: { o: Options; tickets: { id: string; code: string; title: string }[] }) {
  const [scope, setScope] = useState<ScanScope>("device");
  const opts: Record<ScanScope, { id: string; label: string }[]> = {
    device: o.devices.map((d) => ({ id: d.id, label: `${d.code} · ${d.name}` })),
    customer: o.customers.map((c) => ({ id: c.id, label: c.name })),
    ticket: tickets.map((t) => ({ id: t.id, label: `${t.code} · ${t.title}` })),
  };
  return (
    <>
      <Field label="Phạm vi quyền">
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(scopeLabel) as ScanScope[]).map((s) => (
            <label key={s} className={`text-center text-sm py-2 px-1 rounded-lg wrap-break-word border cursor-pointer ${scope === s ? "border-primary bg-primary-soft text-primary-strong font-semibold" : "border-line-strong text-muted"}`}>
              <input type="radio" name="scope" value={s} checked={scope === s} onChange={() => setScope(s)} className="sr-only" />
              {scopeLabel[s]}
            </label>
          ))}
        </div>
      </Field>
      <Field label={`${scopeLabel[scope]} *`}>
        <select key={scope} name={`${scope}_id`} required className="input">
          <option value="">— Chọn —</option>
          {opts[scope].map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
        {!opts[scope].length && <p className="text-[13px] text-muted mt-1">Chưa có {scope === "ticket" ? "phiếu đang mở" : scopeLabel[scope].toLowerCase()} nào để chọn.</p>}
      </Field>
    </>
  );
}
