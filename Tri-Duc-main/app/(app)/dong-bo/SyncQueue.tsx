"use client";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { AlertTriangle, Clock, CloudCheck, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { Empty } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { db, getMeta, type Op, type OpKind, type OpStatus } from "@/lib/offline/db";
import { discard, flush, retry } from "@/lib/offline/queue";

const open = ["pending", "syncing", "failed", "conflict"];
const kindLabel: Record<OpKind, string> = {
  "ticket.create": "Tạo phiếu",
  "ticket.update": "Sửa phiếu",
  "ticket.status": "Đổi trạng thái",
  "part.add": "Thêm linh kiện",
  scan: "Quét QR",
};
const statusText: Record<OpStatus, string> = { pending: "Đang chờ", syncing: "Đang gửi", failed: "Lỗi", conflict: "Xung đột", done: "Xong" };
const statusTone: Record<OpStatus, string> = {
  pending: "bg-soft text-muted",
  syncing: "bg-primary-soft text-primary",
  failed: "bg-danger-soft text-danger",
  conflict: "bg-danger-soft text-danger",
  done: "bg-soft text-muted",
};

export function SyncQueue() {
  const [online, setOnline] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  const ops = useLiveQuery(() => db.ops.where("status").anyOf(open).sortBy("created_at"), [], [] as Op[]);
  const titleKey = ops.map((o) => o.entity).join(",");
  const titles = useLiveQuery(
    async () => {
      const ids = [...new Set(ops.map((o) => o.entity))];
      const rows = await db.tickets.bulkGet(ids);
      return Object.fromEntries(ids.map((id, i) => [id, rows[i]?.title as string | undefined]));
    },
    [titleKey],
    {} as Record<string, string | undefined>,
  );
  const lastSync = useLiveQuery(() => getMeta<string>("pull:at"), [], undefined);

  const needs = ops.filter((o) => o.status === "failed" || o.status === "conflict");
  const waiting = ops.filter((o) => o.status === "pending" || o.status === "syncing");

  async function run(action: () => Promise<unknown>, fail: string) {
    setBusy(true);
    setMsg("");
    try {
      await action();
    } catch {
      setMsg(fail);
    } finally {
      setBusy(false);
    }
  }

  const syncNow = () => run(() => flush(), "Chưa đồng bộ được, kiểm tra mạng rồi thử lại.");
  const onRetry = (id: string) => run(() => retry(id), "Thử lại không được, kiểm tra mạng rồi thử lại.");
  const onDiscard = (id: string) => {
    if (!confirm("Bỏ thao tác này? Thay đổi chưa lên máy chủ sẽ mất.")) return;
    run(() => discard(id), "Không bỏ được thao tác, thử lại sau.");
  };

  const renderOp = (o: Op) => {
    const title = titles[o.entity];
    return (
      <li key={o.id} className="px-4 py-3.5 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[15px] lg:text-sm font-bold">{kindLabel[o.kind] ?? o.kind}</span>
          <span className={`inline-flex items-center h-6 px-2 rounded-full text-[13px] font-semibold ${statusTone[o.status]}`}>{statusText[o.status]}</span>
        </div>
        {title && <p className="text-[15px] lg:text-sm break-words">{title}</p>}
        <p className="text-[13px] text-subtle flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{fmtDateTime(o.created_at)}</p>
        {o.error && <p className="text-[13px] text-danger break-words">{o.error}</p>}
        <div className="flex flex-wrap gap-2 mt-1">
          <button className="btn-outline" disabled={busy} onClick={() => onRetry(o.id)}><RotateCcw className="w-4 h-4" />Thử lại</button>
          <button className="btn-outline text-danger hover:text-danger" disabled={busy} onClick={() => onDiscard(o.id)}><Trash2 className="w-4 h-4" />Bỏ</button>
        </div>
      </li>
    );
  };

  return (
    <>
      <div className="card p-4 mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 text-[13px] text-muted">
          Lần đồng bộ gần nhất: <span className="font-semibold text-fg">{lastSync ? fmtDateTime(lastSync) : "chưa có"}</span>
          {!online && <span className="block text-danger font-semibold mt-0.5">Đang ngoại tuyến, không thể đồng bộ</span>}
        </div>
        <button className="btn-primary" disabled={!online || busy || !ops.length} onClick={syncNow}>
          <RefreshCw className={`w-4 h-4 ${busy ? "animate-spin" : ""}`} />Đồng bộ ngay
        </button>
      </div>

      {msg && <p className="text-sm text-danger mb-3">{msg}</p>}

      {!ops.length ? <Empty icon={CloudCheck}>Không có thao tác nào chờ đồng bộ</Empty> : (
        <div className="flex flex-col gap-4">
          {needs.length > 0 && (
            <section>
              <h2 className="text-sm font-bold text-danger flex items-center gap-1.5 mb-2"><AlertTriangle className="w-4 h-4" />Lỗi và xung đột ({needs.length})</h2>
              <ul className="card divide-y divide-line overflow-hidden">{needs.map(renderOp)}</ul>
            </section>
          )}
          {waiting.length > 0 && (
            <section>
              <h2 className="text-sm font-bold text-muted mb-2">Đang chờ ({waiting.length})</h2>
              <ul className="card divide-y divide-line overflow-hidden">{waiting.map(renderOp)}</ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}
