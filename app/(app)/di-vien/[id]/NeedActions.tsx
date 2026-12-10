"use client";

import { useTransition } from "react";
import Link from "@/components/Link";
import { ArrowRight, Check, FileText, Loader2, Sparkles, Wrench } from "lucide-react";
import { toast } from "@/components/Toaster";
import { convertNeedToOpportunity, convertNeedToRepair } from "../actions";

export function NeedActions({
  needId,
  customerId,
  convertedOpportunityId,
  convertedTicketId,
}: {
  needId: string;
  customerId: string;
  convertedOpportunityId: string | null;
  convertedTicketId: string | null;
}) {
  const [pending, start] = useTransition();

  const handleCreateOpp = () => {
    start(async () => {
      const res = await convertNeedToOpportunity(needId);
      if (res.error) toast(res.error, true);
      else toast("Đã chuyển thành cơ hội kinh doanh!");
    });
  };

  const handleRequestRepair = () => {
    start(async () => {
      const res = await convertNeedToRepair(needId);
      if (res.error) toast(res.error, true);
      else toast("Đã gửi yêu cầu sửa chữa cho kỹ thuật!");
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line/60">
      {convertedOpportunityId ? (
        <Link
          href={`/co-hoi/${convertedOpportunityId}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Đã tạo cơ hội</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={handleCreateOpp}
          className="btn-outline text-xs py-1 px-2.5 flex items-center gap-1 hover:border-primary hover:text-primary"
        >
          {pending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3 text-amber-500" />}
          <span>Tạo cơ hội</span>
        </button>
      )}

      {convertedTicketId ? (
        <Link
          href={`/phieu/${convertedTicketId}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Đã tạo phiếu sửa chữa</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={handleRequestRepair}
          className="btn-outline text-xs py-1 px-2.5 flex items-center gap-1 hover:border-primary hover:text-primary"
        >
          {pending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wrench className="w-3 h-3 text-primary" />}
          <span>Yêu cầu sửa chữa</span>
        </button>
      )}

      <Link
        href={`/bao-gia/moi?khach=${customerId}${convertedOpportunityId ? `&co_hoi=${convertedOpportunityId}` : ""}`}
        className="btn-outline text-xs py-1 px-2.5 flex items-center gap-1 hover:border-primary hover:text-primary ml-auto"
      >
        <FileText className="w-3 h-3" />
        <span>Lập báo giá</span>
      </Link>
    </div>
  );
}
