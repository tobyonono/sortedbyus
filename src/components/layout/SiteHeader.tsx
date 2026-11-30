import Header from "./Header";
import { getSite } from "@/lib/sanity/site";
import { getHeroes } from "@/lib/sanity/queries";

/** The header, with the service menu, contact details and each page's hero photo (for the menu) from Sanity. */
export default async function SiteHeader() {
  const [{ nav, wa }, heroes] = await Promise.all([getSite(), getHeroes()]);
  const photos = Object.fromEntries(heroes.flatMap((h) => (h.url ? [[h.path, h.url] as const] : [])));
  return <Header services={nav} photos={photos} whatsappHref={wa()} />;
}
