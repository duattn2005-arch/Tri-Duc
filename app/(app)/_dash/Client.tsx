"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpDown, Bell, ChevronDown, ChevronLeft, ChevronRight, Moon, Plus, Search, Sun, Sunset } from "lucide-react";
import { CountUp } from "@/components/CountUp";
import { DeviceImage, Empty, PriorityBadge, StatusBadge, UserAvatar } from "@/components/ui";
import type { Product } from "@/lib/catalog";
import { fmtDateTime } from "@/lib/format";
import { deviceStateLabel, type DashData, type DeviceState, type Kpi, type Row } from "./data";

const tz = "Asia/Ho_Chi_Minh";
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

// Header: lời chào theo giờ VN + ngày, tìm kiếm toàn hệ thống (Ctrl K), chuông, tài khoản
export function Topbar({ name, avatar, unread, summary }: { name: string; avatar?: string | null; unread: number; summary: DashData["summary"] }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t); }, []);
  const h = +now.toLocaleString("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" });
  const [hello, Icon, iconCls] = h < 11 ? ["Chào buổi sáng", Sun, "text-amber-500"] : h < 18 ? ["Chào buổi chiều", Sunset, "text-orange-500"] : ["Chào buổi tối", Moon, "text-primary"];
  const date = now.toLocaleDateString("vi-VN", { timeZone: tz, weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const first = name.trim().split(" ").pop() || "bạn";

  // Chuông rung nhẹ khi có thông báo mới
  const prev = useRef(-1);
  const [ring, setRing] = useState(0);
  useEffect(() => {
    if (unread > 0 && unread > prev.current) setRing((r) => r + 1);
    prev.current = unread;
  }, [unread]);

  const parts = [
    summary.overdue > 0 && <b key="o" className="text-danger font-semibold">{summary.overdue} phiếu quá hạn</b>,
    summary.urgent > 0 && <b key="u" className="text-danger font-semibold">{summary.urgent} phiếu khẩn cấp</b>,
    summary.today > 0 && <b key="t" className="text-fg font-semibold">{summary.today} lịch hẹn hôm nay</b>,
  ].filter(Boolean);

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 mb-5">
      <div className="min-w-0">
        <h1 className="text-[22px] lg:text-[28px] font-bold tracking-tight leading-tight flex items-center gap-2" suppressHydrationWarning>
          {hello}, {first}<Icon className={`w-6 h-6 lg:w-7 lg:h-7 shrink-0 ${iconCls}`} />
        </h1>
        <p className="text-sm text-muted mt-1 text-pretty" suppressHydrationWarning>
          <span className="first-letter:uppercase inline-block">{date}</span>
          <span className="hidden sm:inline"> · </span>
          <span className="block sm:inline">{parts.length ? <>Có {parts.map((p, i) => <span key={i}>{i ? (i === parts.length - 1 ? " và " : ", ") : ""}{p}</span>)}.</> : "Không có phiếu quá hạn hay khẩn cấp."}</span>
        </p>
      </div>
      <div className="hidden lg:flex items-center gap-2.5">
        <button type="button" onClick={() => window.dispatchEvent(new Event("open-command"))} className="flex items-center gap-2.5 w-[300px] xl:w-[400px] h-11 pl-3.5 pr-2 rounded-xl bg-surface border border-line text-sm text-subtle hover:border-primary-line transition" aria-label="Tìm kiếm (Ctrl K)">
          <Search className="w-4 h-4" /><span className="flex-1 text-left">Tìm phiếu sửa chữa, trang, thao tác…</span>
          <kbd className="text-xs text-muted bg-soft border border-line rounded-md px-1.5 py-0.5 font-sans">Ctrl K</kbd>
        </button>
        <Link href="/thong-bao" aria-label={unread ? `Thông báo, ${unread} chưa đọc` : "Thông báo"} className="relative w-11 h-11 rounded-xl bg-surface border border-line flex items-center justify-center text-muted hover:text-primary hover:border-primary-line transition">
          <Bell key={ring} className={`w-5 h-5 ${ring ? "animate-bell" : ""}`} />
          {unread > 0 && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-accent text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-bg tabular-nums">{unread > 99 ? "99+" : unread}</span>}
        </Link>
        <button type="button" onClick={() => window.dispatchEvent(new Event("open-account-menu"))} className="flex items-center gap-2 h-11 pl-1.5 pr-3 rounded-xl bg-surface border border-line hover:border-primary-line transition" aria-label="Tài khoản">
          <UserAvatar name={name} path={avatar} size={32} className="bg-primary text-white" />
          <span className="text-sm font-semibold">{first}</span>
          <ChevronDown className="w-4 h-4 text-muted" />
        </button>
      </div>
    </header>
  );
}

// Thẻ KPI: ô icon màu, số lớn, chênh lệch có mũi tên; bấm để mở danh sách liên quan
export function KpiCard({ label, kpi, icon, tone, href, goodUp, alert = false }: { label: string; kpi: Kpi; icon: React.ReactNode; tone: string; href: string; goodUp: boolean | null; alert?: boolean }) {
  const d = kpi.delta;
  const dTone = !d || goodUp == null ? "text-muted" : (d > 0) === goodUp ? "text-emerald-600" : "text-danger";
  return (
    <Link href={href} className="group card card-hover relative flex flex-col p-3.5 sm:p-4 min-w-0">
      <div className="flex items-center gap-2.5 pr-4">
        <span className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 [&>svg]:w-5 [&>svg]:h-5 ${tone}`}>{icon}</span>
        <p className="text-[13px] font-semibold text-fg leading-snug">{label}</p>
      </div>
      <div className="min-w-0 mt-3">
        <p className="flex items-baseline gap-2">
          <span className={`text-[30px] font-bold leading-none tracking-tight ${alert && kpi.n > 0 ? "text-danger" : ""}`}><CountUp value={kpi.n} ms={800} /></span>
          {d != null && d !== 0 && (
            <span className={`inline-flex items-center text-xs font-semibold tabular-nums ${dTone}`}>
              {d > 0 ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />}{Math.abs(d)}
            </span>
          )}
        </p>
        <p className="text-xs text-muted mt-1.5 leading-snug">{d === 0 ? `Không đổi ${kpi.sub}` : kpi.sub}</p>
      </div>
      <ArrowRight className="absolute top-4 right-4 w-4 h-4 text-primary opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
    </Link>
  );
}

// Tooltip biểu đồ dùng chung
function Tip({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-surface border border-line shadow-lg px-3 py-2 text-xs">
      {label && <p className="font-semibold mb-1">{label}</p>}
      {payload.map((p) => <p key={p.name} className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: p.color }} />{p.name}: <b className="tabular-nums">{p.value}</b></p>)}
    </div>
  );
}

// Hiệu suất sửa chữa 6 tháng: phiếu mới và phiếu hoàn thành
export function TrendChart({ months }: { months: DashData["months"] }) {
  const empty = months.every((m) => !m.created && !m.done);
  const last = months[months.length - 1];
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted mb-2">
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#0891b2]" />Phiếu mới</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#10b981]" />Hoàn thành</span>
        <span className="ml-auto">Tháng này: <b className="text-fg tabular-nums">{last.done}/{last.created}</b></span>
      </div>
      {empty ? <Empty bare>Chưa có phiếu trong 6 tháng gần đây</Empty> : (
        <div className="h-[190px] -ml-3">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={months} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="gCreated" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0891b2" stopOpacity={0.22} /><stop offset="100%" stopColor="#0891b2" stopOpacity={0} /></linearGradient>
                <linearGradient id="gDone" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10b981" stopOpacity={0.18} /><stop offset="100%" stopColor="#10b981" stopOpacity={0} /></linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--c-line)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--c-subtle)" }} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} tick={{ fontSize: 12, fill: "var(--c-subtle)" }} />
              <Tooltip content={<Tip />} />
              <Area type="monotone" dataKey="created" name="Phiếu mới" stroke="#0891b2" strokeWidth={2.25} fill="url(#gCreated)" dot={{ r: 3, fill: "#0891b2" }} />
              <Area type="monotone" dataKey="done" name="Hoàn thành" stroke="#10b981" strokeWidth={2.25} fill="url(#gDone)" dot={{ r: 3, fill: "#10b981" }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </>
  );
}

export const stateColor: Record<DeviceState, string> = { ok: "#10b981", pending: "#0891b2", repair: "#8b5cf6", parts: "#f59e0b" };

// Donut tình trạng thiết bị + chú thích có số lượng và %
export function DeviceDonut({ devices }: { devices: DashData["devices"] }) {
  if (!devices.total) return <Empty bare>Chưa có thiết bị</Empty>;
  const data = devices.by.filter((x) => x.n);
  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div className="relative w-[128px] h-[128px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="n" nameKey="k" innerRadius={44} outerRadius={62} paddingAngle={data.length > 1 ? 2 : 0} stroke="none" startAngle={90} endAngle={-270}>
              {data.map((x) => <Cell key={x.k} fill={stateColor[x.k]} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[26px] font-bold leading-none tabular-nums">{devices.total}</span>
          <span className="text-xs text-muted mt-1">Thiết bị</span>
        </div>
      </div>
      <ul className="flex-1 w-full space-y-2.5">
        {devices.by.map((x) => (
          <li key={x.k} className="flex items-center gap-2 text-sm">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: stateColor[x.k] }} />
            <span className="flex-1 text-muted whitespace-nowrap">{deviceStateLabel[x.k]}</span>
            <b className="tabular-nums">{x.n}</b>
            <span className="w-10 text-right text-xs text-subtle tabular-nums">{Math.round((x.n / devices.total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const tabs = [
  { k: "all", label: "Tất cả", f: () => true },
  { k: "doing", label: "Đang sửa", f: (r: Row) => r.status === "in_progress" },
  { k: "late", label: "Quá hạn", f: (r: Row) => r.overdue },
  { k: "parts", label: "Chờ linh kiện", f: (r: Row) => r.status === "waiting_parts" },
  { k: "done", label: "Hoàn thành", f: (r: Row) => r.status === "done" },
] as const;
type SortKey = "created" | "code" | "priority";
const prio = { urgent: 0, high: 1, normal: 2, low: 3 };
const PAGE = 6;

// Bảng phiếu gần đây: tab lọc nhanh, tìm kiếm, sắp xếp, phân trang; điện thoại hiện dạng thẻ
export function RecentTable({ rows, products, staff }: { rows: Row[]; products: Product[]; staff: boolean }) {
  const [tab, setTab] = useState<(typeof tabs)[number]["k"]>("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ k: SortKey; asc: boolean }>({ k: "created", asc: false });
  const [page, setPage] = useState(0);
  const counts = useMemo(() => Object.fromEntries(tabs.map((t) => [t.k, rows.filter(t.f).length])), [rows]);
  const list = useMemo(() => {
    const f = tabs.find((t) => t.k === tab)!.f;
    const term = fold(q.trim());
    const r = rows.filter((x) => f(x) && (!term || fold(`${x.code} ${x.title} ${x.device} ${x.customer} ${x.place} ${x.tech ?? ""}`).includes(term)));
    const cmp = sort.k === "priority" ? (a: Row, b: Row) => prio[a.priority] - prio[b.priority] : (a: Row, b: Row) => a[sort.k].localeCompare(b[sort.k]);
    return r.sort((a, b) => (sort.asc ? cmp(a, b) : -cmp(a, b)));
  }, [rows, tab, q, sort]);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const cur = Math.min(page, pages - 1);
  const shown = list.slice(cur * PAGE, cur * PAGE + PAGE);
  const sortBy = (k: SortKey) => { setSort((s) => ({ k, asc: s.k === k ? !s.asc : k !== "created" })); setPage(0); };
  const Th = ({ k, children }: { k: SortKey; children: React.ReactNode }) => (
    <th className="px-3 py-2.5 font-medium" aria-sort={sort.k === k ? (sort.asc ? "ascending" : "descending") : undefined}>
      <button type="button" onClick={() => sortBy(k)} className="inline-flex items-center gap-1 hover:text-fg">{children}<ArrowUpDown className={`w-3.5 h-3.5 ${sort.k === k ? "text-primary" : "opacity-40"}`} /></button>
    </th>
  );

  return (
    <section className="card p-4 lg:p-5" aria-labelledby="recent-h">
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <h2 id="recent-h" className="text-base font-bold mr-2">Phiếu sửa chữa gần đây</h2>
        <div className="grid grid-cols-5 sm:flex gap-1 w-full sm:w-auto order-3 lg:order-none" role="tablist" aria-label="Lọc phiếu">
          {tabs.map((t) => (
            <button key={t.k} type="button" role="tab" aria-selected={tab === t.k} onClick={() => { setTab(t.k); setPage(0); }}
              className={`relative min-h-11 sm:min-h-9 px-1 sm:px-3 rounded-lg text-xs sm:text-[13px] leading-tight font-medium transition ${tab === t.k ? "text-primary-strong" : "text-muted hover:text-fg hover:bg-soft"}`}>
              {tab === t.k && <motion.span layoutId="recent-tab" transition={{ type: "spring", stiffness: 420, damping: 36 }} className="absolute inset-0 rounded-lg bg-primary-soft" />}
              <span className="relative flex flex-col sm:flex-row sm:gap-1 items-center">{t.label}<span className="tabular-nums opacity-70">({counts[t.k]})</span></span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 ml-auto w-full sm:w-auto">
          <label className="relative flex-1 sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-subtle" />
            <input value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Tìm mã phiếu, thiết bị, bệnh viện…" aria-label="Tìm trong phiếu gần đây" className="input pl-9" />
          </label>
          {staff && <Link href="/phieu?tao=1" className="btn-primary shrink-0"><Plus className="w-4 h-4" /><span className="hidden sm:inline">Tạo phiếu mới</span><span className="sm:hidden">Tạo</span></Link>}
        </div>
      </div>

      {!list.length ? <Empty bare>{q ? `Không có phiếu khớp “${q}”` : "Không có phiếu trong mục này"}</Empty> : (
        <>
          {/* Máy tính/tablet: bảng */}
          <div className="hidden md:block overflow-x-auto -mx-1">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted bg-soft/70 [&>th:first-child]:rounded-l-lg [&>th:last-child]:rounded-r-lg">
                <Th k="code">Mã phiếu</Th>
                <th className="px-3 py-2.5 font-medium">Thiết bị</th>
                <th className="px-3 py-2.5 font-medium">Bệnh viện / Khoa</th>
                <Th k="created">Ngày tạo</Th>
                <th className="px-3 py-2.5 font-medium">Trạng thái</th>
                <Th k="priority">Mức độ</Th>
                <th className="px-3 py-2.5 font-medium hidden xl:table-cell">Kỹ thuật viên</th>
              </tr></thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-0 hover:bg-soft/60 transition">
                    <td className="px-3 py-2.5"><Link href={`/phieu/${r.id}`} className="font-mono text-[13px] font-semibold text-primary hover:underline whitespace-nowrap">{r.code}</Link></td>
                    <td className="px-3 py-2.5"><span className="flex items-center gap-2.5"><DeviceImage d={{ catalog_id: r.catalogId, name: r.device, model: r.model }} products={products} size={36} /><span className="font-medium leading-snug">{r.device}</span></span></td>
                    <td className="px-3 py-2.5 leading-snug">{r.customer}{r.place && <span className="block text-xs text-muted">{r.place}</span>}</td>
                    <td className="px-3 py-2.5 text-muted whitespace-nowrap tabular-nums">{fmtDateTime(r.created)}</td>
                    <td className="px-3 py-2.5"><span className="flex flex-col items-start gap-1"><StatusBadge s={r.status} />{r.overdue && <span className="text-xs font-semibold text-danger">Quá hạn</span>}</span></td>
                    <td className="px-3 py-2.5"><PriorityBadge p={r.priority} /></td>
                    <td className="px-3 py-2.5 hidden xl:table-cell">{r.tech ? <span className="flex items-center gap-2"><UserAvatar name={r.tech} path={r.techAvatar} size={28} />{r.tech}</span> : <span className="text-subtle">Chưa phân công</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Điện thoại: thẻ */}
          <ul className="md:hidden space-y-2.5">
            {shown.map((r) => (
              <li key={r.id}>
                <Link href={`/phieu/${r.id}`} className="flex gap-3 p-3 rounded-xl border border-line active:scale-[0.98] transition">
                  <DeviceImage d={{ catalog_id: r.catalogId, name: r.device, model: r.model }} products={products} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2"><span className="font-mono text-xs font-semibold text-primary whitespace-nowrap">{r.code}</span><span className="text-xs text-subtle text-right">{fmtDateTime(r.created)}</span></span>
                    <span className="block font-semibold leading-snug mt-0.5">{r.device}</span>
                    {(r.customer || r.place) && <span className="block text-xs text-muted">{[r.customer, r.place].filter(Boolean).join(" · ")}</span>}
                    <span className="flex flex-wrap gap-1.5 mt-2"><StatusBadge s={r.status} /><PriorityBadge p={r.priority} />{r.overdue && <span className="text-xs font-semibold text-danger self-center">Quá hạn</span>}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-3 mt-3 text-xs text-muted">
            <span className="tabular-nums">{cur * PAGE + 1}–{Math.min(list.length, cur * PAGE + PAGE)} / {list.length} phiếu</span>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setPage(cur - 1)} disabled={cur === 0} className="w-9 h-9 rounded-lg border border-line flex items-center justify-center hover:bg-soft disabled:opacity-40" aria-label="Trang trước"><ChevronLeft className="w-4 h-4" /></button>
              <span className="px-2 tabular-nums">{cur + 1}/{pages}</span>
              <button type="button" onClick={() => setPage(cur + 1)} disabled={cur >= pages - 1} className="w-9 h-9 rounded-lg border border-line flex items-center justify-center hover:bg-soft disabled:opacity-40" aria-label="Trang sau"><ChevronRight className="w-4 h-4" /></button>
              <Link href="/phieu" className="ml-2 inline-flex items-center gap-1 font-semibold text-primary hover:underline">Xem tất cả<ArrowRight className="w-3.5 h-3.5" /></Link>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
