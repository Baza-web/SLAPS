import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireMemberSession } from "@/lib/member-auth";
import { updateOwnProfile } from "./actions";

const inputClass = "mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm";

export default async function EditOwnProfilePage() {
  const session = await requireMemberSession();

  const member = await db.member.findFirst({
    where: { id: session.memberId, organizationId: session.organizationId },
  });
  if (!member) notFound();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Edit your details</h1>
        <p className="mt-1 text-sm text-slate-500">
          Your name, email, tier and membership status are managed by your Secretary or Treasurer.
        </p>
      </div>

      <form action={updateOwnProfile} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <label className="block text-sm font-medium text-slate-700">
          Job title
          <input name="jobTitle" defaultValue={member.jobTitle ?? ""} className={inputClass} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Phone
          <input name="phone" defaultValue={member.phone ?? ""} className={inputClass} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Address
          <input name="address" defaultValue={member.address ?? ""} className={inputClass} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Photo URL
          <input name="photoUrl" defaultValue={member.photoUrl ?? ""} className={inputClass} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Bio
          <textarea name="bio" defaultValue={member.bio ?? ""} rows={3} className={inputClass} />
        </label>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            Save
          </button>
          <Link href="/me" className="text-sm text-slate-500 hover:text-slate-800">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
