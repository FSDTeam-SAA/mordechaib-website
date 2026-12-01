import { SupportRequestDetails } from "../_components/SupportRequestDetails";

export default function SupportRequestDetailsPage({
  params,
}: {
  params: { requestId: string };
}) {
  return <SupportRequestDetails key={params.requestId} requestId={params.requestId} />;
}
