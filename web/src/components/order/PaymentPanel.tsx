"use client";

import { useCallback, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Clock, Loader2, Phone, QrCode, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import { formatPrice, paymentMethodLabel } from "@/lib/format";
import { isLoan, isSplit, smallestPayment } from "@/lib/installment";
import { SITE } from "@/lib/site";
import type { Order, OrderStatus, PaymentOption, PublicPayment } from "@/lib/types";

type PaymentState = { status: OrderStatus; expiresAt: string; payments: PublicPayment[] };

/** Time left to pay: h:mm:ss over an hour, red in the last five minutes, then "expired". */
function Countdown({ until }: { until: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const ms = new Date(until).getTime() - now;
  if (ms <= 0) return <span className="font-semibold text-red-700">Хугацаа дууссан</span>;
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <span className={`font-mono font-semibold tabular-nums ${ms < 5 * 60_000 ? "text-red-700" : ""}`}>
      {h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`}
    </span>
  );
}

function PaymentQr({ payment }: { payment: PublicPayment }) {
  if (payment.qrImage) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`data:image/png;base64,${payment.qrImage}`} alt="Төлбөрийн QR код" className="size-52 rounded-lg border" />;
  }
  if (payment.qrText) return <QRCodeSVG value={payment.qrText} size={208} className="rounded-lg border p-2" />;
  return null;
}

/** Bank apps from QPay's invoice: on a phone the customer taps their bank instead of scanning. */
function BankApps({ payment }: { payment: PublicPayment }) {
  if (!payment.urls?.length) {
    return payment.shortUrl && safeAppLink(payment.shortUrl) ? (
      <a href={payment.shortUrl} className="block rounded-lg bg-primary px-4 py-3 text-center font-medium text-primary-foreground">
        Банкны аппаар төлөх
      </a>
    ) : null;
  }
  return (
    <div className="grid grid-cols-3 gap-2 min-[420px]:grid-cols-4">
      {payment.urls.filter((u) => safeAppLink(u.link)).map((u) => (
        <a
          key={u.name + u.link}
          href={u.link}
          className="flex flex-col items-center gap-1 rounded-lg border bg-white p-2 text-center text-[11px] leading-tight active:border-primary"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {u.logo && <img src={u.logo} alt="" className="size-10 rounded-lg" />}
          {u.description ?? u.name}
        </a>
      ))}
    </div>
  );
}

/** Bank links come from the payment provider: allow https and app schemes (khanbank://…), never script URLs. */
const safeAppLink = (link: string) =>
  /^[a-z][a-z0-9+.-]*:/i.test(link) && !/^\s*(javascript|data|vbscript|file):/i.test(link);

const methodHint = (m: PaymentOption, total: number) => {
  const each = smallestPayment(m, total);
  const what = isLoan(m) ? `${m.label} аппаар` : isSplit(m) ? "Хуваан төлөх" : "Бүх банкны апп, QR";
  return each ? `${what} · 1 удаад ${formatPrice(each)}-өөс` : what;
};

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
  const [showQr, setShowQr] = useState(false);

  const poll = useCallback(async () => {
    try {
      const { data } = await api.get<PaymentState>(`/payment/check/${order.id}`);
      setState(data);
      if (data.status !== "PENDING_PAYMENT") onStatusChange(data.status);
    } catch {
      // keep polling
    }
  }, [order.id, onStatusChange]);

  useEffect(() => {
    // Polling is a subscription to the server: start with one check right away.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    poll();
    const timer = setInterval(poll, 4000);
    // Coming back from the bank app: show the result at once instead of on the next tick.
    const onVisible = () => {
      if (document.visibilityState === "visible") poll();
    };
    document.addEventListener("visibilitychange", onVisible);
    api.get<{ methods: PaymentOption[] }>("/payment/methods").then(({ data }) => setMethods(data.methods)).catch(() => {});
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [poll]);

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
  const fits = (m: PaymentOption) => order.totalPrice >= m.min && order.totalPrice <= m.max;
  // Methods to offer besides the one already showing a QR / link; ones outside their amount range say why.
  // Credit (Pocket Zero) is listed apart: Storepay's logo guide keeps it away from lenders.
  const others = methods.filter((m) => m.method !== open?.method);
  const groups = [others.filter((m) => !isLoan(m)), others.filter(isLoan)].filter((g) => g.length > 0);

  return (
    <div className="space-y-5">
      <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            Төлөх дүн: <b className="text-base">{formatPrice(order.totalPrice)}</b>
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-4" /> Үлдсэн хугацаа: <Countdown until={state.expiresAt} />
          </span>
        </div>
        <p className="mt-1 text-xs">Хугацаандаа төлөгдөөгүй захиалга автоматаар цуцлагдаж, бараа нөөцөд буцна.</p>
      </div>

      {failed && !open && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {paymentMethodLabel[state.payments[0].method]} төлбөр үүсгэж чадсангүй. Дахин оролдох эсвэл өөр хэрэгсэл сонгоно уу.
          {state.payments[0].notice && <span className="mt-1 block font-medium">{state.payments[0].notice}</span>}
        </p>
      )}

      {open && (
        <div className="rounded-xl border p-4">
          <h3 className="mb-3 font-semibold">{paymentMethodLabel[open.method]}</h3>

          {/* Phone: tap the bank app; the QR is only for paying from another device. */}
          {(open.urls?.length || open.shortUrl) && (
            <div className="space-y-3 sm:hidden">
              <p className="text-sm">Банкаа сонгоход апп нь нээгдэж, төлбөр бэлэн болно.</p>
              <BankApps payment={open} />
              {(open.qrImage || open.qrText) && (
                <button type="button" onClick={() => setShowQr((v) => !v)} className="inline-flex items-center gap-2 text-sm text-primary-ink underline">
                  <QrCode className="size-4" /> {showQr ? "QR кодыг нуух" : "Өөр утсаар уншуулах бол QR код харах"}
                </button>
              )}
              {showQr && (
                <div className="flex justify-center">
                  <PaymentQr payment={open} />
                </div>
              )}
            </div>
          )}

          <div className={`flex-col items-center gap-5 sm:flex sm:flex-row sm:items-start ${open.urls?.length || open.shortUrl ? "hidden" : "flex"}`}>
            <PaymentQr payment={open} />
            <div className="flex-1 space-y-3 text-sm">
              {open.instructions && <p>{open.instructions}</p>}
              {open.method === "QPAY" && (open.qrImage || open.qrText) && (
                <ol className="list-decimal space-y-1 pl-5">
                  <li>Утсан дээрээ банкны аппаа нээнэ.</li>
                  <li>&quot;QR уншуулах&quot; хэсгээр энэ кодыг уншуулна.</li>
                  <li>Дүнг шалгаад төлбөрөө баталгаажуулна.</li>
                </ol>
              )}
              {open.deeplink && (
                <a href={open.deeplink} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground">
                  {open.method === "POCKET_ZERO" ? "Pocket апп нээх" : "Аппаар нээх"}
                </a>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-2 border-t pt-4 text-sm">
            <p className="flex items-center gap-2 text-gray-600">
              <Loader2 className="size-4 animate-spin" /> Төлбөр хүлээж байна. Төлсний дараа энэ хуудас өөрөө шинэчлэгдэнэ.
            </p>
            <button
              type="button"
              onClick={checkNow}
              disabled={checking}
              className="inline-flex items-center gap-2 rounded-lg border bg-white px-4 py-2 font-medium hover:border-primary disabled:opacity-50"
            >
              {checking ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} Төлбөр шалгах
            </button>
            <p className="text-xs text-gray-500">Төлсөн ч төлөв өөрчлөгдөхгүй бол дарна уу. Дахин бүү төлөөрэй.</p>
          </div>
        </div>
      )}

      {groups.map((group, i) => (
        <div key={i}>
          <p className="mb-2 text-sm text-gray-600">
            {i > 0 || isLoan(group[0]) ? "Зээлээр авах:" : open ? "Өөр хэрэгслээр төлөх:" : "Төлбөрийн хэрэгсэл сонгох:"}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {group.map((m) => {
              const ok = fits(m);
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => startPayment(m.key)}
                  disabled={!!busy || !ok}
                  className="flex items-center justify-between gap-3 rounded-lg border bg-white px-4 py-3 text-left hover:border-primary disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-gray-200"
                >
                  <span>
                    <span className="block font-medium">{m.label}</span>
                    <span className="block text-xs text-gray-500">
                      {ok ? methodHint(m, order.totalPrice) : `${formatPrice(m.min)} – ${formatPrice(m.max)} хооронд`}
                    </span>
                  </span>
                  {busy === m.key && <Loader2 className="size-4 animate-spin" />}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <div className="space-y-1 text-xs text-gray-500">
        <p className="flex items-center gap-1.5">
          <ShieldCheck className="size-4 text-primary-ink" /> Төлбөр таны банкны аппаар дамжина. Бид картын мэдээлэл хадгалдаггүй.
        </p>
        <p className="flex items-center gap-1.5">
          <Phone className="size-4" /> Асуудал гарвал:{" "}
          <a href={SITE.hotlineHref} className="font-medium text-gray-700 underline">
            {SITE.hotline}
          </a>
        </p>
      </div>
    </div>
  );
}
