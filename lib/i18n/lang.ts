import { cookies } from "next/headers";

export type Lang = "en" | "fr";
export const LANG_COOKIE = "lang";

export async function getLang(): Promise<Lang> {
  return (await cookies()).get(LANG_COOKIE)?.value === "fr" ? "fr" : "en";
}
