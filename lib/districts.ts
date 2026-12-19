import { z } from "zod";
export const address = z
  .string()
  .trim()
  .min(6)
  .max(160)
  .regex(/^[\p{L}\p{N} .,'#-]+$/u);
export const sampleAddress = "700 Boylston St, Boston, MA 02116";
export const district = z.object({
  house: z.string(),
  matched: z.string(),
  archived: z.boolean().default(false),
  senate: z.string(),
  federal: z.string(),
  town: z.string(),
  vintage: z.string(),
});
const structure = z.object({
  result: z.object({
    addressMatches: z
      .array(
        z.object({
          matchedAddress: z.string(),
          geographies: z.record(
            z.string(),
            z.array(
              z.object({ NAME: z.string(), GEOID: z.string().optional() }),
            ),
          ),
        }),
      )
      .length(1),
  }),
});
export function parseDistricts(raw: unknown, input: string) {
  const { matchedAddress: matched, geographies: geo } =
    structure.parse(raw).result.addressMatches[0];
  const zip = input.match(/\b(\d{5})(?:-\d{4})?$/)?.[1];
  if (!zip || !matched.endsWith(zip)) throw Error("ZIP mismatch");
  if (geo.States?.[0]?.GEOID !== "25") throw Error("Outside coverage");
  const keys = Object.keys(geo);
  const find = (suffix: string) => keys.find((k) => k.endsWith(suffix)) ?? "";
  const read = (key: string) =>
    geo[key]?.length === 1 ? geo[key][0].NAME : "";
  const cd = find("Congressional Districts");
  const id = read(cd).match(/^Congressional District ([1-9])$/)?.[1];
  if (!id) throw Error("Unresolved district");
  const state = (chamber: string) =>
    read(find("State Legislative Districts - " + chamber)).replace(
      / District$/,
      "",
    );
  return district.parse({
    matched,
    town: read("County Subdivisions").replace(/ (city|town)$/, ""),
    federal: "MA-0" + id,
    house: state("Lower"),
    senate: state("Upper"),
    vintage:
      cd +
      " · " +
      find("State Legislative Districts - Lower").split(" ")[0] +
      " state boundaries",
  });
}
