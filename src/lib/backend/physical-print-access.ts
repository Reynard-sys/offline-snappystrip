import "server-only";

import {
    getOfflineOperatorUser,
    hasOfflineOperatorRole,
} from "@/lib/offline-operator";
import { isValidPhysicalPrintJobId } from "@/lib/physical-print/job-id";

export async function canCurrentUserUsePhysicalPrint() {
    const operator = getOfflineOperatorUser();

    if (!operator) return false;

    return hasOfflineOperatorRole("print_operator");
}

export async function canAccessPhysicalPrintJob(jobId: string) {
    if (!isValidPhysicalPrintJobId(jobId)) {
        return false;
    }

    return canCurrentUserUsePhysicalPrint();
}
