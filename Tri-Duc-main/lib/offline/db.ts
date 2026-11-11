// IndexedDB trên máy (Dexie): bản sao dữ liệu theo quyền + hàng đợi thao tác chờ đồng bộ
import Dexie, { type Table } from "dexie";

export type OpKind = "ticket.create" | "ticket.update" | "ticket.status" | "part.add" | "scan";
export type OpStatus = "pending" | "syncing" | "failed" | "conflict" | "done";

export type Op = {
  id: string; // uuid tạo trên máy, cũng là khóa chống trùng phía server
  kind: OpKind;
  entity: string; // id phiếu liên quan (thao tác cùng phiếu chạy theo thứ tự)
  payload: Record<string, unknown>;
  base?: Record<string, unknown>; // giá trị các trường lúc bắt đầu sửa, để gộp xung đột
  user_id: string;
  created_at: string;
  status: OpStatus;
  tries: number;
  error?: string;
};

// Quyền quét đã ký số bởi server (kiểm offline, server kiểm lại khi đồng bộ)
export type Grant = {
  id: string;
  technician_id: string;
  scope: "device" | "customer" | "ticket";
  device_id: string | null;
  customer_id: string | null;
  ticket_id: string | null;
  valid_from: string;
  valid_to: string;
  sig: string;
};

export type LocalScan = {
  id: string; // = id op "scan"
  device_id: string;
  ticket_id: string | null;
  action: "check_in" | "check_out";
  allowed: boolean;
  reason: string | null;
  at: string;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
};

type Row = Record<string, unknown> & { id: string };

class OfflineDB extends Dexie {
  tickets!: Table<Row, string>;
  devices!: Table<Row, string>;
  customers!: Table<Row, string>;
  profiles!: Table<Row, string>;
  parts!: Table<Row, string>;
  grants!: Table<Grant, string>;
  scans!: Table<LocalScan, string>;
  ops!: Table<Op, string>;
  meta!: Table<{ key: string; value: unknown }, string>;

  constructor() {
    super("triduc");
    this.version(1).stores({
      tickets: "id, status, technician_id, updated_at",
      devices: "id, qr_token, customer_id",
      customers: "id",
      profiles: "id",
      parts: "id, ticket_id",
      grants: "id, technician_id, valid_to",
      scans: "id, ticket_id, device_id, at",
      ops: "id, status, entity, created_at",
      meta: "key",
    });
  }
}

export const db = new OfflineDB();

export const getMeta = async <T,>(key: string) => (await db.meta.get(key))?.value as T | undefined;
export const setMeta = (key: string, value: unknown) => db.meta.put({ key, value });
