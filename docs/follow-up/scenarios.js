// Fixed snapshots from a fictional exchange. A close is independent of a research update.
const sessions = ["2025-02-21", "2025-02-24", "2025-02-25"];
const sectors = {
  materials: ["新材料", "Materials"],
  energy: ["能源", "Energy"],
  freight: ["物流", "Logistics"],
  health: ["医疗", "Health"],
  software: ["软件", "Software"],
};
const stories = [
  {
    id: "EVDM",
    name: ["星帆材料", "Vela Materials"],
    sector: "materials",
    logo: "sail",
    color: "#90c5ff",
    closes: [
      41.6, 42.1, 41.93, 42.8, 43.4, 43.1, 44.1, 43.5, 43.1, 42.3, 42.6, 42.1, 42.7, 42.1, 41.88, 40.52, 40.85,
      39.3,
    ],
    thesis: ["新产线按期交付，才能支撑收入增长。", "Revenue growth depends on timely delivery from the new line."],
    reports: [
      [
        "02-14",
        "Hold",
        ["试产简报", "Pilot update"],
        ["新产线进入试产，毛利率由 31% 降至 28%。", "Pilot production began. Gross margin fell from 31% to 28%."],
        ["扩产有进展，交付仍待验证。", "Capacity is growing but delivery is unproven."],
        ["两家客户是否按期验收？", "Will both customers sign off on time?"],
      ],
      [
        "02-21",
        "Underweight",
        ["项目进度公告", "Project update"],
        [
          "两家客户将验收推迟至下季度，合同金额未变。",
          "Two customers deferred acceptance until next quarter. Contract values are unchanged.",
        ],
        ["收入确认可能延后，但订单尚未取消。", "Revenue may be delayed, though orders remain intact."],
        ["若客户确认新验收日，重新评估交付风险。", "Revisit delivery risk when customers confirm new dates."],
      ],
      [
        "02-25",
        "Sell",
        ["合同变更公告", "Contract update"],
        [
          "一家客户取消首批采购，另一家仍未确认验收日。",
          "One customer cancelled the first order. The other has yet to set a date.",
        ],
        [
          "交付延期已演变为订单流失，增长假设受到挑战。",
          "A delay became a lost order, weakening the growth thesis.",
        ],
        ["核对替代订单金额和退款影响。", "Check replacement orders and refunds."],
      ],
    ],
  },
  {
    id: "NORA",
    name: ["北辰电力", "Northlight Power"],
    sector: "energy",
    logo: "bolt",
    color: "#76dfbf",
    closes: [
      23.2, 23.1, 22.94, 23.4, 23.28, 23.7, 24.4, 23.93, 24.3, 24.01, 23.8, 24, 24.55, 24.3, 24.8, 25.96, 26.52,
      25.88,
    ],
    thesis: ["新增合同能否转化为稳定现金流？", "Can new contracts generate reliable cash flow?"],
    reports: [
      [
        "02-20",
        "Hold",
        ["经营月报", "Monthly update"],
        ["中标项目仍在议价。", "The project was still under negotiation."],
        ["项目回款方式待定。", "Payment terms were unclear."],
        ["等待正式合同。", "Wait for a signed contract."],
      ],
      [
        "02-21",
        "Buy",
        ["签约公告", "Contract filing"],
        [
          "三年供电合同落地，首期预付款已到账。",
          "A three-year power contract was signed and the first advance arrived.",
        ],
        [
          "回款把握提高，后续利润仍取决于履约成本。",
          "Collection looks more certain. Margins still depend on costs.",
        ],
        ["下次季报核对经营现金流与履约成本。", "Check operating cash flow and costs next quarter."],
      ],
    ],
  },
  {
    id: "TIDE",
    name: ["汐港物流", "Tideport Logistics"],
    sector: "freight",
    logo: "wave",
    color: "#b0a1ff",
    closes: [
      18, 17.9, 17.6, 17.75, 17.55, 17.6, 17.37, 17.88, 17.7, 17.78, 17.92, 17.7, 17.87, 17.75, 17.74, 17.8, 17.95,
      18.05,
    ],
    thesis: ["运价回升需要货量配合。", "A freight rate recovery needs volume growth."],
    reports: [
      [
        "02-20",
        "Hold",
        ["经营简报", "Operations"],
        ["货量环比持平。", "Volumes were flat."],
        ["仍需观察运价。", "Rates need monitoring."],
        ["核对最新货量。", "Check volumes."],
      ],
      [
        "02-21",
        "REVIEW",
        ["数据检查", "Data checks"],
        ["收盘价已更新，货量数据缺失。", "The close is available, but shipment volume is missing."],
        [
          "无法验证运价回升。上次的持有评级仅供回顾。",
          "The recovery cannot be verified. The prior Hold is historical.",
        ],
        ["待货量补齐后再判断。", "Reassess when shipment data arrives."],
      ],
      [
        "02-24",
        "Hold",
        ["补充披露", "Supplementary filing"],
        ["缺失货量已补齐，环比增长 1%。", "Missing volumes are in, up 1% month over month."],
        ["货量恢复，运价改善有限。", "Volume recovered but rates barely improved."],
        ["观察下月运价。", "Review rates next month."],
      ],
    ],
  },
  {
    id: "PRSM",
    name: ["棱镜科技", "Prism Tech"],
    sector: "materials",
    logo: "prism",
    color: "#ffc37f",
    closes: [
      62, 62.9, 62.2, 63.7, 63.2, 63.9, 62.5, 61.9, 62.3, 62.1, 61.7, 62.4, 62.2, 62.4, 62.15, 61.7, 64.21, 64.01,
    ],
    thesis: ["原料成本下降有望改善利润。", "Falling input costs could lift margins."],
    reports: [
      [
        "02-20",
        "Hold",
        ["采购披露", "Purchase filing"],
        ["现有原料合同即将到期。", "The input contract expires soon."],
        ["新价格仍不确定。", "New terms are uncertain."],
        ["等待续约价格。", "Watch renewal prices."],
      ],
      [
        "02-24",
        "Overweight",
        ["续约公告", "Renewal filing"],
        ["原料合同续签，采购单价下调 8%。", "The renewed supply contract cuts unit costs by 8%."],
        ["成本压力缓解，仍需确认实际销量。", "Costs eased, but demand still needs checking."],
        ["下季度核对销量和毛利率。", "Review volume and margins next quarter."],
      ],
    ],
  },
  {
    id: "MINT",
    name: ["青禾医疗", "Meadow Health"],
    sector: "health",
    logo: "leaf",
    color: "#97dab2",
    closes: [
      29.4, 29.7, 30.2, 30.6, 30.12, 30.85, 30.97, 30.6, 31.04, 31.17, 30.76, 31.25, 31.13, 31.48, 31.5, 31.92,
      32.14, 32.6,
    ],
    thesis: ["新渠道能否带来持续复购？", "Will the new channel bring repeat orders?"],
    reports: [
      [
        "02-19",
        "Hold",
        ["渠道简报", "Channel update"],
        [
          "首批出货达标，复购数据将在下月披露。",
          "Initial shipments met targets. Repeat orders are due next month.",
        ],
        ["首批出货尚不能证明长期需求。", "Initial shipments do not establish recurring demand."],
        ["核对复购率。", "Check repeat orders."],
      ],
    ],
  },
  {
    id: "QUIL",
    name: ["翎云软件", "Quill Cloud"],
    sector: "software",
    logo: "prism",
    color: "#8edbff",
    closes: [
      11.86, 12.3, 12.63, 12.24, 11.7, 12, 12.1, 12.05, 12.25, 12.04, 12.5, 12.1, 12.43, 12.8, 12.3, 12.7, 13.24,
      13.06,
    ],
    thesis: ["企业客户续约率能否维持在 90% 以上？", "Can enterprise renewals stay above 90%?"],
    reports: [
      [
        "02-21",
        "Hold",
        ["客户简报", "Client update"],
        [
          "上季度续约率为 92%，本季合同尚未全部到期。",
          "Renewals were 92% last quarter. Some contracts are still pending.",
        ],
        ["等待本季完整数据。", "Await the full quarter."],
        ["核对大客户续约情况。", "Check major client renewals."],
      ],
      [
        "02-24",
        "Overweight",
        ["续约快报", "Renewal update"],
        ["本季度企业续约率为 95%。", "Enterprise renewals reached 95% this quarter."],
        ["续约率改善，单客收入仍待披露。", "Renewals improved. Revenue per client is pending."],
        ["等待单客收入披露。", "Check revenue per client."],
      ],
    ],
  },
];
// Expand the compact fixtures into named, dated snapshots once.
for (const stock of stories) {
  stock.reports = stock.reports.map(([date, rating, source, fact, interpretation, next], i) => ({
    date: `2025-${date}`,
    rating,
    source,
    fact,
    interpretation,
    next,
    version: i + 1,
  }));
}
