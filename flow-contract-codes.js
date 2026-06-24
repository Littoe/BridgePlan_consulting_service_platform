/**
 * 合同编码生成（见 合同参考/合同编码方式.md）
 * QS + 【1】 + 【2】 + 【3】 + 【4】
 */
import { getPackageDef } from "./flow-packages.js?v=20260624a";
import { nameToInitials } from "./flow-pinyin.js?v=20260624a";

/** @typedef {'02'|'04'|'05'|'06'} ContractTypeCode */

/** @param {string} packageId */
export function packageTypeCode(packageId) {
  switch (packageId) {
    case "1v1":
      return "A";
    case "quiz_pro":
      return "B";
    case "crystal":
      return "D1";
    case "silver":
      return "D2";
    case "gold":
      return "D3";
    default:
      return "D1";
  }
}

/** @param {import('./flow-state.js').FlowState} state */
function isAdult(state) {
  return state.a.visitorIsAdult || state.a.visitorAge === "25以上" || state.a.grade === "本科生";
}

/**
 * 【3】签订对象姓名首字母：未成年=来访大写+家长小写；成年=来访大写
 * @param {import('./flow-state.js').FlowState} state
 */
export function contractNameInitials(state) {
  const adult = isAdult(state);
  let part = nameToInitials(state.a.visitorName, "upper");
  if (!adult && state.a.parentName) {
    part += nameToInitials(state.a.parentName, "lower");
  }
  return part || "X";
}

/**
 * 【4】日期：年后两位+月+日
 * @param {string} [isoOrDate] YYYY-MM-DD 或 ISO
 */
export function contractDateSuffix(isoOrDate) {
  const d = isoOrDate ? new Date(isoOrDate) : new Date();
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return formatYmdSuffix(now);
  }
  return formatYmdSuffix(d);
}

function formatYmdSuffix(d) {
  const y = String(d.getFullYear()).slice(-2);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

/**
 * @param {import('./flow-state.js').FlowState} state
 * @param {ContractTypeCode} typeCode
 * @param {string} [signDate] 签订日期 YYYY-MM-DD
 */
export function generateContractCode(state, typeCode, signDate) {
  const date = signDate || state.a.visitDate || state.meta?.orderCreatedAt?.slice(0, 10) || "";
  let code = `QS${typeCode}`;
  if (typeCode === "02") {
    code += packageTypeCode(state.packageId);
  }
  code += contractNameInitials(state);
  code += contractDateSuffix(date);
  return code;
}

/** @param {import('./flow-state.js').FlowState} state */
export function formatCnDate(isoOrDate) {
  const d = isoOrDate ? new Date(isoOrDate) : new Date();
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

/** @param {import('./flow-state.js').FlowState} state */
export function buildOrderAttachmentTable(state) {
  const pkg = getPackageDef(state.packageId);
  if (!pkg) return "（未选择套餐）";
  const total = state.a.deposit?.totalPrice || 0;
  const deposit = state.a.deposit?.amount || 0;
  const remaining = state.b.remaining?.amount || 0;
  const payMode = pkg.fullPaymentUpfront
    ? `**收费方式：** 一次性全款支付 ¥${total}（本套餐无定金、无尾款）`
    : `**收费方式：** 定金-尾款二段式\n- 定金（10%）：¥${deposit}\n- 尾款（服务启动前结清）：¥${remaining}\n- 合约总额：¥${total}`;
  return `| 勾选 | 产品名称 | 规格/说明 | 标准价（元） | 实付（元） |
| --- | --- | --- | --- | --- |
| ☑ | ${pkg.label} | ${pkg.summary || ""} | ${total} | ${total} |

**合计应付：** ¥${total}

${payMode}`;
}
