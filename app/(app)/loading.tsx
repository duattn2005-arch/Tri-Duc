// Khung chờ hiện ngay khi chuyển trang, trong lúc server lấy dữ liệu
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Đang tải">
      <div className="skeleton h-7 w-52 rounded-lg mb-2" />
      <div className="skeleton h-3.5 w-72 max-w-full rounded mb-6" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-24 rounded-2xl" />)}
      </div>
      <div className="space-y-3">
        {[0, 1, 2].map((i) => <div key={i} className="skeleton h-20 rounded-2xl" />)}
      </div>
    </div>
  );
}
