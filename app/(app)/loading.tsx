// Khung chờ hiện ngay khi chuyển trang, trong lúc server lấy dữ liệu
export default function Loading() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Đang tải">
      <div className="h-6 w-48 bg-[#e2e8f0] rounded mb-2" />
      <div className="h-3 w-72 bg-[#eceef0] rounded mb-6" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="card h-24" />)}
      </div>
      <div className="card h-72" />
    </div>
  );
}
