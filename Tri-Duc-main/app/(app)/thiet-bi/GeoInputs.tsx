"use client";

import { useRef, useState } from "react";
import { LocateFixed } from "lucide-react";
import { Field } from "@/components/forms";

// Tọa độ khách hàng: nhập tay (dán từ Google Maps) hoặc lấy GPS khi đang đứng tại nơi
export function GeoInputs({ lat, lng, radius }: { lat: number | null; lng: number | null; radius: number }) {
  const latRef = useRef<HTMLInputElement>(null);
  const lngRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string>();

  const locate = () => {
    if (!navigator.geolocation) return setMsg("Trình duyệt này không hỗ trợ định vị. Hãy mở bằng Chrome hoặc Safari, hoặc dán tọa độ từ Google Maps.");
    setMsg("Đang lấy vị trí...");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        latRef.current!.value = coords.latitude.toFixed(6);
        lngRef.current!.value = coords.longitude.toFixed(6);
        setMsg(`Đã lấy vị trí (sai số ±${Math.round(coords.accuracy)} m)`);
      },
      (e) => setMsg(e.code === e.PERMISSION_DENIED
        ? "Trang web chưa được phép dùng vị trí. Bấm biểu tượng ổ khóa cạnh thanh địa chỉ → Quyền → Vị trí → Cho phép, rồi bấm lại."
        : "Chưa lấy được vị trí. Bật Vị trí (GPS) trên điện thoại, ra chỗ thoáng rồi bấm lại."),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  return (
    <fieldset className="border border-line rounded-lg p-3 space-y-2">
      <legend className="px-1 text-[13px] font-semibold text-muted">Vị trí cho phép check-in</legend>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Vĩ độ"><input ref={latRef} name="lat" inputMode="decimal" defaultValue={lat ?? ""} className="input font-mono" placeholder="VD: 10.7553" /></Field>
        <Field label="Kinh độ"><input ref={lngRef} name="lng" inputMode="decimal" defaultValue={lng ?? ""} className="input font-mono" placeholder="VD: 106.6669" /></Field>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Bán kính (m)"><input name="radius_m" type="number" min={50} max={5000} step={10} defaultValue={radius} className="input w-28" /></Field>
        <button type="button" onClick={locate} className="btn-outline"><LocateFixed className="w-4 h-4" />Lấy vị trí hiện tại</button>
      </div>
      <p className="text-[13px] text-muted" aria-live="polite">{msg ?? "Để trống tọa độ nếu chưa muốn giới hạn vị trí. Có thể dán tọa độ từ Google Maps."}</p>
    </fieldset>
  );
}
