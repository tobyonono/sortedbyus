import Header from "./Header";
import RequestPanel from "@/components/sections/RequestPanel";
import { getSite } from "@/lib/sanity/site";
import { getHeroes } from "@/lib/sanity/queries";

/**
 * The header, with the service menu, contact details and each page's hero photo (for the menu) from Sanity.
 * The slide-over request form comes with it, so a link to "#request" (the menu's Make a request button on
 * phones, the home page's buttons) opens the form on any page.
 */
export default async function SiteHeader() {
  const [{ nav, wa, services }, heroes] = await Promise.all([getSite(), getHeroes()]);
  const photos = Object.fromEntries(heroes.flatMap((h) => (h.url ? [[h.path, h.url] as const] : [])));
  return (
    <>
      <Header services={nav} photos={photos} whatsappHref={wa()} />
      <RequestPanel services={[...services.map((x) => x.title), "Corporate", "Something else"]} />
    </>
  );
}
