"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, use, useCallback, useEffect, useState } from "react";
import { CheckCircle2, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/common/StatusBadge";
import { PaymentPanel } from "@/components/order/PaymentPanel";
import { StatusTimeline } from "@/components/order/StatusTimeline";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatPrice, paymentMethodLabel, paymentStatusLabel } from "@/lib/format";
import type { Order, OrderStatus } from "@/lib/types";
import { useMounted } from "@/lib/use-mounted";
import { useAuthStore } from "@/stores/auth";
import { useGuestOrders } from "@/stores/guest-orders";

/** A guest has no order history: this link is how they get back, also on another device. */
function KeepLink({ orderId }: { orderId: string }) {
  const key = useGuestOrders((s) => s.keys[orderId]);
  if (!key) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/orders/${orderId}?key=${encodeURIComponent(key)}`);
      toast.success("Холбоос хуулагдлаа");
    } catch {
      toast.error("Хуулж чадсангүй");
    }
  };
  return (
    <section className="flex flex-wrap items-center gap-3 rounded-xl border bg-white p-4 text-sm">
      <p className="min-w-0 flex-1 basis-60 text-gray-600">Та бүртгэлгүй захиалсан тул захиалгаа дараа харахын тулд холбоосыг хадгалаарай. Холбоостой хүн бүр захиалгыг харах боломжтой.</p>
      <button type="button" onClick={copy} className="flex items-center gap-2 rounded-lg border px-4 py-2 font-medium hover:border-primary"><Copy className="size-4" /> Холбоос хуулах</button>
    </section>
  );
}

function OrderView({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .get<Order>(`/order/${orderId}`)
      .then(({ data }) => setOrder(data))
      .catch((e) => setError(errorMessage(e, "Захиалга олдсонгүй")));
  }, [orderId]);

  useEffect(load, [load]);

  const onStatusChange = useCallback(
    (status: OrderStatus) => {
      if (status === "PAID") toast.success("Төлбөр амжилттай төлөгдлөө!");
      load();
    },
    [load],
  );

  const cancel = async () => {
    if (!confirm("Захиалгаа цуцлах уу?")) return;
    try {
      const { data } = await api.patch(`/order/${orderId}`, { status: "CANCELED" });
      setOrder(data.order);
      toast.success("Захиалга цуцлагдлаа");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  if (error) {
    return (
      <div className="space-y-3 py-16 text-center">
        <p className="text-red-600">{error}</p>
        <Link href={`/signin?next=${encodeURIComponent(`/orders/${orderId}`)}`} className="font-medium text-primary-ink underline">Нэвтрэх</Link>
      </div>
    );
  }
  if (!order) return <Loader2 className="mx-auto size-6 animate-spin text-gray-400" />;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        {!order.userId && <KeepLink orderId={order.id} />}
        <section className="rounded-xl border bg-white p-5">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold">Захиалга #{order.orderNumber}</h1>
              <p className="text-sm text-gray-500">{formatDate(order.createdAt)}</p>
            </div>
            <StatusBadge status={order.status} />
          </div>
          <StatusTimeline status={order.status} />
          {order.status === "PAID" && (
            <p className="mt-5 flex items-center gap-2 rounded-lg bg-green-50 p-3 text-sm text-green-800">
              <CheckCircle2 className="size-5" /> Төлбөр төлөгдлөө. {(order.userId || order.contactEmail) && "Баталгаажуулах имэйл илгээлээ."}
            </p>
          )}
          {order.status === "CANCELED" && (
            <p className="mt-2 rounded-lg bg-gray-100 p-3 text-sm text-gray-700">
              Захиалга {order.canceledAt ? formatDate(order.canceledAt) : ""} цуцлагдсан.
            </p>
          )}
        </section>

        {order.status === "PENDING_PAYMENT" && (
          <section className="rounded-xl border bg-white p-5">
            <h2 className="mb-4 font-semibold">Төлбөр төлөх</h2>
            <PaymentPanel order={order} onStatusChange={onStatusChange} />
            <button onClick={cancel} className="mt-6 text-sm text-red-600 hover:underline">
              Захиалга цуцлах
            </button>
          </section>
        )}

        <section className="rounded-xl border bg-white p-5">
          <h2 className="mb-3 font-semibold">Бараа</h2>
          <ul className="divide-y">
            {order.items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-3 text-sm">
                <div className="relative size-14 shrink-0 rounded bg-gray-50">
                  {i.image && <Image src={i.image} alt="" fill sizes="56px" className="object-contain p-1" />}
                </div>
                <span className="flex-1">
                  {i.name} × {i.quantity}
                  {i.discountPercent > 0 && <span className="block text-xs text-green-700">Хамт авсан −{i.discountPercent}%</span>}
                </span>
                <span className="font-medium">{formatPrice(i.price * i.quantity)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <aside className="h-fit space-y-4 rounded-xl border bg-white p-5 text-sm">
        <div>
          <h3 className="font-semibold">Хүргэлт</h3>
          <p className="mt-1 text-gray-600">{order.deliveryType === "PICKUP" ? "Дэлгүүрээс очиж авна" : order.deliveryAddress}</p>
          <p className="text-gray-600">Утас: {order.phoneNumber}</p>
        </div>
        <dl className="space-y-2 border-t pt-4">
          <div className="flex justify-between"><dt>Барааны үнэ</dt><dd>{formatPrice(order.totalPrice - order.deliveryFee)}</dd></div>
          <div className="flex justify-between"><dt>Хүргэлт</dt><dd>{order.deliveryFee ? formatPrice(order.deliveryFee) : "Үнэгүй"}</dd></div>
          <div className="flex justify-between border-t pt-2 text-base font-bold"><dt>Нийт</dt><dd>{formatPrice(order.totalPrice)}</dd></div>
        </dl>
        {order.payments.length > 0 && (
          <div className="border-t pt-4">
            <h3 className="mb-2 font-semibold">Төлбөрийн түүх</h3>
            <ul className="space-y-1 text-gray-600">
              {order.payments.map((p) => (
                <li key={p.id} className="flex justify-between">
                  <span>{paymentMethodLabel[p.method]}</span>
                  <span>{paymentStatusLabel[p.status]}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {order.userId && (
          <Link href="/account/orders" className="block text-center text-primary-ink hover:underline">
            Бүх захиалга
          </Link>
        )}
      </aside>
    </div>
  );
}

/** Opens the order once the session is restored and, for a guest's link, its key is stored. */
function OrderGate({ orderId }: { orderId: string }) {
  const status = useAuthStore((s) => s.status);
  const mounted = useMounted();
  const linkKey = useSearchParams().get("key");
  const stored = useGuestOrders((s) => s.keys[orderId]);
  const save = useGuestOrders((s) => s.save);

  useEffect(() => {
    if (!linkKey) return;
    save(orderId, linkKey);
    // Out of the address bar, so it isn't shared by accident with a screenshot or a copied URL.
    window.history.replaceState(null, "", `/orders/${orderId}`);
  }, [linkKey, orderId, save]);

  if (!mounted || status === "loading" || (linkKey && stored !== linkKey)) return <Loader2 className="mx-auto mt-20 size-6 animate-spin text-gray-400" />;
  return <OrderView orderId={orderId} />;
}

export default function OrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = use(params);
  return (
    <Suspense>
      <OrderGate orderId={orderId} />
    </Suspense>
  );
}
