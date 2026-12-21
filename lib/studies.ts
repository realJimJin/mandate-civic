import { z } from "zod";
import { gaoURL, grants, request } from "./cases";

const text = (n: number) => z.string().trim().min(1).max(n);
const key = z.string().regex(/^[a-z0-9-]{1,60}$/);
export const link = text(1200).refine((s) => {
  try {
    const u = new URL(s);
    return (
      /^https:\/\//i.test(s) &&
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !/[\u202a-\u202e\u2066-\u2069\s]/u.test(s)
    );
  } catch {
    return false;
  }
});
const citation = z.strictObject({ name: text(100), url: link });
export const chapterSchema = z.strictObject({
  id: key,
  title: text(90),
  body: text(3500),
  sources: z.array(citation).max(10),
});
export const kinds = ["Note", "Evidence", "Question", "Translation"] as const;
export const noteSchema = z
  .strictObject({
    id: key,
    chapter: key,
    kind: z.enum(kinds),
    author: text(50),
    body: text(1400),
    quote: text(360).optional(),
    url: link.optional(),
  })
  .refine((n) => n.kind !== "Evidence" || n.url);
export type Note = z.infer<typeof noteSchema>;
export type Chapter = z.infer<typeof chapterSchema>;
const notes = z.array(noteSchema).max(250);
const studySchema = z
  .strictObject({
    version: z.literal(1),
    id: key,
    origin: z
      .string()
      .regex(/^(chinatown|[pm]-[1-9][0-9]{0,9})$/)
      .optional(),
    title: text(110),
    chapters: z.array(chapterSchema).min(1).max(40),
    notes,
  })
  .refine((s) => {
    const ids = new Set(s.chapters.map((c) => c.id));
    return (
      ids.size === s.chapters.length &&
      new Set(s.notes.map((n) => n.id)).size === s.notes.length &&
      s.notes.every((n) => ids.has(n.chapter))
    );
  });
export type Study = z.infer<typeof studySchema>;
export const uid = () => crypto.randomUUID();
export const maxFile = 750000;
export const maxShare = 24000;
const award = grants[0];
const { requested, appropriated, obligation, outlay, gao } = award;
export const dollars = (v: number) => "$" + v.toLocaleString("en-US");
export const paid = ((outlay / obligation) * 100).toFixed(1) + "%";
export const stages = [
  ["Requested", requested],
  ["Appropriated", appropriated],
  ["Obligated", obligation],
  ["Paid out", outlay],
] as const;
const grant = { name: "USAspending · B-24-CP-MA-0982 · JSON", url: award.url };
const budget = { name: "GAO · " + gao + " · ZIP with CSV files", url: gaoURL };
const site =
  "https://bcnc.net/news/congresswoman-ayanna-pressley-celebrates-bcnc-child-care/";
export const chinatown: Study = {
  version: 1,
  id: "chinatown",
  title: "Where did Chinatown’s " + dollars(requested) + " go?",
  notes: [],
  chapters: [
    {
      id: "request",
      title: "The funding request",
      body:
        "Boston Chinatown Neighborhood Center wanted to update its early education classrooms and repair the roof. In May 2023, Rep. Ayanna Pressley’s office listed a " +
        dollars(requested) +
        " request for the center in its FY 2024 project list.\n\nFind the center’s name in the list. The amount tells us what the office asked Congress to fund. Did Congress approve it?",
      sources: [
        { name: "Rep. Pressley · FY 2024 project requests", url: request.url },
      ],
    },
    {
      id: "appropriation",
      title: "What Congress approved",
      body:
        "The Government Accountability Office lists " +
        dollars(appropriated) +
        " for early education and child care renovations at the center. Congress set aside the same amount the office requested.\n\nOpen the GAO download and find " +
        gao +
        " in “1. Overall data.csv” under OV_GAO_ID. Check the project purpose, recipient and amount. The entry documents an appropriation. It does not tell us how much cash reached the center.",
      sources: [budget],
    },
    {
      id: "obligation",
      title: "The federal award",
      body:
        "HUD signed grant B-24-CP-MA-0982 on August 20, 2024. USAspending records a " +
        dollars(obligation) +
        " obligation, a commitment by the government to pay.\n\nThe recipient, amount, agency and timing support linking this award to the GAO project. The agencies use different IDs and the grant description is generic. The match is our interpretation. An approved scope of work would help confirm it.",
      sources: [grant, budget],
    },
    {
      id: "outlays",
      title: "What was paid out",
      body:
        "On December 19, 2026, USAspending showed " +
        dollars(outlay) +
        " in cumulative outlays against " +
        dollars(obligation) +
        " obligated. That is " +
        paid +
        " of the obligation. Compare total_outlay with total_obligation in the award record.\n\nA reimbursement can arrive after the work. This percentage describes payments and cannot establish construction progress. The live record may change.",
      sources: [grant],
    },
    {
      id: "outcome",
      title: "What changed on site?",
      body: "On September 23, 2025, the center reported improvements at its Acorn site and credited federal, state, local and philanthropic support. Its director described new classrooms, a playground and a roof in a statement published by Pressley’s office.\n\nWhich work did this grant pay for? The archive lacks an itemized invoice and a dated final inspection tied to this grant. A public closeout report or an inspection record could narrow that gap.",
      sources: [
        { name: "BCNC · Acorn Center visit · Sep 23, 2025", url: site },
        {
          name: "Rep. Pressley · Center director’s account",
          url: "https://pressley.house.gov/2025/09/23/pressley-community-partners-celebrate-425k-delivered-for-childcare-at-boston-chinatown-neighborhood-center/",
        },
        grant,
      ],
    },
  ],
};
export const prompts = [
  {
    date: "May 26, 2023 · List updated",
    question: "What does the first record establish?",
    choices: [
      "Congress approved the project",
      "The office requested funding",
      "The center received the money",
    ],
    answer: 1,
    why: "A request starts the process. Look for a separate appropriation record to check approval.",
    zh: "普雷斯利议员办公室为波士顿华埠社区中心申请了 425,000 美元，用于翻新幼儿教室和维修屋顶。申请金额并不能证明国会已批准拨款。",
    tw: "普雷斯利議員辦公室為波士頓華埠社區中心申請了 425,000 美元，用於翻新幼兒教室和維修屋頂。申請金額並不能證明國會已批准撥款。",
  },
  {
    date: "Fiscal year 2024",
    question: "Where would you look for the approved amount?",
    choices: [
      "The GAO appropriation entry",
      "A photo of the building",
      "The initial request",
    ],
    answer: 0,
    why: "GAO tracks the congressional spending provision. A request alone cannot establish approval.",
    zh: "美国政府问责局的 2024_6672 号记录列明国会拨款 425,000 美元。实际支付金额需要另查。",
    tw: "美國政府問責局的 2024_6672 號記錄列明國會撥款 425,000 美元。實際支付金額需要另查。",
  },
  {
    date: "Aug 20, 2024 · Signed",
    question: "What would strengthen the connection between the records?",
    choices: [
      "Another headline",
      "A matching dollar amount alone",
      "The approved scope naming the project",
    ],
    answer: 2,
    why: "Matching amounts are useful clues. A grant document specifying the work would provide more direct evidence.",
    zh: "美国住房与城市发展部承诺支付 425,000 美元。受款人和金额等信息相符，但两个资料库的编号不同，具体工程范围仍待核实。",
    tw: "美國住房與城市發展部承諾支付 425,000 美元。受款人和金額等資訊相符，但兩個資料庫的編號不同，具體工程範圍仍待核實。",
  },
  {
    date: "Dec 19, 2026 · Snapshot",
    question: "What does " + paid + " measure?",
    choices: [
      "Work completed",
      "Share of the obligation paid",
      "Share of the budget lost",
    ],
    answer: 1,
    why:
      dollars(outlay) +
      " divided by " +
      dollars(obligation) +
      " gives the share paid. Neither the construction schedule nor the final cost follows from that ratio.",
    zh: "截至 2026 年 12 月 19 日，累计支付 183,614 美元，占承诺金额的 43.2%。付款比例不能说明工程进度。",
    tw: "截至 2026 年 12 月 19 日，累計支付 183,614 美元，佔承諾金額的 43.2%。付款比例不能說明工程進度。",
  },
  {
    date: "Sep 23, 2025 · Site visit",
    question: "Which follow-up would best document the result?",
    choices: [
      "A dated inspection and itemized grant costs",
      "The original funding request",
      "A count of event attendees",
    ],
    answer: 0,
    why: "An inspection can establish the condition of the work. Itemized expenses can show which funding source paid for it. These are different questions.",
    zh: "中心在 2025 年 9 月 23 日介绍了场地改善情况，并感谢多个资助方。要核实联邦拨款实际支付了哪些工程，还需要明细和验收记录。",
    tw: "中心在 2025 年 9 月 23 日介紹了場地改善情況，並感謝多個資助方。要核實聯邦撥款實際支付了哪些工程，還需要明細和驗收記錄。",
  },
];
export function fork(s: Study, title: string): Study {
  const copy = { ...s, id: "s-" + uid(), title };
  if (s.id === chinatown.id) copy.origin = "chinatown";
  else if (/^[pm]-[1-9][0-9]{0,9}$/.test(s.id)) copy.origin = s.id;
  return copy;
}
export function snapshot(s: Study, selected: string[] = []): Study {
  return { ...s, notes: s.notes.filter((n) => selected.includes(n.id)) };
}
export function serialize(s: Study) {
  const valid = studySchema.parse(s);
  const data = JSON.stringify(
    valid.id === chinatown.id
      ? { version: 1, id: chinatown.id, notes: valid.notes }
      : valid,
  );
  if (new TextEncoder().encode(data).length > maxFile)
    throw Error("This study is too large. Split it into smaller studies.");
  return data;
}
export function parseStudy(raw: string): Study {
  if (raw.length > maxFile || new TextEncoder().encode(raw).length > maxFile)
    throw Error("File too large");
  const value = JSON.parse(raw);
  if (value?.id === chinatown.id) {
    const x = z
      .strictObject({
        version: z.literal(1),
        id: z.literal("chinatown"),
        notes,
      })
      .parse(value);
    return studySchema.parse({ ...chinatown, notes: x.notes });
  }
  const parsed = studySchema.parse(value);
  if (!parsed.id.startsWith("s-")) throw Error("Unknown format");
  return parsed;
}
export const routeFor = (s: Study, id = s.chapters[0].id) =>
  "#studies/" + s.id + "/" + id;
export function encodeShare(s: Study) {
  const bytes = new TextEncoder().encode(serialize(s));
  if (bytes.length > maxShare * 0.75) return "";
  return btoa(Array.from(bytes, (x) => String.fromCharCode(x)).join(""))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
export function decodeShare(payload: string) {
  if (!payload || payload.length > maxShare || !/^[\w-]+$/.test(payload))
    throw Error("Invalid share");
  return parseStudy(
    new TextDecoder("utf-8", { fatal: true }).decode(
      Uint8Array.from(
        atob(payload.replaceAll("-", "+").replaceAll("_", "/")),
        (c) => c.charCodeAt(0),
      ),
    ),
  );
}
export function additions(target: Study, incoming: Study) {
  if (target.id !== incoming.id) return [];
  return incoming.notes.filter(
    (n) =>
      !target.notes.some((t) => t.id === n.id) &&
      target.chapters.some(
        (c) =>
          c.id === n.chapter &&
          JSON.stringify(c) ===
            JSON.stringify(incoming.chapters.find((v) => v.id === c.id)),
      ),
  );
}
