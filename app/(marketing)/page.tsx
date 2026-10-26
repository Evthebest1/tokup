import { Homepage } from "@/components/marketing/homepage";
import { getLang } from "@/lib/i18n/lang";
import { site } from "@/lib/i18n/site";

export default async function Home() {
  const lang = await getLang();
  return <Homepage t={site[lang]} lang={lang} />;
}
