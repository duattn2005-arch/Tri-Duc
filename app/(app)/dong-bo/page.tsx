"use client";
import { PageHeader } from "@/components/PageHeader";
import { SyncQueue } from "./SyncQueue";

export default function SyncPage() {
  return (
    <>
      <PageHeader title="Chờ đồng bộ" />
      <SyncQueue />
    </>
  );
}
