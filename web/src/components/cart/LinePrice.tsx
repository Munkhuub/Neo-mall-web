import { formatPrice } from "@/lib/format";
import type { Quote } from "@/lib/types";
import { lineTotal } from "@/lib/use-quote";
import type { CartItem } from "@/stores/cart";

export function LinePrice({ item, quote }: { item: CartItem; quote: Quote | null }) {
  const { total, full, percent } = lineTotal(quote, item);
  return (
    <span className="block text-right">
      {percent > 0 && (
        <span className="block text-xs text-gray-500">
          <span className="text-green-700">Хамт авсан −{percent}%</span> <s>{formatPrice(full)}</s>
        </span>
      )}
      <span className="font-semibold">{formatPrice(total)}</span>
    </span>
  );
}

export function DiscountRow({ discount }: { discount: number }) {
  if (discount <= 0) return null;
  return (
    <div className="flex justify-between text-sm text-green-700">
      <span>Хамт авсан хөнгөлөлт</span>
      <span>−{formatPrice(discount)}</span>
    </div>
  );
}
