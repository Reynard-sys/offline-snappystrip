import { notFound } from "next/navigation";
import PrintJobPage from "@/components/physical-print/print-job-page";
import { canCurrentUserUsePhysicalPrint } from "@/lib/backend/physical-print-access";
import { isValidPhysicalPrintJobId } from "@/lib/physical-print/job-id";

export const dynamic = "force-dynamic";

export default async function Page({
    params,
}: {
    params: Promise<{ jobId: string }>;
}) {
    const { jobId } = await params;

    if (!isValidPhysicalPrintJobId(jobId)) {
        notFound();
    }

    const canUsePhysicalPrint = await canCurrentUserUsePhysicalPrint();

    if (!canUsePhysicalPrint) {
        notFound();
    }

    return <PrintJobPage jobId={jobId} />;
}
