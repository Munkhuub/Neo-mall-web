"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Loader2, RefreshCw, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import { formatPrice, paymentMethodLabel } from "@/lib/format";
import type { Order, OrderStatus, PaymentOption, PublicPayment } from "@/lib/types";

type PaymentState = { status: OrderStatus; expiresAt: string; payments: PublicPayment[] };

function Countdown({ until }: { until: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const ms = Math.max(0, new Date(until).getTime() - now);
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return (
    <span className="font-mono font-semibold tabular-nums">
      {m}:{String(s).padStart(2, "0")}
    </span>
  );
}

/**
 * Shows the open invoice / loan request and polls until the order is paid. Polling reads the
 * order's state; for QPay the API does not ask QPay on each poll (QPay forbids it) but waits for
 * its callback, so "Төлбөр шалгах" lets the customer ask once.
 */
export function PaymentPanel({ order, onStatusChange }: { order: Order; onStatusChange: (status: OrderStatus) => void }) {
  const [state, setState] = useState<PaymentState | null>(null);
  const [methods, setMethods] = useState<PaymentOption[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        const { data } = await api.get<PaymentState>(`/payment/check/${order.id}`);
        if (!alive) return;
        setState(data);
        if (data.status !== "PENDING_PAYMENT") onStatusChange(data.status);
      } catch {
        // keep polling
      }
    };
    poll();
    const timer = setInterval(poll, 4000);
    api.get<{ methods: PaymentOption[] }>("/payment/methods").then(({ data }) => setMethods(data.methods)).catch(() => {});
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [order.id, onStatusChange]);

  const startPayment = async (key: string) => {
    setBusy(key);
    try {
      await api.post(`/payment/${key}/${order.id}`, { phoneNumber: order.phoneNumber });
      const { data } = await api.get<PaymentState>(`/payment/check/${order.id}`);
      setState(data);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const checkNow = async () => {
    setChecking(true);
    try {
      const { data } = await api.get<PaymentState>(`/payment/check/${order.id}`, { params: { manual: 1 } });
      setState(data);
      if (data.status !== "PENDING_PAYMENT") onStatusChange(data.status);
      else toast.info("Төлбөр хараахан орж ирээгүй байна. Төлсний дараа хэдэн секунд хүлээгээд дахин шалгана уу.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      // A short pause between checks; the API also allows one QPay check per 30 seconds.
      setTimeout(() => setChecking(false), 5000);
    }
  };

  if (!state) return <Loader2 className="mx-auto size-6 animate-spin text-gray-400" />;
  const open = state.payments.find((p) => p.status === "PENDING");
  const failed = state.payments[0]?.status === "FAILED";
  const usable = methods.filter((m) => order.totalPrice >= m.min && order.totalPrice <= m.max);
  // Methods to offer besides the one already showing a QR / link.
  const others = usable.filter((m) => m.method !== open?.method);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
        <span>
          Төлөх дүн: <b>{formatPrice(order.totalPrice)}</b>
        </span>
        <span>
          Төлбөр хүлээх хугацаа: <Countdown until={state.expiresAt} />
        </span>
      </div>

      {failed && !open && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {paymentMethodLabel[state.payments[0].method]} төлбөр амжилтгүй боллоо. Өөр төлбөрийн хэрэгсэл сонгоно уу.
        </p>
      )}

      {open && (
        <div className="rounded-xl border p-4">
          <h3 className="mb-3 font-semibold">{paymentMethodLabel[open.method]}</h3>
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            {open.qrImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`data:image/png;base64,${open.qrImage}`} alt="Төлбөрийн QR код" className="size-52 rounded-lg border" />
            ) : open.qrText ? (
              <QRCodeSVG value={open.qrText} size={208} className="rounded-lg border p-2" />
            ) : null}
            <div className="flex-1 space-y-3 text-sm">
              {open.instructions && <p>{open.instructions}</p>}
              {open.qrImage && <p>Банкны аппликейшнаараа QR кодыг уншуулна уу. Утсаар бол доорх банкаа сонгоно уу.</p>}
              {open.deeplink && (
                <a href={open.deeplink} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground">
                  <Smartphone className="size-4" /> Аппаар нээх
                </a>
              )}
              <p className="flex items-center gap-2 text-gray-500">
                <Loader2 className="size-4 animate-spin" /> Төлбөр хүлээж байна…
              </p>
              <button
                type="button"
                onClick={checkNow}
                disabled={checking}
                className="inline-flex items-center gap-2 rounded-lg border bg-white px-4 py-2 font-medium hover:border-primary disabled:opacity-50"
              >
                {checking ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} Төлбөр шалгах
              </button>
            </div>
          </div>
          {!!open.urls?.length && (
            <div className="mt-4 grid grid-cols-3 gap-2 sm:hidden">
              {open.urls.map((u) => (
                <a key={u.name + u.link} href={u.link} className="flex flex-col items-center gap-1 rounded-lg border p-2 text-center text-[11px]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {u.logo && <img src={u.logo} alt="" className="size-8 rounded" />}
                  {u.description ?? u.name}
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {others.length > 0 && (
        <div>
          <p className="mb-2 text-sm text-gray-600">{open ? "Өөр хэрэгслээр төлөх:" : "Төлбөрийн хэрэгсэл сонгох:"}</p>
          <div className="flex flex-wrap gap-2">
            {others.map((m) => (
              <button key={m.key} onClick={() => startPayment(m.key)} disabled={!!busy} className="flex items-center gap-2 rounded-lg border bg-white px-4 py-2 text-sm font-medium hover:border-primary disabled:opacity-50">
                {busy === m.key && <Loader2 className="size-4 animate-spin" />} {m.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
