"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import { formatPrice } from "@/lib/format";

/**
 * For a refund the site cannot make (QPay bank-app payments, StorePay, Pocket): once the admin has sent the
 * money back, this closes the payment as refunded so it leaves the "needs refund" list.
 */
export function MarkRefundedButton({ paymentId, amount, onDone }: { paymentId: string; amount: number; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const mark = async () => {
    const note = window.prompt(
      `${formatPrice(amount)}-ийг харилцагчид буцаан шилжүүлсэн бол OK дарна уу.\nТэмдэглэл (заавал биш): аль данснаас, хэзээ, гүйлгээний утга`,
      "",
    );
    if (note === null) return;
    setBusy(true);
    try {
      await api.post(`/payment/refunded/${paymentId}`, { note });
      toast.success("Буцаасан гэж тэмдэглэлээ");
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={mark}
      disabled={busy}
      className="inline-flex items-center gap-1 rounded-md border border-amber-400 bg-white px-2 py-0.5 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
    >
      {busy ? <Loader2 className="size-3 animate-spin" /> : <CheckCircle2 className="size-3" />} Буцаасан
    </button>
  );
}
