import type { Metadata } from "next";
import { app } from "@/lib/i18n/app";
import { getLang } from "@/lib/i18n/lang";
import { AuthPage } from "../sign-in/auth-page";

export async function generateMetadata(): Promise<Metadata> {
  return { title: app[await getLang()].signUpTitle };
}

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return <AuthPage mode="signup" error={(await searchParams).error} />;
}
