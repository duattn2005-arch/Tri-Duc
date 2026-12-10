import Link from "@/components/Link";
import { redirect } from "next/navigation";
import {
  BadgeCheck,
  Banknote,
  Building2,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  FilePlus2,
  FileText,
  Hourglass,
  MapPinned,
  Send,
  TrendingUp,
} from "lucide-react";
import { MoreMenu } from "@/components/MoreMenu";
import { PageHeader } from "@/components/PageHeader";
import { Card, Empty, Pill, StatCard } from "@/components/ui";
import { canSell, getProfile } from "@/lib/auth";
import { dayKey, fmtDate, fmtDateTime } from "@/lib/format";
import {
  activityKindLabel,
  customerKindLabel,
  fmtVND,
  quoteActionLabel,
  quoteStatusLabel,
  quoteStatusStyle,
  type CustomerKind,
  type QuoteStatus,
} from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { addMonth } from "../_dash/data";
import { QuoteChart } from "./Chart";

type Q = {
  id: string;
  code: string;
  subject: string;
  status: QuoteStatus;
  total: number;
  issue_date: string;
  customers: { name: string } | null;
};
type Feed = { at: string; who: string | null; text: string; sub: string };
type UpcomingVisit = {
  id: string;
  code: string;
  next_step: string | null;
  next_date: string;
  customers: { name: string } | null;
};

export default async function SalesOverviewPage() {
  const profile = await getProfile();
  if (!canSell(profile.role)) redirect("/");
  const supabase = await createClient();

  const today = dayKey(new Date());
  const month = today.slice(0, 7);

  // RLS: nhân viên KD chỉ thấy báo giá/cơ hội/đi viện của mình; trưởng bộ phận + admin thấy toàn bộ
  const [
    { data: q },
    { data: c },
    { data: a },
    { data: h },
    { count: monthVisitsCount },
    { data: upcomingVisits },
  ] = await Promise.all([
    supabase
      .from("quotations")
      .select("id, code, subject, status, total, issue_date, customers(name)")
      .order("issue_date", { ascending: false })
      .limit(3000),
    supabase
      .from("customers")
      .select("id, code, name, kind, created_at")
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("sales_activities")
      .select("id, kind, content, at, customers(name), author:profiles!created_by(full_name)")
      .order("at", { ascending: false })
      .limit(8),
    supabase
      .from("quotation_approval_history")
      .select("id, action, note, at, quotations(code, subject), actor:profiles!actor_id(full_name)")
      .order("at", { ascending: false })
      .limit(8),
    supabase
      .from("sales_visits")
      .select("id", { count: "exact", head: true })
      .gte("visited_at", `${month}-01T00:00:00`),
    supabase
      .from("sales_visits")
      .select("id, code, next_step, next_date, customers(name)")
      .gte("next_date", today)
      .order("next_date", { ascending: true })
      .limit(6),
  ]);

  const quotes = (q ?? []) as unknown as Q[];
  const live = quotes.filter((x) => x.status !== "cancelled");
  const n = (s: QuoteStatus) => quotes.filter((x) => x.status === s).length;
  const reached = n("sent") + n("accepted") + n("declined");
  const rate = reached ? Math.round((n("accepted") / reached) * 100) : null;
  const value = live.reduce((s, x) => s + Number(x.total), 0);
  const acceptedValue = quotes
    .filter((x) => x.status === "accepted")
    .reduce((s, x) => s + Number(x.total), 0);

  const months = Array.from({ length: 6 }, (_, i) => {
    const m = addMonth(month, i - 5);
    const inM = live.filter((x) => x.issue_date.startsWith(m));
    return {
      label: `T${+m.slice(5)}/${m.slice(2, 4)}`,
      count: inM.length,
      value: inM.reduce((s, x) => s + Number(x.total), 0),
      accepted: inM.filter((x) => x.status === "accepted").length,
    };
  });

  type A = {
    id: string;
    kind: string;
    content: string;
    at: string;
    customers: { name: string } | null;
    author: { full_name: string } | null;
  };
  type H = {
    id: string;
    action: string;
    note: string | null;
    at: string;
    quotations: { code: string; subject: string } | null;
    actor: { full_name: string } | null;
  };

  const feed: Feed[] = [
    ...((a ?? []) as unknown as A[]).map((x) => ({
      at: x.at,
      who: x.author?.full_name ?? null,
      text: `${activityKindLabel[x.kind] ?? x.kind}: ${x.content}`,
      sub: x.customers?.name ?? "",
    })),
    ...((h ?? []) as unknown as H[]).map((x) => ({
      at: x.at,
      who: x.actor?.full_name ?? null,
      text: `${quoteActionLabel[x.action] ?? x.action}${x.note ? `: ${x.note}` : ""}`,
      sub: x.quotations ? `${x.quotations.code} · ${x.quotations.subject}` : "",
    })),
  ]
    .sort((x, y) => y.at.localeCompare(x.at))
    .slice(0, 8);

  const upcoming = (upcomingVisits ?? []) as unknown as UpcomingVisit[];

  return (
    <>
      <PageHeader
        title="Tổng quan kinh doanh"
        subtitle={
          profile.role === "sales"
            ? "Số liệu báo giá và đi viện do bạn phụ trách"
            : "Số liệu toàn bộ phận kinh doanh"
        }
        actions={
          <div className="flex items-center gap-2">
            <Link href="/di-vien/moi" className="btn-outline text-primary border-primary/30 hover:bg-primary-soft">
              <MapPinned className="w-4 h-4" />
              <span>Đi viện</span>
            </Link>
            <Link href="/bao-gia/moi" className="btn-primary">
              <FilePlus2 className="w-4 h-4" />
              <span>Tạo báo giá</span>
            </Link>
            <MoreMenu label="Mục khác">
              <Link href="/bao-cao-kinh-doanh" className="btn-outline justify-start">Báo cáo kinh doanh</Link>
              <Link href="/ke-hoach-cong-tac" className="btn-outline justify-start">Kế hoạch công tác</Link>
              <Link href="/du-an" className="btn-outline justify-start">Dự án</Link>
              <Link href="/bang-thuong" className="btn-outline justify-start">Bảng thưởng tháng</Link>
              {profile.role === "admin" && <Link href="/cai-dat-bao-gia" className="btn-outline justify-start">Cài đặt báo giá</Link>}
            </MoreMenu>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 mb-4">
        <StatCard label="Tổng số báo giá" value={quotes.length} icon={FileText} href="/bao-gia" />
        <StatCard label="Chờ duyệt" value={n("pending")} icon={Hourglass} tone="text-amber-700" href="/bao-gia?trang_thai=pending" />
        <StatCard label="Đã gửi khách" value={n("sent")} icon={Send} tone="text-violet-700" href="/bao-gia?trang_thai=sent" />
        <StatCard label="Khách chấp nhận" value={n("accepted")} icon={BadgeCheck} tone="text-emerald-700" href="/bao-gia?trang_thai=accepted" />
        <StatCard
          label={`Đi viện T${+month.slice(5)}`}
          value={monthVisitsCount ?? 0}
          icon={MapPinned}
          tone="text-primary"
          href="/di-vien"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 flex flex-col gap-4 min-w-0">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <div className="card p-4">
              <p className="text-[13px] text-muted flex items-center gap-1.5">
                <Banknote className="w-4 h-4 text-primary" />
                Tổng giá trị báo giá
              </p>
              <p className="text-xl font-bold tabular-nums mt-1.5">{fmtVND(value)}</p>
              <p className="text-xs text-subtle mt-0.5">Không tính báo giá đã hủy</p>
            </div>
            <div className="card p-4">
              <p className="text-[13px] text-muted flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4 text-emerald-700" />
                Giá trị được chấp nhận
              </p>
              <p className="text-xl font-bold tabular-nums mt-1.5">{fmtVND(acceptedValue)}</p>
              <p className="text-xs text-subtle mt-0.5">Chưa phải doanh thu đã xuất hóa đơn</p>
            </div>
            <div className="card p-4">
              <p className="text-[13px] text-muted flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-primary" />
                Tỷ lệ chuyển đổi
              </p>
              <p className="text-xl font-bold tabular-nums mt-1.5">
                {rate == null ? "Chưa có" : `${rate}%`}
              </p>
              <p className="text-xs text-subtle mt-0.5">Chấp nhận / báo giá đã gửi khách</p>
            </div>
          </div>

          <Card title="Báo giá theo tháng">
            <QuoteChart months={months} />
          </Card>

          <Card
            title="Báo giá gần đây"
            action={
              <Link href="/bao-gia" className="text-[13px] font-semibold text-primary hover:underline">
                Xem tất cả
              </Link>
            }
          >
            {!quotes.length ? (
              <Empty bare icon={FileText}>
                Chưa có báo giá nào
              </Empty>
            ) : (
              <ul className="divide-y divide-line -my-1">
                {quotes.slice(0, 6).map((x) => (
                  <li key={x.id}>
                    <Link
                      href={`/bao-gia/${x.id}`}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 hover:text-primary sm:grid sm:grid-cols-[9.5rem_minmax(0,1fr)_8.5rem_9.5rem]"
                    >
                      <span className="font-mono text-[13px] font-semibold text-primary whitespace-nowrap">
                        {x.code}
                      </span>
                      <span className="min-w-0 flex-1 text-sm">
                        <span className="font-medium">{x.subject}</span>
                        {x.customers && (
                          <span className="block text-xs text-muted">
                            {x.customers.name} · {fmtDate(x.issue_date)}
                          </span>
                        )}
                      </span>
                      <span className="text-sm font-semibold tabular-nums sm:text-right">{fmtVND(x.total)}</span>
                      <span className="sm:justify-self-start">
                      <Pill className={quoteStatusStyle[x.status]}>{quoteStatusLabel[x.status]}</Pill></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="lg:col-span-4 flex flex-col gap-4 min-w-0">
          {/* Khối Hẹn sắp tới sau khi đi viện */}
          <Card
            title="Hẹn sắp tới (Sau đi viện)"
            icon={CalendarClock}
            action={
              <Link href="/di-vien" className="text-[13px] font-semibold text-primary hover:underline">
                Xem tất cả
              </Link>
            }
          >
            {!upcoming.length ? (
              <Empty bare icon={CalendarClock}>
                Không có lịch hẹn sắp tới
              </Empty>
            ) : (
              <ul className="divide-y divide-line -my-1">
                {upcoming.map((u) => (
                  <li key={u.id}>
                    <Link href={`/di-vien/${u.id}`} className="block py-2.5 group">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-primary">{u.customers?.name ?? "Viện"}</span>
                        <span className="tabular-nums text-muted font-medium">{fmtDate(u.next_date)}</span>
                      </div>
                      <p className="text-sm text-fg group-hover:text-primary truncate mt-0.5">
                        {u.next_step || "Hẹn trao đổi tiếp theo"}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            title="Khách hàng gần đây"
            action={
              <Link href="/khach-hang" className="text-[13px] font-semibold text-primary hover:underline">
                Xem tất cả
              </Link>
            }
          >
            {!c?.length ? (
              <Empty bare icon={Building2}>
                Chưa có khách hàng
              </Empty>
            ) : (
              <ul className="divide-y divide-line -my-1">
                {c.map((x) => (
                  <li key={x.id}>
                    <Link href={`/khach-hang/${x.id}`} className="flex items-center gap-3 py-2.5 hover:text-primary">
                      <span className="w-9 h-9 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                        <Building2 className="w-[18px] h-[18px]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold leading-snug">{x.name}</span>
                        <span className="block text-xs text-muted">
                          {x.code} · {customerKindLabel[x.kind as CustomerKind] ?? x.kind}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Hoạt động kinh doanh">
            {!feed.length ? (
              <Empty bare>Chưa có hoạt động</Empty>
            ) : (
              <ol className="space-y-3">
                {feed.map((f, i) => (
                  <li key={i} className="text-sm leading-snug">
                    <p className="font-medium">{f.text}</p>
                    <p className="text-xs text-muted">
                      {[f.sub, f.who, fmtDateTime(f.at)].filter(Boolean).join(" · ")}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
