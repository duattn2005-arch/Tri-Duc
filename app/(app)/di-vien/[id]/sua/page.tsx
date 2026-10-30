import { PageHeader } from "@/components/PageHeader";
import { loadVisitForm } from "../../load";
import { VisitForm } from "../../VisitForm";

export default async function EditVisitPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const props = await loadVisitForm(id);

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <PageHeader
        title="Chỉnh sửa báo cáo đi viện"
        subtitle={`Mã báo cáo: ${props.visit?.code || id}`}
      />
      <VisitForm {...props} />
    </div>
  );
}

