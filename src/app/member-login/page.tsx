import { SignIn } from "@/components/sign-in";
import { memberLogin } from "./actions";

export default async function MemberLoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <SignIn action={memberLogin} error={!!error} title="Member login" lead="See your membership, dues and meetings." other={{ ask: "Committee or staff?", label: "Staff sign in", href: "/login" }} />;
}
