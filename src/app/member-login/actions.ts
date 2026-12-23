"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/auth";
import { createMemberSession } from "@/lib/member-auth";

export async function memberLogin(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) redirect("/member-login?error=1");

  const login = await db.memberLogin.findUnique({ where: { email }, include: { member: true } });
  if (!login || !(await verifyPassword(password, login.passwordHash))) {
    redirect("/member-login?error=1");
  }

  await createMemberSession({
    memberId: login.memberId,
    organizationId: login.organizationId,
    name: login.member.name,
  });

  redirect("/me");
}
