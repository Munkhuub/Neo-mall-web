"use client";

import { useState } from "react";
import { PageTitle } from "@/components/admin/AdminShell";
import { LoanOffers } from "@/components/admin/LoanOffers";
import { LoanRequests } from "@/components/admin/LoanRequests";

export default function AdminLoansPage() {
  const [tab, setTab] = useState<"requests" | "offers">("requests");
  return (
    <>
      <PageTitle title="Зээл" />
      <div className="mb-4 flex gap-1">
        {([["requests", "Хүсэлтүүд"], ["offers", "Зээлийн нөхцөл"]] as const).map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} aria-pressed={tab === key} className={`rounded-full px-4 py-1.5 text-sm ${tab === key ? "bg-primary text-primary-foreground" : "border bg-white"}`}>
            {label}
          </button>
        ))}
      </div>
      {tab === "requests" ? <LoanRequests /> : <LoanOffers />}
    </>
  );
}
