/**
 * 套餐定义与流程步骤管线（随套餐变化）
 */

export const BRAND = {
  companyLine: "千殊教育 TrillionSage",
  title: "桥梁计划",
  slogan: "—— 响应国家号召，培养未来高科技人才 ——",
  logoRel: "./assets/千殊logo.png",
};

export const GRADE_OPTIONS = ["高一学生", "高二学生", "高三学生", "本科生", "其它"];

export const CONSULT_TYPE_OPTIONS = [
  "大学专业信息咨询",
  "留学信息咨询",
  "竞赛信息咨询",
  "职业规划信息咨询",
  "其它",
];

export const OVERTIME_OPTIONS = ["0.5课时", "1课时", "1.5课时"];

/** 加时规则：每 0.5 课时加时费 500 元，最多 2 课时 */
export const OVERTIME_FEE_PER_HALF = 500;
export const OVERTIME_MAX_UNITS = 2;
/** 加时可选课时（0.5 步进，最多 2 课时） */
export const OVERTIME_UNIT_OPTIONS = [0.5, 1, 1.5, 2];

/** 单次咨询默认时长：1 课时 = 50 分钟（40min 学生学长 1v1 + 10min 家长学长） */
export const DEFAULT_SESSION_MINUTES = 50;

/** @param {number} units 加时课时数 */
export function calcOvertimeFee(units) {
  const u = Number(units) || 0;
  return Math.round((u / 0.5) * OVERTIME_FEE_PER_HALF);
}

/**
 * 二级专业名单（与 data/专业分类.md、match_config_four_factor.json 一致）
 * 用于「推荐前五专业」可选项（仅二级专业）。
 */
export const LEVEL2_MAJORS = [
  { id: "L2a", name: "数学与统计学" },
  { id: "L2b", name: "物理与天文学" },
  { id: "L2c", name: "计算机与数据科学" },
  { id: "L2d", name: "化学与化工" },
  { id: "L2e", name: "生物科学与工程" },
  { id: "L2f", name: "电子信息" },
  { id: "L2g", name: "材料与能源制造" },
  { id: "L2h", name: "力学与机械" },
  { id: "L2i", name: "核与兵器" },
  { id: "L2j", name: "电气与自动化" },
  { id: "L2k", name: "航空航天技术" },
  { id: "L2l", name: "医疗制药与食品" },
  { id: "L2m", name: "地理与行星" },
  { id: "L2n", name: "环境工程" },
  { id: "L2o", name: "土木水利" },
  { id: "L2p", name: "交通与安全" },
  { id: "L2q", name: "心理学" },
];

export const RECOMMEND_MAX = 5;

/** @param {string[]} ids @returns {string} 形如「数学与统计学、电子信息」 */
export function majorNamesFromIds(ids) {
  if (!Array.isArray(ids)) return "";
  const map = Object.fromEntries(LEVEL2_MAJORS.map((m) => [m.id, m.name]));
  return ids.map((id) => map[id] || id).filter(Boolean).join("、");
}

export const AGE_OPTIONS = [
  ...Array.from({ length: 12 }, (_, i) => String(14 + i)),
  "25以上",
];

export const MINUTE_OPTIONS = [0, 15, 30, 45];

export const DEPOSIT_NOTICE = [
  "本表所涉及的10%款项性质为法律规定的「定金」。",
  "若因客户个人原因放弃本次咨询，该定金不予退还；",
  "若因本公司原因未能提供对应教育产品，本公司将双倍返还定金。",
];

/** @typedef {'visitor'|'staff'|'both'} FillRole */

/**
 * @typedef {object} PackageDef
 * @property {string} id
 * @property {string} label
 * @property {number} [price]
 * @property {number} [priceMin]
 * @property {number} [priceMax]
 * @property {number[]} [priceTiers]
 * @property {boolean} fullPaymentUpfront
 * @property {{ quiz?: boolean, recommend?: boolean, consultCount?: number, psych?: boolean }} includes
 * @property {string} summary
 */

/** @type {Record<string, PackageDef>} */
export const PACKAGES = {
  "1v1": {
    id: "1v1",
    label: "1v1专业咨询",
    priceMin: 1499,
    priceMax: 1899,
    priceTiers: [1499, 1699, 1899],
    fullPaymentUpfront: false,
    includes: { quiz: false, recommend: false, consultCount: 1, psych: false },
    summary: "985 金牌硕博学长 1v1 专业咨询，提供大学专业与行业前沿信息。",
  },
  quiz_pro: {
    id: "quiz_pro",
    label: "数理素质测验套餐【专业版】",
    price: 499,
    fullPaymentUpfront: true,
    includes: { quiz: true, recommend: true, consultCount: 0, psych: false },
    summary: "14 维数理素质全景测验 + 专业推荐（含测验与 Top5 推荐）。",
  },
  crystal: {
    id: "crystal",
    label: "教育规划【水晶套餐】",
    price: 1999,
    fullPaymentUpfront: false,
    includes: { quiz: true, recommend: true, consultCount: 1, psych: false },
    summary: "专业版测验与推荐 + 1 次 1v1 学长咨询卡。",
  },
  silver: {
    id: "silver",
    label: "教育规划【白银套餐】",
    price: 2499,
    fullPaymentUpfront: false,
    includes: { quiz: true, recommend: true, consultCount: 1, psych: true },
    summary: "专业版测验与推荐 + 1 次咨询卡 + 联盟北大心理辅导卡。",
  },
  gold: {
    id: "gold",
    label: "教育规划【黄金套餐】",
    price: 4799,
    fullPaymentUpfront: false,
    includes: { quiz: true, recommend: true, consultCount: 3, psych: true },
    summary: "专业版测验与推荐 + 3 次咨询卡 + 联盟北大心理辅导卡。",
  },
};

export const PACKAGE_LIST = Object.values(PACKAGES);

/**
 * @typedef {object} FlowStepDef
 * @property {string} id
 * @property {'a'|'b'|'c'} phase
 * @property {string} title
 * @property {string} [subtitle]
 * @property {FillRole} fillRole
 */

/** @param {string} packageId */
export function getPackageDef(packageId) {
  return PACKAGES[packageId] || null;
}

/** @param {PackageDef} pkg @param {number} [priceTier] */
export function resolvePackagePrice(pkg, priceTier) {
  if (!pkg) return 0;
  if (pkg.price != null) return pkg.price;
  if (priceTier != null) return priceTier;
  return pkg.priceTiers?.[0] ?? pkg.priceMin ?? 0;
}

/** @param {PackageDef} pkg @param {number} totalPrice */
export function calcDepositAmount(pkg, totalPrice) {
  if (!pkg || pkg.fullPaymentUpfront) return 0;
  return Math.round(totalPrice * 0.1);
}

/** @param {PackageDef} pkg @param {number} totalPrice @param {number} depositPaid */
export function calcRemainingAmount(pkg, totalPrice, depositPaid) {
  if (!pkg) return 0;
  if (pkg.fullPaymentUpfront) return 0;
  return Math.max(0, totalPrice - depositPaid);
}

/** @param {string} packageId */
export function buildStepPipeline(packageId) {
  const pkg = getPackageDef(packageId);
  if (!pkg) return [];

  /** @type {FlowStepDef[]} */
  const steps = [
    {
      id: "a-intake",
      phase: "a",
      title: "来访信息与套餐确认",
      subtitle: "填写来访信息并选择套餐，完成本页后进入后续流程",
      fillRole: "both",
    },
    {
      id: "a-consent",
      phase: "a",
      title: "意愿确认",
      subtitle: "来访（未成年含家长）确认了解并自愿参与",
      fillRole: "visitor",
    },
  ];

  if (pkg.fullPaymentUpfront) {
    steps.push({
      id: "a-fullpay",
      phase: "a",
      title: "全款支付确认",
      subtitle: "本套餐无需定金，确认全款已支付",
      fillRole: "staff",
    });
  } else {
    steps.push({
      id: "a-deposit",
      phase: "a",
      title: "定金确认（10%）",
      subtitle: "金额自动计算，仅确认是否已支付",
      fillRole: "staff",
    });
  }

  const consultCount = pkg.includes.consultCount || 0;

  // 「双方拟定咨询时间」已合并进每次咨询的「事前确认」步骤（见 b-consult-i-pre）

  if (!pkg.fullPaymentUpfront) {
    steps.push({
      id: "b-remaining",
      phase: "b",
      title: "剩余款项确认",
      fillRole: "staff",
    });
  }

  if (pkg.includes.quiz) {
    steps.push({
      id: "b-quiz",
      phase: "b",
      biz: "quiz",
      title: "数理素质测验【专业版】",
      subtitle: "我方记录测验与专业推荐，由来访确认是否完成",
      fillRole: "both",
    });
  }

  const n = consultCount;
  for (let i = 1; i <= n; i++) {
    steps.push({
      id: `b-consult-${i}-pre`,
      phase: "b",
      biz: "consult",
      title: `咨询 ${i} · 拟定时间与事前确认`,
      subtitle: "双方拟定咨询时间并确认事前事项（双方确认）",
      fillRole: "both",
    });
    steps.push({
      id: `b-consult-${i}-post`,
      phase: "b",
      biz: "consult",
      title: `咨询 ${i} · 事后确认`,
      subtitle: "我方记录咨询情况，由来访确认是否完成",
      fillRole: "both",
    });
  }

  if (pkg.includes.psych) {
    steps.push({
      id: "b-psych",
      phase: "b",
      biz: "psych",
      title: "联盟心理辅导",
      fillRole: "staff",
    });
  }

  steps.push(
    { id: "c-checklist", phase: "c", title: "服务完成检验", fillRole: "staff" },
    { id: "c-gifts", phase: "c", title: "赠送产品", fillRole: "staff" },
    {
      id: "c-completion",
      phase: "c",
      title: "服务完成确认",
      subtitle: "由来访确认完成，我方二次确认后全流程完结",
      fillRole: "both",
    }
  );

  return steps;
}

/** @param {string} packageId */
export function buildChecklistItems(packageId) {
  const pkg = getPackageDef(packageId);
  if (!pkg) return [];
  /** @type {{ id: string, label: string }[]} */
  const items = [];
  if (pkg.includes.quiz) {
    items.push({ id: "quiz_done", label: "数理素质测验【专业版】已完成" });
    items.push({ id: "recommend_done", label: "专业推荐（Top5）已呈现并解读" });
  }
  const n = pkg.includes.consultCount || 0;
  for (let i = 1; i <= n; i++) {
    items.push({ id: `consult_${i}_done`, label: `第 ${i} 次 1v1 专业学长咨询已完成` });
  }
  if (pkg.includes.psych) {
    items.push({ id: "psych_done", label: "联盟北大心理辅导已完成" });
  }
  items.push({ id: "payment_done", label: "款项支付（定金/全款及尾款）已结清" });
  return items;
}

/** @param {import('./flow-state.js').FlowState} state */
export function generateWarmClosing(state) {
  const name = state.a.visitorName || "同学";
  const pkg = getPackageDef(state.packageId);
  const pkgLabel = pkg?.label || "教育咨询产品";
  const lines = [
    `${name}，感谢你与「桥梁计划」一路同行。`,
    `你选择的「${pkgLabel}」相关服务已按约定推进并完成确认。愿这份梳理成为你望向未来的一扇窗——不必急于一次看清全部风景，但请相信自己的好奇与步伐。`,
    "千殊教育始终在你需要时，以学术素养与真诚陪伴，为你的下一程蓄力。",
    "祝你在探索中找到心之所向，我们随时欢迎你再回来聊聊。",
  ];
  return lines.join("\n");
}
