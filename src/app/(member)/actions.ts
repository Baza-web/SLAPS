"use server";

import { redirect } from "next/navigation";
import { clearMemberSession } from "@/lib/member-auth";

export async function memberLogout() {
  await clearMemberSession();
  redirect("/member-login");
}
