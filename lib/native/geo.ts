export type GeoPosition = {
  lat: number;
  lng: number;
  accuracy: number;
};

export function isNative(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export async function getPosition(): Promise<GeoPosition> {
  if (typeof window === "undefined") {
    throw new Error("Không thể lấy vị trí trên máy chủ");
  }

  // Nếu là ứng dụng Android native, dùng plugin Capacitor Geolocation
  if (isNative()) {
    try {
      const Geolocation = (window as any)?.Capacitor?.Plugins?.Geolocation;
      if (Geolocation) {
        const perm = await Geolocation.checkPermissions();
        if (perm.location !== "granted") {
          const req = await Geolocation.requestPermissions();
          if (req.location !== "granted") {
            throw new Error("Ứng dụng bị từ chối quyền truy cập vị trí GPS");
          }
        }
        const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 });
        return {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        };
      }
    } catch (e) {
      if (e instanceof Error && e.message.includes("từ chối")) throw e;
    }
  }

  // Chuẩn Web Geolocation
  if (!("geolocation" in navigator)) {
    throw new Error("Trình duyệt không hỗ trợ định vị GPS");
  }

  return new Promise<GeoPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        });
      },
      (err) => {
        let msg = "Không thể lấy tọa độ hiện tại";
        if (err.code === 1) msg = "Trình duyệt chưa được cấp quyền GPS. Vui lòng bật định vị trên thiết bị";
        else if (err.code === 2) msg = "Không xác định được vị trí GPS (vui lòng bật GPS trên máy)";
        else if (err.code === 3) msg = "Quá thời gian lấy tọa độ GPS. Hãy thử lại ngoài trời";
        reject(new Error(msg));
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 30000,
      }
    );
  });
}
