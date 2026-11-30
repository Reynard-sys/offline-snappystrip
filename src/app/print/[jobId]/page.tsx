import { notFound } from "next/navigation";
import PrintJobPage from "@/components/physical-print/print-job-page";
import { canAccessPhysicalPrintJob } from "@/lib/backend/physical-print-access";

export const dynamic = "force-dynamic";

export default async function Page({
    params,
}: {
    params: Promise<{ jobId: string }>;
}) {
    const { jobId } = await params;

    if (!(await canAccessPhysicalPrintJob(jobId))) {
        notFound();
    }

    return <PrintJobPage jobId={jobId} />;
}
