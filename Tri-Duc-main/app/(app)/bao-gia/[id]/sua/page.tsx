import { PageHeader } from "@/components/PageHeader";
import { loadQuoteForm } from "../../load";
import { QuoteForm } from "../../QuoteForm";

export default async function EditQuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const props = await loadQuoteForm(id);
  return (
    <>
      <PageHeader title="Báo giá" subtitle={`Sửa báo giá ${props.quote?.code ?? ""}`} />
      <QuoteForm {...props} />
    </>
  );
}
