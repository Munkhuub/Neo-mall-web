import { Check } from "lucide-react";
import { orderStatusFlow, orderStatusLabel } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

export function StatusTimeline({ status }: { status: OrderStatus }) {
  if (status === "CANCELED") return null;
  const current = orderStatusFlow.indexOf(status);
  return (
    <ol className="flex w-full items-start">
      {orderStatusFlow.map((s, i) => (
        <li key={s} className="relative flex flex-1 flex-col items-center text-center">
          {i > 0 && <span className={`absolute right-1/2 top-3.5 h-0.5 w-full ${i <= current ? "bg-primary" : "bg-gray-200"}`} />}
          <span className={`relative z-10 grid size-7 place-items-center rounded-full text-xs font-semibold ${i <= current ? "bg-primary text-primary-foreground" : "bg-gray-200 text-gray-500"}`}>
            {i < current ? <Check className="size-4" /> : i + 1}
          </span>
          <span className={`mt-2 px-1 text-[11px] leading-tight sm:text-xs ${i === current ? "font-semibold" : "text-gray-500"}`}>{orderStatusLabel[s]}</span>
        </li>
      ))}
    </ol>
  );
}
