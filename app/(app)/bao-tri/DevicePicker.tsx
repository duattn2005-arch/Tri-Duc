"use client";

import { useState } from "react";
import { Building2, Check, Cpu } from "lucide-react";
import { categories, type Category } from "@/lib/catalog";
import { fillTemplate } from "./fillTemplate";

export type PickDevice = { id: string; code: string; name: string; customer_id: string | null; img: string | null; cat: Category | null };

// Chọn bệnh viện rồi chọn máy bằng thẻ có ảnh (thay ô chọn thả xuống). Chọn máy có loại -> điền sẵn mẫu bảo dưỡng nếu form còn trống
export function DevicePicker({ customers, devices, customerId = "", deviceId = "" }: { customers: { id: string; name: string }[]; devices: PickDevice[]; customerId?: string; deviceId?: string }) {
  const [cust, setCust] = useState(customerId);
  const [dev, setDev] = useState(deviceId);
  const list = devices.filter((d) => d.customer_id === cust);

  const card = (selected: boolean) =>
    `relative flex items-center gap-2.5 p-2 rounded-xl border text-left transition ${selected ? "border-primary bg-primary-soft ring-2 ring-primary/30" : "border-line bg-surface hover:border-primary-line"}`;
  const tick = <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center"><Check className="w-3 h-3" /></span>;

  return (
    <div className="sm:col-span-2 space-y-3">
      <label className="block">
        <span className="label">Bệnh viện *</span>
        <select name="customer_id" required value={cust} onChange={(e) => { setCust(e.target.value); setDev(""); }} className="input">
          <option value="">— Chọn bệnh viện —</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <div>
        <span className="label">Máy cần bảo dưỡng</span>
        <input type="hidden" name="device_id" value={dev} />
        {!cust ? <p className="text-[13px] text-muted">Chọn bệnh viện để hiện danh sách máy.</p> : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-72 overflow-y-auto p-0.5">
            <button type="button" onClick={() => setDev("")} className={card(dev === "")} aria-pressed={dev === ""}>
              <span className="w-12 h-12 rounded-lg bg-soft flex items-center justify-center shrink-0 text-primary"><Building2 className="w-6 h-6" /></span>
              <span className="text-[13px] font-medium leading-snug">Toàn bộ máy của viện</span>
              {dev === "" && tick}
            </button>
            {list.map((d) => (
              <button key={d.id} type="button" aria-pressed={dev === d.id} className={card(dev === d.id)}
                onClick={(e) => { setDev(d.id); if (d.cat) fillTemplate(e.currentTarget.form, d.cat, true); }}>
                <span className="w-12 h-12 rounded-lg bg-white border border-line flex items-center justify-center shrink-0 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {d.img ? <img src={d.img} alt="" className="w-full h-full object-contain p-0.5" /> : <Cpu className="w-6 h-6 text-subtle" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium leading-snug">{d.name}</span>
                  <span className="block text-xs text-muted"><span className="font-mono">{d.code}</span>{d.cat && ` · ${categories[d.cat].label}`}</span>
                </span>
                {dev === d.id && tick}
              </button>
            ))}
            {!list.length && <p className="col-span-full text-[13px] text-muted">Viện này chưa có máy nào trong danh sách thiết bị.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
