import type { Metadata } from "next";
import { AuthPage } from "../sign-in/auth-page";

export const metadata: Metadata = { title: "Create your account — Tokup" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return <AuthPage mode="signup" error={(await searchParams).error} />;
}
