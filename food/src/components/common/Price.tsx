import { discountPercent, formatPrice } from "@/lib/format";

export function Price({
  price,
  salePrice,
  size = "md",
}: {
  price: number;
  salePrice: number | null;
  size?: "sm" | "md" | "lg";
}) {
  const main = { sm: "text-base", md: "text-lg", lg: "text-3xl" }[size];
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <span className={`${main} font-bold ${salePrice ? "text-red-600" : ""}`}>{formatPrice(salePrice ?? price)}</span>
      {salePrice && (
        <>
          <span className="text-sm text-gray-400 line-through">{formatPrice(price)}</span>
          <span className="rounded bg-red-100 px-1.5 text-xs font-semibold text-red-700">-{discountPercent(price, salePrice)}%</span>
        </>
      )}
    </div>
  );
}
