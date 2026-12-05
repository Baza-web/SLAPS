"use client";

import { useTransition } from "react";
import type { Member } from "@prisma/client";

export function AssigneeSelect({
  value,
  members,
  onChange,
}: {
  value: string;
  members: Member[];
  onChange: (value: string) => Promise<void>;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <select
      defaultValue={value}
      disabled={pending}
      onChange={(e) => startTransition(() => onChange(e.target.value))}
      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 disabled:opacity-50"
    >
      <option value="">Unassigned</option>
      {members.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </select>
  );
}
