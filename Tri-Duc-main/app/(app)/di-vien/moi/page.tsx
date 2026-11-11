import { PageHeader } from "@/components/PageHeader";
import { loadVisitForm } from "../load";
import { VisitForm } from "../VisitForm";

export default async function NewVisitPage({
  searchParams,
}: {
  searchParams: Promise<{ khach?: string; co_hoi?: string }>;
}) {
  const { khach, co_hoi } = await searchParams;
  const props = await loadVisitForm(null, khach, co_hoi);

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <PageHeader
        title="Đi viện"
        subtitle="Lập báo cáo thăm khám khách hàng / cơ sở y tế"
      />
      <VisitForm {...props} />
    </div>
  );
}

