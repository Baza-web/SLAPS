import { Card, Field, Button, inputClass } from "@/components/ui";
import type { Member, MembershipTierDefinition } from "@prisma/client";

export function MemberForm({
  member,
  tiers,
  action,
  submitLabel,
}: {
  member?: Member;
  tiers: MembershipTierDefinition[];
  action: (formData: FormData) => void;
  submitLabel: string;
}) {
  return (
    <Card className="p-6">
      <form action={action} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Full name">
            <input
              name="name"
              required
              defaultValue={member?.name}
              className={inputClass}
            />
          </Field>
          <Field label="Job title / workplace">
            <input
              name="jobTitle"
              defaultValue={member?.jobTitle ?? ""}
              className={inputClass}
            />
          </Field>
          <Field label="Email">
            <input
              type="email"
              name="email"
              defaultValue={member?.email ?? ""}
              className={inputClass}
            />
          </Field>
          <Field label="Phone">
            <input name="phone" defaultValue={member?.phone ?? ""} className={inputClass} />
          </Field>
          <Field label="Membership tier">
            <select name="tierId" defaultValue={member?.tierId ?? tiers[0]?.id} className={inputClass}>
              {tiers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Status">
            <select name="status" defaultValue={member?.status ?? "PENDING"} className={inputClass}>
              <option value="PENDING">Pending</option>
              <option value="ACTIVE">Active</option>
              <option value="LAPSED">Lapsed</option>
            </select>
          </Field>
        </div>

        <Field label="Address">
          <input name="address" defaultValue={member?.address ?? ""} className={inputClass} />
        </Field>

        <Field label="Photo URL">
          <input name="photoUrl" defaultValue={member?.photoUrl ?? ""} className={inputClass} />
        </Field>

        <Field label="Bio">
          <textarea
            name="bio"
            rows={3}
            defaultValue={member?.bio ?? ""}
            className={inputClass}
          />
        </Field>

        <div className="flex justify-end">
          <Button type="submit">{submitLabel}</Button>
        </div>
      </form>
    </Card>
  );
}
