import { http } from "./http";
import type { CreateSettlementInput, SettleAllForContactInput } from "@/lib/validations/settlements";

export const settlementsApi = {
    create: (data: CreateSettlementInput) =>
        http.post("/settlements", data).then((res) => res.data),

    remove: (id: string) =>
        http.delete(`/settlements/${id}`).then((res) => res.data),

    settleAll: (data: SettleAllForContactInput) =>
        http.post("/settlements/settle-all", data).then((res) => res.data),
};
