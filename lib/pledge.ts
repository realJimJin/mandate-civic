export const pledge = {
  title: "Affordable housing investment",
  quote:
    "Ayanna will continue to advocate for sustainable, robust housing investments to end our intergenerational housing crisis and make affordable, high-quality housing more accessible and attainable for people and families across the Massachusetts 7th.",
  url: "https://ayannapressley.com/issues/housing/",
  limit:
    "The commitment covers ongoing advocacy. No dollar target or deadline was specified. A representative can request funding. Enactment depends on Congress and the president, and local partners deliver the work. One project cannot establish district-wide affordability or individual causation.",
  steps: [
    {
      date: "2023-03-29",
      label: "Campaign platform",
      body: "The campaign describes continued advocacy for housing investment. The page was first published January 7, 2020. Its modification date is used here because the exact date of this wording is unknown.",
      url: "https://ayannapressley.com/issues/housing/",
    },
    {
      date: "2023-05-26",
      label: "$2,000,000 requested",
      body: "The office’s FY2024 project list requests construction funding for The Pryde, a planned conversion of a former Boston school into 74 affordable senior housing units. Date is the page update.",
      url: "https://pressley.house.gov/fy24-community-project-funding/",
    },
    {
      date: "2024-03-25",
      label: "$850,000 approved",
      body: "Pressley’s office reported final passage of federal project funding with Senators Warren and Markey. This is the reported approval amount. The HHS award describes senior services, leaving construction funding unresolved.",
      url: "https://pressley.house.gov/2024/03/25/despite-republican-attacks-pressley-warren-markey-deliver-funding-for-the-pryde-lgbtq-senior-housing-in-boston/",
    },
    {
      date: "2026-08-12",
      label: "Resident meeting reported",
      body: "The office reported a tour and discussion with residents and said funding supported construction of 74 units. GBH separately reported occupancy. Federal award records describe senior services. Construction costs and rent effects remain unresolved.",
      url: "https://pressley.house.gov/2026/08/12/news-in-hyde-park-pressley-markey-advocates-celebrate-850000-delivered-for-lgbtq-senior-housing-at-the-pryde/",
    },
  ],
};
export const hudURL =
  "https://api.usaspending.gov/api/v2/agency/086/budgetary_resources/";
export const money = (n: number | null) =>
  n == null
    ? "Unavailable"
    : n.toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 2,
      });
export const billURL = (b: {
  congress: number;
  code: string;
  number: number;
}) => {
  const kinds: Record<string, string> = {
    HR: "house-bill",
    HRES: "house-resolution",
    HJRES: "house-joint-resolution",
    HCONRES: "house-concurrent-resolution",
  };
  return (
    "https://www.congress.gov/bill/" +
    b.congress +
    "th-congress/" +
    kinds[b.code] +
    "/" +
    b.number
  );
};
