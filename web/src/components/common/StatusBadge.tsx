import { orderStatusClass, orderStatusLabel } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${orderStatusClass[status]}`}>
      {orderStatusLabel[status]}
    </span>
  );
}
