import Image from "next/image";
import { brand } from "@/config/brand";

// Logo đúng tỉ lệ, cao theo `height`; tooltip là tên đầy đủ công ty
export function BrandLogo({ height = 40 }: { height?: number }) {
  return (
    <Image
      src={brand.logo}
      alt={brand.companyName}
      title={brand.companyName}
      width={Math.round((height * brand.logoWidth) / brand.logoHeight)}
      height={height}
      style={{ height, width: "auto" }}
      priority
    />
  );
}
