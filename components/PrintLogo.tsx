import { BrandLogo } from "@/components/BrandLogo";
import { brand } from "@/config/brand";
import { getQuoteSettings } from "@/lib/quote-settings";

// Logo trên trang in: logo admin tải lên (Cài đặt báo giá › Logo), không có thì logo Trí Đức gốc
export async function PrintLogo({ height = 40 }: { height?: number }) {
  const src = (await getQuoteSettings())["company.logo"];
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={brand.companyName} style={{ height, width: "auto" }} /> : <BrandLogo height={height} />;
}
