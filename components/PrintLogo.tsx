import { BrandLogo } from "@/components/BrandLogo";
import { brand } from "@/config/brand";
import { getQuoteSettings } from "@/lib/quote-settings";

// Logo trên trang in: logo admin tải lên (Cài đặt báo giá › Logo), không có thì logo Trí Đức gốc
export async function PrintLogo({ height = 40 }: { height?: number }) {
  // Logo cũ lưu link Supabase: đọc từ kho hosting (tự chép về ở lần xem đầu)
  const raw = (await getQuoteSettings())["company.logo"];
  const old = raw?.match(/\/storage\/v1\/object\/public\/branding\/(.+)$/)?.[1];
  const src = old ? `/api/files?p=${encodeURIComponent(`branding/${decodeURIComponent(old)}`)}` : raw;
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={brand.companyName} style={{ height, width: "auto" }} /> : <BrandLogo height={height} />;
}
