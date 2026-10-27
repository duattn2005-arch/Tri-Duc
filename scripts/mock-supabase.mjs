import http from "node:http";
import crypto from "node:crypto";

const PORT = 54321;
const JWT_SECRET = "super-secret-jwt-token-with-at-least-32-characters-long";

function createJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto.createHmac("sha256", JWT_SECRET).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${signature}`;
}

const USERS = [
  { id: "00000000-0000-0000-0000-0000000000a1", email: "admin@triduc.vn", full_name: "Trần Quản Trị", role: "admin", phone: "0900000001", active: true },
  { id: "00000000-0000-0000-0000-0000000000b1", email: "quanly@triduc.vn", full_name: "Nguyễn Văn Quản", role: "manager", phone: "0903777888", active: true },
  { id: "00000000-0000-0000-0000-0000000000c1", email: "ktv1@triduc.vn", full_name: "Lê Minh Tuấn", role: "technician", phone: "0903111222", active: true },
  { id: "00000000-0000-0000-0000-0000000000c2", email: "ktv2@triduc.vn", full_name: "Phạm Thu Hà", role: "technician", phone: "0903333444", active: true },
  { id: "00000000-0000-0000-0000-0000000000c3", email: "ktv3@triduc.vn", full_name: "Đỗ Quốc Bảo", role: "technician", phone: "0903555666", active: true },
];

const CUSTOMERS = [
  { id: "10000000-0000-0000-0000-000000000001", name: "Bệnh viện Đa khoa Tâm An", address: "12 Nguyễn Trãi, Q.5, TP.HCM", contact_name: "BS. Hoàng Lan", phone: "028 3812 3456", lat: 10.755, lng: 106.666, radius_m: 300 },
  { id: "10000000-0000-0000-0000-000000000002", name: "Phòng khám Đa khoa Minh Đức", address: "45 Lê Lợi, Q.1, TP.HCM", contact_name: "Chị Mai", phone: "028 3822 7788", lat: 10.776, lng: 106.700, radius_m: 200 },
  { id: "10000000-0000-0000-0000-000000000003", name: "Bệnh viện Quận Bình Thạnh", address: "112 Đinh Tiên Hoàng, Bình Thạnh", contact_name: "Anh Khoa", phone: "028 3841 0000", lat: 10.801, lng: 106.699, radius_m: 250 },
];

const DEVICES = [
  { id: "20000000-0000-0000-0000-000000000001", code: "TB-0001", name: "Máy thở Servo-u", model: "Servo-u", serial: "SVU-882103", customer_id: "10000000-0000-0000-0000-000000000001", location: "Khoa ICU, giường 03", qr_token: "11111111111111111111111111111111", customers: { name: "Bệnh viện Đa khoa Tâm An" } },
  { id: "20000000-0000-0000-0000-000000000002", code: "TB-0002", name: "Monitor theo dõi bệnh nhân", model: "IntelliVue MX450", serial: "MX4-551920", customer_id: "10000000-0000-0000-0000-000000000001", location: "Khoa Cấp cứu", qr_token: "22222222222222222222222222222222", customers: { name: "Bệnh viện Đa khoa Tâm An" } },
  { id: "20000000-0000-0000-0000-000000000003", code: "TB-0003", name: "Máy siêu âm", model: "LOGIQ P9", serial: "LP9-330181", customer_id: "10000000-0000-0000-0000-000000000002", location: "Phòng siêu âm 1", qr_token: "33333333333333333333333333333333", customers: { name: "Phòng khám Đa khoa Minh Đức" } },
  { id: "20000000-0000-0000-0000-000000000004", code: "TB-0004", name: "Máy xét nghiệm sinh hóa", model: "AU480", serial: "AU4-771002", customer_id: "10000000-0000-0000-0000-000000000002", location: "Phòng xét nghiệm", qr_token: "44444444444444444444444444444444", customers: { name: "Phòng khám Đa khoa Minh Đức" } },
  { id: "20000000-0000-0000-0000-000000000005", code: "TB-0005", name: "Máy X-quang di động", model: "Mobilett Mira Max", serial: "MMM-120457", customer_id: "10000000-0000-0000-0000-000000000003", location: "Khoa Chẩn đoán hình ảnh", qr_token: "55555555555555555555555555555555", customers: { name: "Bệnh viện Quận Bình Thạnh" } },
  { id: "20000000-0000-0000-0000-000000000006", code: "TB-0006", name: "Bơm tiêm điện", model: "Perfusor Space", serial: "PFS-908812", customer_id: "10000000-0000-0000-0000-000000000003", location: "Khoa Nội", qr_token: "66666666666666666666666666666666", customers: { name: "Bệnh viện Quận Bình Thạnh" } },
];

const TICKETS = [
  { id: "30000000-0000-0000-0000-000000000001", code: "YC-2610-0001", title: "Máy thở báo lỗi cảm biến lưu lượng", description: "Báo động Flow sensor liên tục", device_id: "20000000-0000-0000-0000-000000000001", customer_id: "10000000-0000-0000-0000-000000000001", technician_id: "00000000-0000-0000-0000-0000000000c1", status: "in_progress", priority: "urgent", scheduled_start: "2026-10-27T08:00:00+07:00", scheduled_end: "2026-10-27T11:00:00+07:00", created_at: "2026-10-27T07:30:00+07:00", devices: { name: "Máy thở Servo-u", location: "Khoa ICU, giường 03" }, customers: { name: "Bệnh viện Đa khoa Tâm An" }, technician: { full_name: "Lê Minh Tuấn" } },
  { id: "30000000-0000-0000-0000-000000000002", code: "YC-2610-0002", title: "Bảo trì định kỳ monitor", description: "Kiểm tra SpO2, NIBP, ECG", device_id: "20000000-0000-0000-0000-000000000002", customer_id: "10000000-0000-0000-0000-000000000001", technician_id: "00000000-0000-0000-0000-0000000000c1", status: "assigned", priority: "normal", scheduled_start: "2026-10-28T09:00:00+07:00", scheduled_end: "2026-10-28T11:00:00+07:00", created_at: "2026-10-27T07:35:00+07:00", devices: { name: "Monitor theo dõi bệnh nhân", location: "Khoa Cấp cứu" }, customers: { name: "Bệnh viện Đa khoa Tâm An" }, technician: { full_name: "Lê Minh Tuấn" } },
  { id: "30000000-0000-0000-0000-000000000003", code: "YC-2610-0003", title: "Đầu dò siêu âm bị nhiễu ảnh", description: null, device_id: "20000000-0000-0000-0000-000000000003", customer_id: "10000000-0000-0000-0000-000000000002", technician_id: "00000000-0000-0000-0000-0000000000c2", status: "waiting_parts", priority: "high", scheduled_start: "2026-10-29T14:00:00+07:00", scheduled_end: "2026-10-29T16:00:00+07:00", created_at: "2026-10-27T07:40:00+07:00", devices: { name: "Máy siêu âm", location: "Phòng siêu âm 1" }, customers: { name: "Phòng khám Đa khoa Minh Đức" }, technician: { full_name: "Phạm Thu Hà" } },
  { id: "30000000-0000-0000-0000-000000000004", code: "YC-2610-0004", title: "Hiệu chuẩn máy sinh hóa", description: null, device_id: "20000000-0000-0000-0000-000000000004", customer_id: "10000000-0000-0000-0000-000000000002", technician_id: "00000000-0000-0000-0000-0000000000c2", status: "done", priority: "normal", scheduled_start: "2026-10-25T09:00:00+07:00", scheduled_end: "2026-10-25T12:00:00+07:00", completed_at: "2026-10-25T12:00:00+07:00", created_at: "2026-10-24T07:40:00+07:00", devices: { name: "Máy xét nghiệm sinh hóa", location: "Phòng xét nghiệm" }, customers: { name: "Phòng khám Đa khoa Minh Đức" }, technician: { full_name: "Phạm Thu Hà" } },
  { id: "30000000-0000-0000-0000-000000000005", code: "YC-2610-0005", title: "X-quang không phát tia", description: "Lỗi E-213", device_id: "20000000-0000-0000-0000-000000000005", customer_id: "10000000-0000-0000-0000-000000000003", technician_id: "00000000-0000-0000-0000-0000000000c3", status: "assigned", priority: "high", scheduled_start: "2026-10-27T13:00:00+07:00", scheduled_end: "2026-10-27T16:00:00+07:00", created_at: "2026-10-27T08:00:00+07:00", devices: { name: "Máy X-quang di động", location: "Khoa Chẩn đoán hình ảnh" }, customers: { name: "Bệnh viện Quận Bình Thạnh" }, technician: { full_name: "Đỗ Quốc Bảo" } },
  { id: "30000000-0000-0000-0000-000000000006", code: "YC-2610-0006", title: "Bơm tiêm điện báo tắc nghẽn", description: null, device_id: "20000000-0000-0000-0000-000000000006", customer_id: "10000000-0000-0000-0000-000000000003", technician_id: null, status: "new", priority: "normal", scheduled_start: null, scheduled_end: null, created_at: "2026-10-27T08:10:00+07:00", devices: { name: "Bơm tiêm điện", location: "Khoa Nội" }, customers: { name: "Bệnh viện Quận Bình Thạnh" }, technician: null },
];

const SCAN_LOGS = [
  { id: "40000000-0000-0000-0000-000000000001", technician_id: "00000000-0000-0000-0000-0000000000c1", action: "check_in", allowed: true, reason: null, created_at: "2026-10-27T08:05:00+07:00", devices: { name: "Máy thở Servo-u", location: "Khoa ICU", customers: { name: "Bệnh viện Đa khoa Tâm An" } } }
];

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  // Extract auth from Bearer token
  const authHeader = req.headers.authorization || "";
  let currentUser = null;
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7);
    try {
      const parts = token.split(".");
      if (parts.length === 3) {
        const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString());
        currentUser = USERS.find((u) => u.id === payload.sub);
      }
    } catch {}
  }

  // Handle CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  if (req.method === "OPTIONS") {
    res.writeHead(200);
    return res.end();
  }

  // 1. Auth: signInWithPassword
  if (pathname === "/auth/v1/token" && req.method === "POST") {
    let body = "";
    for await (const chunk of req) body += chunk;
    const json = JSON.parse(body || "{}");
    const email = (json.email || "").toLowerCase().trim();
    const user = USERS.find((u) => u.email === email || email.startsWith(u.phone));
    if (!user || json.password !== "TriDuc@123") {
      res.writeHead(400, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "invalid_grant", error_description: "Invalid login credentials" }));
    }
    const token = createJwt({
      sub: user.id,
      email: user.email,
      role: "authenticated",
      aud: "authenticated",
      app_metadata: { role: user.role },
      user_metadata: { full_name: user.full_name, role: user.role },
      exp: Math.floor(Date.now() / 1000) + 86400 * 30,
    });
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({
      access_token: token,
      token_type: "bearer",
      expires_in: 86400 * 30,
      refresh_token: "mock-refresh-token",
      user: {
        id: user.id,
        aud: "authenticated",
        role: "authenticated",
        email: user.email,
        email_confirmed_at: "2026-01-01T00:00:00Z",
        user_metadata: { full_name: user.full_name, role: user.role },
        app_metadata: { role: user.role },
      },
    }));
  }

  // 2. Auth: get user
  if (pathname === "/auth/v1/user") {
    if (!currentUser) {
      res.writeHead(401, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ message: "Unauthenticated" }));
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({
      id: currentUser.id,
      aud: "authenticated",
      role: "authenticated",
      email: currentUser.email,
      user_metadata: { full_name: currentUser.full_name, role: currentUser.role },
      app_metadata: { role: currentUser.role },
    }));
  }

  // 3. REST endpoints
  if (pathname.startsWith("/rest/v1/")) {
    const table = pathname.replace("/rest/v1/", "").split("/")[0].split("?")[0];
    const isSingle = req.headers.accept?.includes("application/vnd.pgrst.object+json");

    // Profiles
    if (table === "profiles") {
      const idMatch = url.searchParams.get("id");
      let list = USERS;
      if (idMatch?.startsWith("eq.")) {
        const id = idMatch.replace("eq.", "");
        list = list.filter((u) => u.id === id);
      }
      const roleMatch = url.searchParams.get("role");
      if (roleMatch?.startsWith("eq.")) {
        const role = roleMatch.replace("eq.", "");
        list = list.filter((u) => u.role === role);
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(isSingle ? (list[0] ?? null) : list));
    }

    // Devices
    if (table === "devices") {
      let list = DEVICES;
      const codeMatch = url.searchParams.get("code");
      if (codeMatch?.startsWith("ilike.")) {
        const code = codeMatch.replace("ilike.", "").toLowerCase();
        list = list.filter((d) => d.code.toLowerCase() === code);
      }
      const qrMatch = url.searchParams.get("qr_token");
      if (qrMatch?.startsWith("eq.")) {
        const qr = qrMatch.replace("eq.", "");
        list = list.filter((d) => d.qr_token === qr);
      }
      const idMatch = url.searchParams.get("id");
      if (idMatch?.startsWith("eq.")) {
        const id = idMatch.replace("eq.", "");
        list = list.filter((d) => d.id === id);
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(isSingle ? (list[0] ?? null) : list));
    }

    // Customers
    if (table === "customers") {
      const idMatch = url.searchParams.get("id");
      let list = CUSTOMERS;
      if (idMatch?.startsWith("eq.")) {
        const id = idMatch.replace("eq.", "");
        list = list.filter((c) => c.id === id);
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(isSingle ? (list[0] ?? null) : list));
    }

    // Tickets (with RLS simulation)
    if (table === "tickets") {
      let list = [...TICKETS];
      // Technician scoping: if currentUser is technician, they ONLY see tickets assigned to them
      if (currentUser && currentUser.role === "technician") {
        list = list.filter((t) => t.technician_id === currentUser.id);
      }
      const idMatch = url.searchParams.get("id");
      if (idMatch?.startsWith("eq.")) {
        const id = idMatch.replace("eq.", "");
        list = list.filter((t) => t.id === id);
      }
      const techMatch = url.searchParams.get("technician_id");
      if (techMatch?.startsWith("eq.")) {
        const tid = techMatch.replace("eq.", "");
        list = list.filter((t) => t.technician_id === tid);
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(isSingle ? (list[0] ?? null) : list));
    }

    // Scan logs
    if (table === "scan_logs") {
      let list = SCAN_LOGS;
      if (currentUser && currentUser.role === "technician") {
        list = list.filter((l) => l.technician_id === currentUser.id);
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(isSingle ? (list[0] ?? null) : list));
    }

    // Notifications
    if (table === "notifications") {
      res.writeHead(200, { "Content-Type": "application/json", "content-range": "0-0/0" });
      return res.end(JSON.stringify([]));
    }

    // Ticket photos / parts / scan_grants
    if (table === "ticket_photos" || table === "ticket_parts" || table === "scan_grants") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify([]));
    }

    // RPC
    if (table === "rpc") {
      const rpcName = pathname.replace("/rest/v1/rpc/", "");
      let body = "";
      for await (const chunk of req) body += chunk;
      const args = JSON.parse(body || "{}");

      if (rpcName === "perform_scan") {
        const dev = DEVICES.find((d) => d.qr_token === args.p_token);
        if (!dev) {
          res.writeHead(200, { "Content-Type": "application/json" });
          return res.end(JSON.stringify({ allowed: false, reason: "Mã QR không hợp lệ hoặc đã bị thay", device: null, device_code: null }));
        }
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ allowed: true, reason: null, device: dev.name, device_code: dev.code }));
      }
    }
  }

  // Storage mock
  if (pathname.startsWith("/storage/v1/")) {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify([]));
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[mock-supabase] Running on http://127.0.0.1:${PORT}`);
});
