import { getDb } from "@/db/client";
import { requireSession } from "@/lib/services/auth/require-session";
import { deleteSettlement } from "@/lib/services/settlement";
import { apiHandler } from "@/lib/utils/api-handler";
import { ok } from "@/lib/utils/api-response";

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    return apiHandler(async () => {
        const { id } = await params;
        const session = await requireSession();
        const result = await deleteSettlement({
            db: getDb(),
            userId: session.user.id,
            settlementId: id,
        });
        return ok(result);
    });
}
