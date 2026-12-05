import { PageHeader } from "@/components/ui";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { MemberForm } from "../member-form";
import { createMember } from "../actions";

const ERROR_MESSAGE: Record<string, string> = {
  duplicate_email: "A member with that email already exists.",
};

export default async function NewMemberPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await requireSession();
  const tiers = await db.membershipTierDefinition.findMany({
    where: { organizationId: session.organizationId },
    orderBy: { rank: "asc" },
  });

  return (
    <div>
      <PageHeader title="Add member" description="Create a new entry in the member directory." />
      {error && (
        <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {ERROR_MESSAGE[error] ?? "Could not create this member."}
        </p>
      )}
      <MemberForm action={createMember} submitLabel="Create member" tiers={tiers} />
    </div>
  );
}
