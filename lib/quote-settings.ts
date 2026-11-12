import { cache } from "react";
import { brand } from "@/config/brand";
import { createClient } from "./supabase/server";

// Thông tin in trên báo giá. Mặc định theo mẫu báo giá của công ty; admin sửa ở /cai-dat-bao-gia (lưu app_settings)
export const quoteFields = [
  { key: "company.name", label: "Tên công ty (in hoa trên báo giá)", def: brand.companyName.toUpperCase() },
  { key: "company.address", label: "Trụ sở", def: brand.address },
  { key: "company.phone", label: "Điện thoại", def: brand.phone },
  { key: "company.email", label: "Email", def: brand.email },
  { key: "company.website", label: "Website", def: brand.website },
  { key: "company.tax_code", label: "Mã số thuế", def: brand.taxCode },
  { key: "company.logo", label: "Logo trên trang in", def: "" },
  { key: "company.bank", label: "Thông tin chuyển khoản", multiline: true, def: "Người thụ hưởng: Công ty TNHH Thương mại Dịch Vụ Trí Đức\nTài khoản 1: 110002783189 tại Ngân hàng TMCP Công Thương Việt Nam – CN Hoàng Mai\nTài khoản 2: 39688888 tại Ngân hàng Á Châu ACB – CN Thăng Long" },
  { key: "quote.prefix", label: "Tiền tố mã báo giá (vd. BG → BG-2610-0001)", def: "BG" },
  { key: "quote.max_discount_sales", label: "Chiết khấu tối đa của nhân viên kinh doanh (%)", def: "0" },
  { key: "quote.intro", label: "Lời mở đầu", multiline: true, def: "Công ty TNHH Thương Mại Dịch Vụ Trí Đức xin trân trọng gửi đến quý khách hàng báo giá như sau:" },
  { key: "quote.price_terms", label: "Giá cả (mặc định)", multiline: true, def: "Giá trên đã bao gồm thuế VAT, chi phí vận chuyển tại đơn vị sử dụng." },
  { key: "quote.delivery_terms", label: "Thời hạn giao hàng (mặc định)", multiline: true, def: "Trong vòng 02 - 06 tuần kể từ khi bên bán nhận được tiền thanh toán lần 1 của bên mua." },
  { key: "quote.delivery_place", label: "Địa điểm giao hàng (mặc định)", def: "Tại đơn vị sử dụng." },
  { key: "quote.payment_terms", label: "Phương thức thanh toán (mặc định)", multiline: true, def: "Chuyển khoản.\n+ Thanh toán lần 1: Sau khi hai bên ký hợp đồng, bên mua thanh toán cho bên bán số tiền 50% giá trị hợp đồng.\n+ Thanh toán lần 2: Sau khi bên bán lắp đặt và bàn giao máy, bên mua thanh toán hết 50% còn lại cho bên bán." },
  { key: "quote.warranty_terms", label: "Bảo hành (mặc định)", multiline: true, def: "" },
  { key: "quote.validity_terms", label: "Hiệu lực báo giá (mặc định)", def: "03 tháng kể từ ngày ký." },
  { key: "quote.validity_days", label: "Số ngày hiệu lực mặc định (tính ngày hết hiệu lực)", def: "90" },
  { key: "quote.closing", label: "Lời kết", def: "Rất mong nhận được sự hợp tác của Quý khách hàng!" },
] as const;
export type QuoteKey = (typeof quoteFields)[number]["key"];
export type QuoteSettings = Record<QuoteKey, string>;

export const getQuoteSettings = cache(async (): Promise<QuoteSettings> => {
  const supabase = await createClient();
  const { data } = await supabase.from("app_settings").select("key, value").or("key.like.company.%,key.like.quote.%");
  const saved = new Map((data ?? []).map((r) => [r.key, r.value as string]));
  return Object.fromEntries(quoteFields.map((f) => [f.key, saved.get(f.key) ?? f.def])) as QuoteSettings;
});
