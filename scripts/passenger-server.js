// Điểm khởi động trên hosting iNET (Passenger: PassengerStartupFile current/server.js).
// Proxy 1Panel/LiteSpeed gửi header lặp ("pm.ytetriduc.vn, pm.ytetriduc.vn" / "https, https")
// → Next.js ghép thành URL hỏng (ERR_INVALID_URL) và lỗi 503. Chỉ giữ giá trị đầu của các header này
// rồi mới chạy server của Next (deploy.yml đổi tên server.js gốc thành next-server.js).
const http = require("http");

const HEADERS = ["host", "x-forwarded-host", "x-forwarded-proto", "x-forwarded-port", "x-forwarded-for"];
const first = (v) => (typeof v === "string" && v.includes(",") ? v.split(",")[0].trim() : v);

function normalize(req) {
  for (const k of HEADERS) {
    const v = req.headers[k];
    if (v !== undefined) req.headers[k] = first(Array.isArray(v) ? v[0] : v);
  }
}

const createServer = http.createServer;
http.createServer = function (...args) {
  const server = createServer.apply(this, args);
  server.prependListener("request", normalize);
  return server;
};

require("./next-server.js");
