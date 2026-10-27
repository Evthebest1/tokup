import type { Metadata } from "next";
import { AuthPage } from "./auth-page";

export const metadata: Metadata = { title: "Sign in — Tokup" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return <AuthPage mode="signin" error={(await searchParams).error} />;
}
