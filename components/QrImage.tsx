"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

// QR chứa link /quet?t=<token> để camera điện thoại mở thẳng trang quét
export function QrImage({ token, size = 160 }: { token: string; size?: number }) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    QRCode.toDataURL(`${window.location.origin}/quet?t=${token}`, { margin: 1, width: size * 2, errorCorrectionLevel: "M" }).then(setSrc);
  }, [token, size]);
  return src
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={src} alt="Mã QR thiết bị" width={size} height={size} />
    : <div style={{ width: size, height: size }} className="bg-[#f1f5f9] rounded" />;
}
