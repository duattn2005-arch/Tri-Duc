import { isNative, getPlatform } from "./index";

export async function registerNativePush(): Promise<string | null> {
  if (!isNative() || typeof window === "undefined") return null;

  try {
    const PushNotifications = (window as any)?.Capacitor?.Plugins?.PushNotifications;
    if (!PushNotifications) return null;

    let permStatus = await PushNotifications.checkPermissions();
    if (permStatus.receive === "prompt") {
      permStatus = await PushNotifications.requestPermissions();
    }
    if (permStatus.receive !== "granted") {
      console.warn("Push notification permission not granted");
      return null;
    }

    return new Promise<string | null>((resolve) => {
      PushNotifications.addListener("registration", async (token: { value: string }) => {
        try {
          await fetch("/api/push/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              platform: getPlatform(),
              fcm_token: token.value,
            }),
          });
          resolve(token.value);
        } catch {
          resolve(token.value);
        }
      });

      PushNotifications.addListener("registrationError", (err: any) => {
        console.error("Native push registration error:", err);
        resolve(null);
      });

      PushNotifications.addListener("pushNotificationActionPerformed", (notification: any) => {
        const url = notification?.notification?.data?.url;
        if (url && typeof window !== "undefined") {
          window.location.href = url;
        }
      });

      PushNotifications.register();
    });
  } catch (err) {
    console.error("Failed to register native push:", err);
    return null;
  }
}

