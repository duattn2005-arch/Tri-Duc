import { Field } from "@/components/forms";
import { toLocalInput } from "@/lib/format";
import type { Options } from "@/lib/options";
import { priorityLabel, type Ticket } from "@/lib/types";

export function TicketFields({ o, t }: { o: Options; t?: Ticket }) {
  return (
    <>
      <Field label="Tiêu đề *"><input name="title" required defaultValue={t?.title} className="input" placeholder="VD: Máy thở báo lỗi cảm biến" /></Field>
      <Field label="Mô tả lỗi"><textarea name="description" rows={3} defaultValue={t?.description ?? ""} className="input" placeholder="VD: Máy báo lỗi khi khởi động, màn hình nhấp nháy" /></Field>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Khách hàng">
          <select name="customer_id" defaultValue={t?.customer_id ?? ""} className="input">
            <option value="">— Chọn khách hàng —</option>
            {o.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Thiết bị">
          <select name="device_id" defaultValue={t?.device_id ?? ""} className="input">
            <option value="">— Chọn thiết bị —</option>
            {o.devices.map((d) => <option key={d.id} value={d.id}>{d.code} · {d.name}</option>)}
          </select>
        </Field>
        <Field label="Kỹ thuật viên">
          <select name="technician_id" defaultValue={t?.technician_id ?? ""} className="input">
            <option value="">— Chưa phân công —</option>
            {o.technicians.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </select>
        </Field>
        <Field label="Mức ưu tiên">
          <select name="priority" defaultValue={t?.priority ?? "normal"} className="input">
            {Object.entries(priorityLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Bắt đầu (lịch hẹn)"><input type="datetime-local" name="scheduled_start" defaultValue={toLocalInput(t?.scheduled_start)} className="input" /></Field>
        <Field label="Hẹn hoàn thành"><input type="datetime-local" name="scheduled_end" defaultValue={toLocalInput(t?.scheduled_end)} className="input" /></Field>
      </div>
    </>
  );
}
