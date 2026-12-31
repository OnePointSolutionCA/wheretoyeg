import { getBusinesses } from "@/lib/content";
import { toSearchItem } from "@/lib/slim";
import { SPONSORED_LISTINGS } from "@/lib/advertisers";

export const dynamic = "force-static";

/** Every listing for the search page, slim. /search-data.json has the same listings with all fields, for other readers. */
export function GET() {
  return Response.json(getBusinesses().map((b) => toSearchItem(b, SPONSORED_LISTINGS.get(b.slug))));
}
