import { useState } from "react";
import { cases, climate, gaoURL, gbhURL, request } from "../lib/cases";
import { money, pledge } from "../lib/pledge";

function Cite({ url, name }: { url: string; name: string }) {
  return (
    <a className="ref" href={url} target="_blank" rel="noreferrer">
      {name} ↗
    </a>
  );
}
export function Family({ start = 0 }: { start?: number }) {
  const [index, choose] = useState(start);
  const [trad, setTrad] = useState(false);
  const c = cases[index],
    a = c.grant;
  const cn = (s: string, t: string) => (trad ? t : s);
  const lang = trad ? "zh-Hant" : "zh-Hans";
  const pair = (v: readonly [string, string, string]) => (
    <>
      <p lang={lang}>{cn(v[1], v[2])}</p>
      <p>{v[0]}</p>
    </>
  );
  return (
    <section className="intel family">
      <div className="row">
        <small>MA-07 · Ayanna Pressley · 2026-12-19</small>
        <button
          className="btn"
          lang={trad ? "zh-Hans" : "zh-Hant"}
          onClick={() => setTrad(!trad)}
        >
          {trad ? "简体中文" : "繁體中文"}
        </button>
      </div>
      <h2>
        <span lang={lang}>{cn("家庭公民课堂", "家庭公民課堂")}</span> · Family
        civic lab
      </h2>
      <p lang={lang}>
        {cn(
          "中文为 AI 翻译及摘要，未经人工审校。点击链接查看英文原始资料。",
          "中文為 AI 翻譯及摘要，未經人工審校。點擊連結查看英文原始資料。",
        )}
      </p>
      <small>AI translations and summaries · Original records in English</small>
      <div className="tabs">
        {cases.map((x, i) => (
          <button
            key={x.title}
            aria-pressed={index === i}
            onClick={() => choose(i)}
          >
            <span lang={lang}>{cn(x.label[0], x.label[1])}</span>
            <br />
            {["Education", "Housing", "Climate"][i]}
          </button>
        ))}
      </div>
      <section className="panel" key={index}>
        <small>
          {
            [
              "FY 2024 · Project request",
              "FY 2024 · Housing advocacy",
              "118th Congress · Policy position",
            ][index]
          }
        </small>
        <h2>{c.title}</h2>
        {index === 2 && (
          <div className="tag">
            Cosponsorship documented · Implementation evidence insufficient
          </div>
        )}
        {pair(c.intro)}
        {index !== 0 && (
          <details>
            <summary>
              <span lang={lang}>{cn("竞选原文", "競選原文")}</span> · Campaign
              statement
            </summary>
            <blockquote>
              {index === 1 ? pledge.quote : climate.quote}
            </blockquote>
            <Cite
              url={index === 1 ? pledge.url : climate.campaign}
              name="Campaign · Updated 2023-03-29"
            />
            <p>Published 2020-01-07 · Exact date of wording unknown</p>
          </details>
        )}
        {a && (
          <>
            <div className="funding">
              {(
                [
                  [cn("申请", "申請"), "Requested", a.requested, request.url],
                  [
                    cn("国会拨款", "國會撥款"),
                    "Appropriated",
                    a.appropriated,
                    gaoURL,
                  ],
                  [cn("已承诺", "已承諾"), "Obligated", a.obligation, a.url],
                  [cn("已支付", "已支付"), "Paid out", a.outlay, a.url],
                ] as const
              ).map(([zh, en, v, url]) => (
                <div className="line" key={en}>
                  <a href={url} target="_blank" rel="noreferrer">
                    <span lang={lang}>{zh}</span> · {en} ↗
                  </a>
                  <strong>{money(v).replace(/\.00$/, "")}</strong>
                </div>
              ))}
              <div className="meter">
                <div style={{ width: (100 * a.outlay) / a.obligation + "%" }} />
              </div>
              <small>
                {((100 * a.outlay) / a.obligation).toFixed(1)}% ·{" "}
                <span lang={lang}>
                  {cn("已支付占承诺金额的比例", "已支付占承諾金額的比例")}
                </span>{" "}
                · Share of obligations paid
              </small>
            </div>
            <p lang={lang}>
              {cn(
                "承诺金额指政府已承担的付款义务。已支付金额是截至资料收集时的累计付款。两者都不能衡量完工进度。",
                "承諾金額指政府已承擔的付款義務。已支付金額是截至資料收集時的累計付款。兩者都不能衡量完工進度。",
              )}
            </p>
            <p>
              Obligations commit federal funds. Outlays measure cumulative
              payments at retrieval. The bar measures payments only.
            </p>
          </>
        )}
        <h3 lang={lang}>{cn("证据能说明什么？", "證據能說明什麼？")}</h3>
        {pair(c.finding)}
        <details open>
          <summary>
            <span lang={lang}>{cn("查看证据", "查看證據")}</span> · Inspect
            evidence
          </summary>
          <div className="proof">
            {a ? (
              <>
                <Cite
                  url={request.url}
                  name="Pressley · FY24 requests · Updated 2023-05-26"
                />
                <Cite url={gaoURL} name={"GAO · " + a.gao + " · ZIP / CSV"} />
                <span>{a.purpose}</span>
                <Cite
                  url={a.url}
                  name={"USAspending · " + a.id.split("_")[2] + " · JSON"}
                />
                <span>
                  {a.agency} · Signed {a.signed} · {a.recipient}
                </span>
                {index === 1 && (
                  <>
                    <Cite
                      url={pledge.steps[3].url}
                      name="Pressley · 2026-08-12"
                    />
                    <Cite
                      url={gbhURL}
                      name="GBH · 2025-10-02 · Updated 2025-10-14"
                    />
                  </>
                )}
              </>
            ) : (
              <>
                <Cite
                  url={climate.resolution + "/cosponsors"}
                  name="Congress.gov · Cosponsors · 2023-04-24"
                />
                <Cite
                  url={climate.resolution + "/all-actions"}
                  name="Congress.gov · Actions · 2023-05-15"
                />
                <Cite
                  url="https://constitution.congress.gov/browse/article-1/section-7/clause-2/"
                  name="U.S. Constitution · Art. I § 7"
                />
              </>
            )}
            <small>
              Reviewed 2026-12-19 · Dates indicate events or updates where
              publication dates are unavailable.
            </small>
          </div>
        </details>
        <details>
          <summary>
            <span lang={lang}>{cn(c.question[1], c.question[2])}</span>
            <br />
            {c.question[0]}
          </summary>
          {pair(c.answer)}
        </details>
      </section>
    </section>
  );
}
