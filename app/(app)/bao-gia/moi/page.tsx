import { PageHeader } from "@/components/PageHeader";
import { loadQuoteForm } from "../load";
import { QuoteForm } from "../QuoteForm";

export default async function NewQuotePage({ searchParams }: { searchParams: Promise<{ khach?: string; co_hoi?: string }> }) {
  const { khach, co_hoi } = await searchParams;
  const props = await loadQuoteForm(null, khach, co_hoi);
  return (
    <>
      <PageHeader title="Báo giá" subtitle="Lập báo giá mới" />
      <QuoteForm {...props} />
    </>
  );
}
