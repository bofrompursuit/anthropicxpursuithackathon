import { NextResponse } from "next/server";
import { getOrgs, orgFact, formatRevenue, snapshotOrgs } from "@/lib/orgs";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const fresh = new URL(req.url).searchParams.has("fresh");
  let orgs;
  try {
    orgs = await getOrgs({ fresh });
  } catch {
    orgs = snapshotOrgs();
  }
  return NextResponse.json({
    orgs: orgs.map((o) => ({
      ein: o.ein,
      name: o.display_name,
      city: o.propublica.city,
      state: o.propublica.state,
      ntee_code: o.propublica.ntee_code,
      subsection_code: o.propublica.subsection_code,
      latest_filing_year: o.propublica.latest_filing_year,
      latest_revenue: o.propublica.latest_revenue,
      revenue_label: formatRevenue(o.propublica.latest_revenue),
      fact: orgFact(o),
      propublica_url: `https://projects.propublica.org/nonprofits/organizations/${o.ein.replace(/\D/g, "")}`,
      source: o.source,
    })),
  });
}
