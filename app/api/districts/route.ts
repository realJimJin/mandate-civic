import { address, parseDistricts, sampleAddress } from "../../../lib/districts";
export async function POST(req: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  let input = "";
  try {
    if (
      !req.headers.get("content-type")?.startsWith("application/json") ||
      Number(req.headers.get("content-length")) > 1200
    )
      throw Error();
    input = address.parse((await req.json()).address);
    if (!/\b\d{5}(-\d{4})?$/.test(input)) throw Error();
    const url =
      "https://geocoding.geo.census.gov/geocoder/geographies/onelineaddress?address=" +
      encodeURIComponent(input) +
      "&benchmark=Public_AR_Current&vintage=Current_Current&format=json";
    const response = await fetch(url, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(6500),
    });
    if (!response.ok) throw Error();
    return Response.json(parseDistricts(await response.json(), input), {
      headers,
    });
  } catch {
    if (input === sampleAddress)
      return Response.json(
        {
          matched: "700 BOYLSTON ST, BOSTON, MA, 02116",
          town: "Boston",
          house: "8th Suffolk",
          senate: "Third Suffolk",
          federal: "MA-07",
          vintage: "120th Congressional Districts · 2026 state boundaries",
          archived: true,
        },
        { headers },
      );
    return Response.json(
      {
        error:
          "No unique Massachusetts match or Census is unavailable. Check the address or use district search.",
      },
      { status: 422, headers },
    );
  }
}
