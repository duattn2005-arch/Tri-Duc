import { isNative } from "./index";

export function initNativeAppBridge() {
  if (!isNative() || typeof window === "undefined") return;

  const plugins = (window as any)?.Capacitor?.Plugins;

  // Cấu hình Status Bar
  if (plugins?.StatusBar) {
    try {
      plugins.StatusBar.setBackgroundColor({ color: "#0891B2" });
      plugins.StatusBar.setOverlaysWebView({ overlay: false });
    } catch {}
  }

  // Xử lý nút Back phần cứng của Android
  if (plugins?.App) {
    try {
      plugins.App.addListener("backButton", ({ canGoBack }: { canGoBack: boolean }) => {
        // Kiểm tra xem có dialog/modal đang mở không
        const openDialog = document.querySelector("dialog[open]");
        if (openDialog) {
          const escEvent = new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true });
          openDialog.dispatchEvent(escEvent);
          return;
        }

        // Kiểm tra drawer/sheet
        const closeBtn = document.querySelector("[data-sheet-close], [aria-label='Đóng']") as HTMLElement | null;
        if (closeBtn) {
          closeBtn.click();
          return;
        }

        if (canGoBack && window.location.pathname !== "/" && window.location.pathname !== "/kinh-doanh") {
          window.history.back();
        } else {
          plugins.App.exitApp();
        }
      });
    } catch {}
  }
}

