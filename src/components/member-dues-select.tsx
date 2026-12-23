"use client";

import { useState } from "react";
import { inputClass } from "@/components/ui";

export function MemberDuesSelect({
  members,
}: {
  members: { id: string; name: string; tierName: string; defaultAmount: number | null }[];
}) {
  const [amount, setAmount] = useState("");

  return (
    <>
      <select
        name="memberId"
        required
        defaultValue=""
        onChange={(e) => {
          const m = members.find((x) => x.id === e.target.value);
          setAmount(m?.defaultAmount != null ? String(m.defaultAmount) : "");
        }}
        className={inputClass}
      >
        <option value="" disabled>
          Select a member…
        </option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name} — {m.tierName}
          </option>
        ))}
      </select>
      <input
        name="annualAmount"
        type="number"
        step="0.01"
        min="0.01"
        required
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        placeholder="Annual amount"
        className={inputClass}
      />
    </>
  );
}
