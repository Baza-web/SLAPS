"use client";

import { useRef, useState } from "react";
import { Button, inputClass } from "@/components/ui";
import type { Account } from "@prisma/client";

export function PostingsEditor({ accounts }: { accounts: Account[] }) {
  const [rowIds, setRowIds] = useState<number[]>([0, 1]);
  const [amounts, setAmounts] = useState<Record<number, number>>({ 0: 0, 1: 0 });
  const nextId = useRef(2);

  const sum = rowIds.reduce((s, id) => s + (amounts[id] ?? 0), 0);
  const balanced = Math.abs(sum) < 0.005;

  return (
    <div>
      <div className="space-y-2">
        {rowIds.map((id) => (
          <div key={id} className="flex items-center gap-2">
            <select name="accountId" required className={`${inputClass} flex-1`}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} — {a.name}
                </option>
              ))}
            </select>
            <input
              name="amount"
              type="number"
              step="0.01"
              required
              placeholder="0.00"
              className={`${inputClass} w-36`}
              onChange={(e) =>
                setAmounts((prev) => ({ ...prev, [id]: Number(e.target.value) || 0 }))
              }
            />
            <button
              type="button"
              onClick={() => {
                setRowIds((ids) => ids.filter((x) => x !== id));
                setAmounts((prev) => {
                  const next = { ...prev };
                  delete next[id];
                  return next;
                });
              }}
              disabled={rowIds.length <= 2}
              className="rounded-md px-2 py-2 text-slate-400 hover:bg-slate-100 hover:text-red-600 disabled:opacity-30"
              aria-label="Remove row"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            const id = nextId.current++;
            setRowIds((ids) => [...ids, id]);
            setAmounts((prev) => ({ ...prev, [id]: 0 }));
          }}
          className="text-sm font-medium text-brand-700 hover:text-brand-800"
        >
          + Add line
        </button>

        <p className={`text-sm font-medium ${balanced ? "text-emerald-600" : "text-red-600"}`}>
          Balance: {sum.toFixed(2)} {balanced ? "✓" : "— must be 0.00"}
        </p>
      </div>

      <p className="mt-2 text-xs text-slate-400">
        Enter debits as positive amounts and credits as negative amounts. The lines must sum to
        zero.
      </p>
    </div>
  );
}
