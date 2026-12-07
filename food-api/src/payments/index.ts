import type { PaymentMethod } from "../lib/prisma";
import { pocket } from "./pocket";
import { qpay } from "./qpay";
import { storepay } from "./storepay";
import type { PaymentProvider } from "./types";

export const providers: PaymentProvider[] = [qpay, storepay, pocket];

export const providerByKey = (key: string) => providers.find((p) => p.key === key);
export const providerByMethod = (method: PaymentMethod) => providers.find((p) => p.method === method)!;

export * from "./types";
