import { getDb } from "@/db/client";
import { requireSession } from "@/lib/services/auth/require-session";
import { settleAllForContact } from "@/lib/services/settlement";
import { apiHandler } from "@/lib/utils/api-handler";
import { ok } from "@/lib/utils/api-response";
import { validateRequest } from "@/lib/utils/validate-request";
import { settleAllForContactSchema } from "@/lib/validations/settlements";

export async function POST(request: Request) {
    return apiHandler(async () => {
        const session = await requireSession();
        const input = await validateRequest(request, settleAllForContactSchema);
        const result = await settleAllForContact({
            db: getDb(),
            userId: session.user.id,
            input,
        });
        return ok(result);
    });
}
