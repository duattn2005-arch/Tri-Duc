import { isNative } from "./index";

export type BarcodeScanResult = {
  content: string;
  format?: string;
};

export async function scanBarcodeNative(): Promise<BarcodeScanResult | null> {
  if (!isNative() || typeof window === "undefined") return null;

  try {
    const BarcodeScanner = (window as any)?.Capacitor?.Plugins?.BarcodeScanner;
    if (!BarcodeScanner) return null;

    // Yêu cầu quyền camera nếu chưa cấp
    const status = await BarcodeScanner.checkPermission({ force: true });
    if (!status.granted) {
      throw new Error("Ứng dụng bị từ chối quyền truy cập máy ảnh để quét mã QR");
    }

    // Ẩn nền webview để camera native hiển thị phía sau
    await BarcodeScanner.hideBackground();
    document.body.classList.add("qr-scanner-active");

    const result = await BarcodeScanner.startScan();
    document.body.classList.remove("qr-scanner-active");
    await BarcodeScanner.showBackground();

    if (result?.hasContent) {
      return {
        content: result.content,
        format: result.format,
      };
    }
  } catch (err) {
    document.body.classList.remove("qr-scanner-active");
    try {
      await (window as any)?.Capacitor?.Plugins?.BarcodeScanner?.showBackground();
    } catch {}
    if (err instanceof Error && err.message.includes("từ chối")) {
      throw err;
    }
  }

  return null;
}

export async function stopBarcodeNative(): Promise<void> {
  if (!isNative() || typeof window === "undefined") return;
  try {
    const BarcodeScanner = (window as any)?.Capacitor?.Plugins?.BarcodeScanner;
    if (BarcodeScanner) {
      await BarcodeScanner.stopScan();
      await BarcodeScanner.showBackground();
    }
    document.body.classList.remove("qr-scanner-active");
  } catch {}
}

