import { SignIn } from "@/components/sign-in";
import { login } from "./actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <SignIn action={login} error={!!error} title="Staff sign in" lead="For the committee and office staff." other={{ ask: "Member, not staff?", label: "Member login", href: "/member-login" }} />;
}
