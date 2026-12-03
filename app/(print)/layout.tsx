import { Toaster } from "@/components/Toaster";

// Trang in: không có sidebar/menu, chỉ tờ A4
export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-[#e2e8f0] print:bg-white py-6 print:py-0 overflow-x-auto">{children}<Toaster /></div>;
}
