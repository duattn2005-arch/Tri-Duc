"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crosshair,
  Loader2,
  MapPin,
  Package,
  Plus,
  Save,
  Send,
  Trash2,
  UserRound,
  Wrench,
} from "lucide-react";
import { toast } from "@/components/Toaster";
import { getPosition } from "@/lib/native/geo";
import {
  saveVisit,
  type VisitInput,
  type VisitNeedInput,
} from "./actions";
import {
  needKindLabel,
  potentialLabel,
  potentialStyle,
  priorityLabel,
  purposeLabel,
} from "./labels";
import type {
  VisitCustomer,
  VisitDevice,
  VisitOpportunity,
  VisitProduct,
} from "./load";

export function VisitForm({
  id,
  defaults,
  initialNeeds,
  customers,
  devices,
  products,
  opportunities,
  lead,
}: {
  id: string | null;
  defaults: VisitInput;
  initialNeeds: VisitNeedInput[];
  customers: VisitCustomer[];
  devices: VisitDevice[];
  products: VisitProduct[];
  opportunities: VisitOpportunity[];
  lead: boolean;
  author: string;
}) {
  const router = useRouter();
  const [data, setData] = useState<VisitInput>(defaults);
  const [needs, setNeeds] = useState<VisitNeedInput[]>(initialNeeds);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [pending, start] = useTransition();

  const currentCust = useMemo(
    () => customers.find((c) => c.id === data.customer_id),
    [customers, data.customer_id]
  );

  const customerDevices = useMemo(
    () => devices.filter((d) => d.customer_id === data.customer_id),
    [devices, data.customer_id]
  );

  const customerOpps = useMemo(
    () => opportunities.filter((o) => o.customer_id === data.customer_id),
    [opportunities, data.customer_id]
  );

  // Chọn khách hàng: tự động điền người liên hệ & số điện thoại nếu chưa có
  const handlePickCustomer = (cid: string) => {
    const c = customers.find((x) => x.id === cid);
    setData((prev) => ({
      ...prev,
      customer_id: cid,
      met_name: prev.met_name || c?.contact_name || "",
      met_phone: prev.met_phone || c?.phone || "",
    }));
  };

  // Nút "Đến viện" lấy GPS
  const handleGetGps = async () => {
    setGpsLoading(true);
    try {
      const pos = await getPosition();
      setData((prev) => ({
        ...prev,
        checkin_lat: pos.lat,
        checkin_lng: pos.lng,
        checkin_accuracy: pos.accuracy,
      }));
      toast("Đã ghi nhận vị trí GPS đến viện");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Không lấy được vị trí GPS", true);
    } finally {
      setGpsLoading(false);
    }
  };

  // Thêm dòng nhu cầu
  const handleAddNeed = () => {
    setNeeds((prev) => [
      ...prev,
      {
        kind: "mua_moi",
        device_id: null,
        product_service_id: null,
        description: "",
        quantity: 1,
        priority: "trung_binh",
      },
    ]);
  };

  const handleUpdateNeed = (idx: number, patch: Partial<VisitNeedInput>) => {
    setNeeds((prev) => prev.map((n, i) => (i === idx ? { ...n, ...patch } : n)));
  };

  const handleRemoveNeed = (idx: number) => {
    setNeeds((prev) => prev.filter((_, i) => i !== idx));
  };

  // Submit form
  const handleSubmit = (finalStatus: "nhap" | "hoan_tat") => {
    if (!data.customer_id) {
      toast("Vui lòng chọn khách hàng / bệnh viện", true);
      return;
    }
    if (!data.summary.trim()) {
      toast("Vui lòng nhập tóm tắt buổi gặp", true);
      return;
    }

    start(async () => {
      const payload: VisitInput = {
        ...data,
        status: finalStatus,
      };
      const res = await saveVisit(id, payload, needs);
      if (res.error) {
        toast(res.error, true);
      } else {
        toast(finalStatus === "hoan_tat" ? "Đã hoàn tất báo cáo đi viện" : "Đã lưu bản nháp");
        router.push(`/di-vien/${res.id}`);
      }
    });
  };

  return (
    <div className="space-y-5 pb-28">
      {/* Bước 1: Khách hàng & Check-in GPS */}
      <section className="card p-4 lg:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-primary-soft text-primary font-bold text-xs flex items-center justify-center">1</span>
            <h2 className="font-bold text-base">Bệnh viện & Tọa độ đến nơi</h2>
          </div>
          <button
            type="button"
            onClick={handleGetGps}
            disabled={gpsLoading}
            className="btn-outline text-primary border-primary/30 hover:bg-primary-soft text-xs py-1.5 px-3 flex items-center gap-1.5"
          >
            {gpsLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Crosshair className="w-3.5 h-3.5" />}
            <span>Đến viện (Ghi GPS)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block">
            <span className="label">Chọn khách hàng / Bệnh viện *</span>
            <select
              value={data.customer_id}
              onChange={(e) => handlePickCustomer(e.target.value)}
              className="input font-medium"
              required
            >
              <option value="">-- Chọn khách hàng --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.code ? `(${c.code})` : ""}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="label">Thời gian gặp mặt</span>
            <input
              type="datetime-local"
              value={data.visited_at || ""}
              onChange={(e) => setData({ ...data, visited_at: e.target.value })}
              className="input"
            />
          </label>
        </div>

        {data.checkin_lat && data.checkin_lng ? (
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
            <MapPin className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>
              Đã check-in tại tọa độ: <b>{data.checkin_lat.toFixed(5)}, {data.checkin_lng.toFixed(5)}</b> (độ chính xác ±{data.checkin_accuracy ?? 0}m)
            </span>
          </div>
        ) : (
          <p className="text-xs text-muted">
            Chưa có tọa độ GPS. Hãy bấm nút <b>“Đến viện (Ghi GPS)”</b> khi bạn vừa tới cơ sở y tế.
          </p>
        )}
      </section>

      {/* Bước 2: Thông tin người gặp */}
      <section className="card p-4 lg:p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-line pb-3">
          <span className="w-7 h-7 rounded-lg bg-primary-soft text-primary font-bold text-xs flex items-center justify-center">2</span>
          <h2 className="font-bold text-base">Thông tin người tiếp đón</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="block">
            <span className="label">Khoa / Phòng</span>
            <input
              type="text"
              placeholder="VD: Khoa Xét nghiệm, CĐHA..."
              value={data.department || ""}
              onChange={(e) => setData({ ...data, department: e.target.value })}
              className="input"
            />
          </label>
          <label className="block">
            <span className="label">Họ tên người gặp</span>
            <input
              type="text"
              placeholder="VD: BS. Nguyễn Văn A"
              value={data.met_name || ""}
              onChange={(e) => setData({ ...data, met_name: e.target.value })}
              className="input"
            />
          </label>
          <label className="block">
            <span className="label">Chức danh / Vị trí</span>
            <input
              type="text"
              placeholder="VD: Trưởng khoa, Bác sĩ phụ trách..."
              value={data.met_title || ""}
              onChange={(e) => setData({ ...data, met_title: e.target.value })}
              className="input"
            />
          </label>
          <label className="block">
            <span className="label">Số điện thoại liên hệ</span>
            <input
              type="tel"
              placeholder="09xx..."
              value={data.met_phone || ""}
              onChange={(e) => setData({ ...data, met_phone: e.target.value })}
              className="input"
            />
          </label>
        </div>
      </section>

      {/* Bước 3: Mục đích & Tóm tắt nội dung */}
      <section className="card p-4 lg:p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-line pb-3">
          <span className="w-7 h-7 rounded-lg bg-primary-soft text-primary font-bold text-xs flex items-center justify-center">3</span>
          <h2 className="font-bold text-base">Nội dung cuộc gặp</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block">
            <span className="label">Mục đích chính</span>
            <select
              value={data.purpose}
              onChange={(e) => setData({ ...data, purpose: e.target.value })}
              className="input"
            >
              {Object.entries(purposeLabel).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="label">Cơ hội kinh doanh liên quan (nếu có)</span>
            <select
              value={data.opportunity_id || ""}
              onChange={(e) => setData({ ...data, opportunity_id: e.target.value })}
              className="input"
            >
              <option value="">-- Không gắn cơ hội nào --</option>
              {customerOpps.map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="label">Tóm tắt nội dung trao đổi *</span>
          <textarea
            rows={3}
            placeholder="Nội dung đã trao đổi, phản hồi của bác sĩ/khách hàng..."
            value={data.summary}
            onChange={(e) => setData({ ...data, summary: e.target.value })}
            className="input"
            required
          />
        </label>
      </section>

      {/* Bước 4: Hiện trạng thiết bị & Đối thủ */}
      <section className="card p-4 lg:p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-line pb-3">
          <span className="w-7 h-7 rounded-lg bg-primary-soft text-primary font-bold text-xs flex items-center justify-center">4</span>
          <h2 className="font-bold text-base">Hiện trạng máy móc & Đối thủ cạnh tranh</h2>
        </div>

        {customerDevices.length > 0 && (
          <div>
            <span className="text-xs font-semibold text-muted mb-2 block">Máy của Trí Đức tại viện:</span>
            <div className="flex flex-wrap gap-2">
              {customerDevices.map((d) => (
                <span key={d.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-soft text-xs border border-line">
                  <Wrench className="w-3 h-3 text-primary" />
                  <b>{d.name}</b> {d.model ? `(${d.model})` : ""}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block">
            <span className="label">Ghi chú hiện trạng máy móc / bảo trì</span>
            <textarea
              rows={2}
              placeholder="VD: Máy sinh hóa CS-600B đang chạy tốt, bóng đèn sắp hết giờ..."
              value={data.equipment_notes || ""}
              onChange={(e) => setData({ ...data, equipment_notes: e.target.value })}
              className="input"
            />
          </label>

          <label className="block">
            <span className="label">Máy của hãng khác / Đối thủ đang chào</span>
            <textarea
              rows={2}
              placeholder="VD: Viện đang dùng thêm máy miễn dịch của Roche, Mindray đang chào giá..."
              value={data.competitor || ""}
              onChange={(e) => setData({ ...data, competitor: e.target.value })}
              className="input"
            />
          </label>
        </div>
      </section>

      {/* Bước 5: Nhu cầu phát sinh */}
      <section className="card p-4 lg:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-primary-soft text-primary font-bold text-xs flex items-center justify-center">5</span>
            <div>
              <h2 className="font-bold text-base">Nhu cầu phát sinh tại viện</h2>
              <p className="text-xs text-muted">Có thể tạo nhanh Cơ hội hoặc Yêu cầu sửa chữa kỹ thuật từ các nhu cầu này</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAddNeed}
            className="btn-outline text-xs py-1.5 px-3 flex items-center gap-1 hover:border-primary hover:text-primary"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm nhu cầu</span>
          </button>
        </div>

        {needs.length === 0 ? (
          <p className="text-xs text-muted text-center py-4 bg-soft/40 rounded-xl">Chưa ghi nhận nhu cầu nào trong buổi đi viện này.</p>
        ) : (
          <div className="space-y-3">
            {needs.map((n, idx) => (
              <div key={idx} className="p-3.5 rounded-xl border border-line bg-soft/30 space-y-3 relative">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-primary">Nhu cầu #{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveNeed(idx)}
                    className="text-subtle hover:text-danger p-1"
                    title="Xóa dòng nhu cầu"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block">
                    <span className="label">Loại nhu cầu</span>
                    <select
                      value={n.kind}
                      onChange={(e) => handleUpdateNeed(idx, { kind: e.target.value })}
                      className="input text-xs"
                    >
                      {Object.entries(needKindLabel).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="label">Mức độ ưu tiên</span>
                    <select
                      value={n.priority}
                      onChange={(e) => handleUpdateNeed(idx, { priority: e.target.value })}
                      className="input text-xs"
                    >
                      {Object.entries(priorityLabel).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="label">Số lượng</span>
                    <input
                      type="number"
                      min={1}
                      value={n.quantity}
                      onChange={(e) => handleUpdateNeed(idx, { quantity: Number(e.target.value) || 1 })}
                      className="input text-xs"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="label">Thiết bị liên quan (nếu sửa chữa/bảo trì)</span>
                    <select
                      value={n.device_id || ""}
                      onChange={(e) => handleUpdateNeed(idx, { device_id: e.target.value || null })}
                      className="input text-xs"
                    >
                      <option value="">-- Không chỉ định --</option>
                      {customerDevices.map((d) => (
                        <option key={d.id} value={d.id}>{d.name} {d.model ? `(${d.model})` : ""}</option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="label">Sản phẩm / Dịch vụ danh mục (nếu có)</span>
                    <select
                      value={n.product_service_id || ""}
                      onChange={(e) => handleUpdateNeed(idx, { product_service_id: e.target.value || null })}
                      className="input text-xs"
                    >
                      <option value="">-- Không chỉ định --</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block">
                  <span className="label">Mô tả cụ thể nhu cầu</span>
                  <input
                    type="text"
                    placeholder="VD: Cần mua máy xét nghiệm nước tiểu 10 thông số..."
                    value={n.description}
                    onChange={(e) => handleUpdateNeed(idx, { description: e.target.value })}
                    className="input text-xs"
                  />
                </label>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bước 6: Đánh giá tiềm năng & Ngân sách */}
      <section className="card p-4 lg:p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-line pb-3">
          <span className="w-7 h-7 rounded-lg bg-primary-soft text-primary font-bold text-xs flex items-center justify-center">6</span>
          <h2 className="font-bold text-base">Đánh giá tiềm năng & Kế hoạch ngân sách</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block">
            <span className="label">Mức tiềm năng</span>
            <select
              value={data.potential}
              onChange={(e) => setData({ ...data, potential: e.target.value as "thap" | "trung_binh" | "cao" })}
              className="input font-semibold"
            >
              <option value="cao">Tiềm năng cao</option>
              <option value="trung_binh">Tiềm năng trung bình</option>
              <option value="thap">Tiềm năng thấp</option>
            </select>
          </label>

          <label className="block">
            <span className="label">Dự kiến ngân sách (VNĐ)</span>
            <input
              type="number"
              placeholder="VD: 50000000"
              value={data.budget || ""}
              onChange={(e) => setData({ ...data, budget: Number(e.target.value) || null })}
              className="input tabular-nums"
            />
          </label>

          <label className="block">
            <span className="label">Thời điểm viện ra quyết định</span>
            <input
              type="text"
              placeholder="VD: Tháng 11/2026, Quý 1/2027..."
              value={data.decision_time || ""}
              onChange={(e) => setData({ ...data, decision_time: e.target.value })}
              className="input"
            />
          </label>
        </div>
      </section>

      {/* Bước 7: Việc tiếp theo & Hẹn ngày */}
      <section className="card p-4 lg:p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-line pb-3">
          <span className="w-7 h-7 rounded-lg bg-primary-soft text-primary font-bold text-xs flex items-center justify-center">7</span>
          <h2 className="font-bold text-base">Kế hoạch tiếp theo</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block">
            <span className="label">Việc cần làm tiếp theo</span>
            <input
              type="text"
              placeholder="VD: Lập báo giá gửi BS An, gửi tài liệu kỹ thuật..."
              value={data.next_step || ""}
              onChange={(e) => setData({ ...data, next_step: e.target.value })}
              className="input"
            />
          </label>

          <label className="block">
            <span className="label">Ngày hẹn tiếp theo (Hệ thống sẽ nhắc việc)</span>
            <input
              type="date"
              value={data.next_date || ""}
              onChange={(e) => setData({ ...data, next_date: e.target.value })}
              className="input"
            />
          </label>
        </div>
      </section>

      {/* Thanh nút lưu dính đáy màn hình */}
      <div className="fixed bottom-0 inset-x-0 bg-surface/90 backdrop-blur-md border-t border-line py-3 px-4 z-40">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <Link href="/di-vien" className="btn-outline text-xs sm:text-sm py-2 px-3">
            Hủy
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => handleSubmit("nhap")}
              className="btn-outline text-xs sm:text-sm py-2 px-3 flex items-center gap-1.5"
            >
              {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Lưu nháp</span>
            </button>

            <button
              type="button"
              disabled={pending}
              onClick={() => handleSubmit("hoan_tat")}
              className="btn-primary text-xs sm:text-sm py-2 px-4 flex items-center gap-1.5 shadow-md shadow-primary/20"
            >
              {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>Hoàn tất báo cáo</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
