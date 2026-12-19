import awards from "../data/awards.json";
import { pledge, money } from "./pledge";

export const gaoURL =
  "https://www.gao.gov/assets/2026-07/GAO_Tracking_the_Funds_data_2022-2024_GAO-26-107944.zip";
export const gbhURL =
  "https://www.wgbh.org/news/housing/2025-10-02/bostons-lgbtq-seniors-build-community-in-the-trump-era";
export const climate = {
  quote:
    "Ayanna knows it’s time for a Green New Deal, developed in partnership with communities most impacted, to fundamentally transform our political and economic systems, prioritize the preservation of our planet, mitigate the worst impacts of climate change, and help our communities adapt, prepare, and build a more resilient future.",
  campaign: "https://ayannapressley.com/issues/educational/",
  resolution:
    "https://www.congress.gov/bill/118th-congress/house-resolution/319",
  action:
    "Pressley joined H.Res.319 as an original cosponsor on April 24, 2023. The resolution called for a Green New Deal. Congress.gov’s last action was a subcommittee referral on May 15, 2023. This record documents support. It establishes neither funding nor emissions reductions.",
};
export const grants = awards.map((a) => ({
  ...a,
  url: "https://api.usaspending.gov/api/v2/awards/" + a.id + "/",
  amount:
    money(a.outlay) +
    " in cumulative federal outlays against " +
    money(a.obligation) +
    " obligated.",
}));
export const cases = [
  {
    title: "Boston Chinatown Neighborhood Center",
    label: ["幼儿教育", "幼兒教育"],
    grant: grants[0],
    intro: [
      "Pressley requested funding for early education classrooms and roof maintenance. This is a project request. No separate campaign promise has been identified.",
      "普雷斯利申请拨款，用于翻新幼儿教室和维修屋顶。这是一项拨款申请，尚未找到单独的竞选承诺。",
      "普雷斯利申請撥款，用於翻新幼兒教室和維修屋頂。這是一項撥款申請，尚未找到單獨的競選承諾。",
    ],
    finding: [
      "GAO identifies the renovation. The HUD grant matches the recipient and amount, but its description is generic. The payment total cannot tell us whether work is complete or how many children benefited.",
      "美国政府问责局列出了翻新项目。住房与城市发展部的受款方和金额相符，但拨款说明较笼统。仅凭已支付的金额，无法判断工程是否完工或多少孩子受益。",
      "美國政府問責局列出了翻新項目。住房與城市發展部的受款方和金額相符，但撥款說明較籠統。僅憑已支付的金額，無法判斷工程是否完工或多少孩子受益。",
    ],
    question: [
      "Which record would help verify completion?",
      "什么资料有助于核实工程是否完工？",
      "什麼資料有助於核實工程是否完工？",
    ],
    answer: [
      "Look for a dated inspection or completion report from the center. Payment timing can differ from construction timing.",
      "可以查找有日期的验收报告或中心的完工报告。付款时间和施工进度可能不同。",
      "可以查找有日期的驗收報告或中心的完工報告。付款時間和施工進度可能不同。",
    ],
  },
  {
    title: "The Pryde · Boston",
    label: ["老年住房", "老年住房"],
    grant: grants[1],
    intro: [
      "Pressley advocated for affordable housing and requested construction funding for The Pryde. The campaign platform did not name this project.",
      "普雷斯利倡导投资可负担住房，并为 The Pryde 申请建设资金。竞选纲领没有点名这个项目。",
      "普雷斯利倡導投資可負擔住房，並為 The Pryde 申請建設資金。競選綱領沒有點名這個項目。",
    ],
    finding: [
      "The congressional office linked funding to construction. GAO and the HHS grant describe services for older adults. GBH reported that all 74 units filled soon after the June 2024 opening. The grant was signed later. The records do not establish that this grant paid construction costs.",
      "议员办公室将资金与建设联系起来，但政府问责局和卫生与公众服务部的记录列明用途为老年人服务。据 GBH 报道，项目于 2024 年 6 月开放后，74 套公寓很快住满。拨款协议在此后签署。现有记录无法证明这笔钱支付了建设费用。",
      "議員辦公室將資金與建設聯繫起來，但政府問責局和衛生與公眾服務部的記錄列明用途為老年人服務。據 GBH 報導，項目於 2024 年 6 月開放後，74 套公寓很快住滿。撥款協議在此後簽署。現有記錄無法證明這筆錢支付了建設費用。",
    ],
    question: [
      "Does full occupancy tell us if district rents fell?",
      "住满了，能说明整个选区的租金下降了吗？",
      "住滿了，能說明整個選區的租金下降了嗎？",
    ],
    answer: [
      "No. Compare rents over time across similar neighborhoods and consider other changes in supply and demand.",
      "不能。还需比较类似社区不同时期的租金，并考虑其他供需变化。",
      "不能。還需比較類似社區不同時期的租金，並考慮其他供需變化。",
    ],
  },
  {
    title: "Green New Deal · H.Res.319",
    label: ["气候政策", "氣候政策"],
    grant: null,
    intro: [
      "Pressley’s platform supports a Green New Deal developed with affected communities. It gives no funding target or deadline in this passage.",
      "普雷斯利的竞选纲领支持与受影响的社区共同制定绿色新政。这段文字没有列出资金目标或期限。",
      "普雷斯利的競選綱領支持與受影響的社區共同制定綠色新政。這段文字沒有列出資金目標或期限。",
    ],
    finding: [
      climate.action,
      "2023 年 4 月 24 日，普雷斯利成为呼吁绿色新政的众议院第 319 号决议的首批共同提案人之一。最后一项记录是 5 月 15 日转交小组委员会。这表明她支持该提案，无法证明资金到位或排放减少。",
      "2023 年 4 月 24 日，普雷斯利成為呼籲綠色新政的眾議院第 319 號決議的首批共同提案人之一。最後一項記錄是 5 月 15 日轉交小組委員會。這表明她支持該提案，無法證明資金到位或排放減少。",
    ],
    question: [
      "Who else would need to act to fund a program?",
      "要给项目拨款，还需要谁采取行动？",
      "要給項目撥款，還需要誰採取行動？",
    ],
    answer: [
      "For a new federal appropriation, both chambers must pass legislation. It must become law through the constitutional process. Then check agency awards and payments.",
      "新的联邦拨款法案须经参众两院通过，并依宪法程序成为法律。接着可以核查部门的拨款和付款记录。",
      "新的聯邦撥款法案須經參眾兩院通過，並依憲法程序成為法律。接著可以核查部門的撥款和付款記錄。",
    ],
  },
] as const;
export const request = pledge.steps[1];
