import type { Metadata } from "next";
import { app } from "@/lib/i18n/app";
import { getLang } from "@/lib/i18n/lang";
import { AuthPage } from "./auth-page";

export async function generateMetadata(): Promise<Metadata> {
  return { title: app[await getLang()].signInTitle };
}

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return <AuthPage mode="signin" error={(await searchParams).error} />;
}
