"use client";
import { PageHeader } from "@/components/PageHeader";
import { SyncQueue } from "./SyncQueue";

export default function SyncPage() {
  return (
    <>
      <PageHeader title="Chờ đồng bộ" subtitle="Thao tác làm khi mất mạng, sẽ gửi lên máy chủ khi có mạng" />
      <SyncQueue />
    </>
  );
}
