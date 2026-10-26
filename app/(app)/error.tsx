"use client";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card p-8 text-center max-w-md mx-auto mt-10">
      <h1 className="font-bold text-lg">Không tải được trang</h1>
      <p className="text-sm text-[#505f76] mt-2">{error.message.includes("quyền") ? error.message : "Đã có lỗi xảy ra hoặc bạn không có quyền xem trang này."}</p>
      <button type="button" onClick={reset} className="btn-primary mt-4">Thử lại</button>
    </div>
  );
}
