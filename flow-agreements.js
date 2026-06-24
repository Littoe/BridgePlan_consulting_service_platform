/**
 * 流程中的合同 / 协议 / 阅读须知：定义、环节映射、个性化渲染与交互按钮
 */
import {
  generateContractCode,
  formatCnDate,
  buildOrderAttachmentTable,
} from "./flow-contract-codes.js?v=20260624a";
import { getPackageDef } from "./flow-packages.js?v=20260624a";

/** 最少阅读时间（秒） */
export const MIN_READ_SECONDS = 5;

/** @typedef {{ id:string, title:string, shortTitle:string, file:string, agreeText:string, by:'visitor'|'staff', typeCode:string, requiredDocChecks?:string[] }} AgreementDef */

/** @type {Record<string, AgreementDef>} */
export const AGREEMENTS = {
  privacy: {
    id: "privacy",
    title: "《桥梁计划信息收集及隐私政策》",
    shortTitle: "信息收集及隐私政策",
    file: "./合同参考/桥梁计划信息收集及隐私政策.md",
    agreeText:
      "本人已完整阅读并同意《桥梁计划信息收集及隐私政策》，了解个人信息的收集与使用方式，确认上述信息真实有效。",
    by: "visitor",
    typeCode: "05",
    requiredDocChecks: ["privacy_online"],
  },
  service: {
    id: "service",
    title: "《桥梁计划教育咨询服务协议》",
    shortTitle: "教育咨询服务协议",
    file: "./合同参考/桥梁计划教育咨询服务协议模板.md",
    agreeText:
      "本人（及学员监护人，如适用）已逐条阅读本协议，确认所载个人信息无误，完全理解并同意协议及附件全部内容。",
    by: "visitor",
    typeCode: "02",
    requiredDocChecks: ["svc_a11_any", "svc_a15_all", "svc_online"],
  },
  quiz: {
    id: "quiz",
    title: "《数理素质测验【专业版】阅读须知》",
    shortTitle: "测验阅读须知",
    file: "./合同参考/数理素质测验专业版-阅读须知.md",
    agreeText:
      "本人已完整阅读并同意《数理素质测验【专业版】阅读须知》，知悉测验为辅助工具、结果仅供参考。",
    by: "visitor",
    typeCode: "04",
    requiredDocChecks: ["quiz_online"],
  },
  psych: {
    id: "psych",
    title: "《桥梁计划·联盟心理辅导知情同意与服务须知》",
    shortTitle: "心理辅导知情同意",
    file: "./合同参考/桥梁计划联盟心理辅导知情同意与服务须知（在线版）.md",
    agreeText:
      "本人（及监护人，如适用）已完整阅读并同意《桥梁计划·联盟心理辅导知情同意与服务须知》全部内容。",
    by: "visitor",
    typeCode: "06",
    requiredDocChecks: ["psych_online", "psych_guardian"],
  },
};

const ARTICLE_11 = [
  { id: "a11_1", label: "（1）勾选「我已阅读并同意《桥梁计划教育咨询服务协议》」" },
  { id: "a11_2", label: "（2）使用电子签名、短信验证码、人脸识别等身份认证后确认" },
  { id: "a11_3", label: "（3）完成支付且订单关联本协议版本号" },
  { id: "a11_4", label: "（4）在纸质协议上签字确认（线上流程不适用）" },
];

const ARTICLE_15 = [
  { id: "a15_1", label: "附件一：《订单确认书》" },
  { id: "a15_2", label: "附件二：《免责声明与知情确认书》" },
  { id: "a15_3", label: "附件三：《个人信息处理告知与同意书》" },
  { id: "a15_4", label: "附件四：《产品服务细则》（按所购产品适用）" },
  { id: "a15_5", label: "附件五：《套餐与流程对照表》" },
];

/** 环节 → 协议 id 列表 */
export function agreementIdsForStep(stepId) {
  switch (stepId) {
    case "a-intake":
      return ["privacy"];
    case "a-consent":
      return ["service"];
    case "b-quiz":
      return ["quiz"];
    case "b-psych":
      return ["psych"];
    default:
      return [];
  }
}

export function getAgreement(id) {
  return AGREEMENTS[id] || null;
}

function isAdult(state) {
  return state.a.visitorIsAdult || state.a.visitorAge === "25以上" || state.a.grade === "本科生";
}

function dash(v) {
  const s = String(v ?? "").trim();
  return s || "—";
}

function contactLine(phone, wx, email) {
  const parts = [];
  if (phone) parts.push(`电话 ${phone}`);
  if (wx) parts.push(`微信/QQ ${wx}`);
  if (email) parts.push(`邮箱 ${email}`);
  return parts.length ? parts.join("；") : "—";
}

/** @param {import('./flow-state.js').FlowState} state @param {string} id */
export function getContractCodeForAgreement(state, id) {
  const def = getAgreement(id);
  if (!def) return "";
  const signDate = state.a.visitDate || state.meta?.orderCreatedAt?.slice(0, 10) || "";
  return generateContractCode(state, def.typeCode, signDate);
}

/** @param {import('./flow-state.js').FlowState} state */
function buildPlaceholderMap(state, id) {
  const adult = isAdult(state);
  const signDate = formatCnDate(state.a.visitDate || state.meta?.orderCreatedAt);
  const code = getContractCodeForAgreement(state, id);
  return {
    CONTRACT_CODE: code,
    SIGN_DATE: signDate,
    ORDER_NO: dash(state.meta?.orderNo),
    VISITOR_NAME: dash(state.a.visitorName),
    VISITOR_AGE: dash(state.a.visitorAge),
    VISITOR_GRADE: dash(state.a.grade),
    VISITOR_SCHOOL: dash(state.a.visitorSchool),
    VISITOR_PHONE: dash(state.a.visitorPhone),
    VISITOR_WECHAT_QQ: dash(state.a.visitorWechatQq),
    VISITOR_EMAIL: dash(state.a.visitorEmail),
    PARENT_NAME: adult ? "（来访已成年，不适用）" : dash(state.a.parentName),
    PARENT_RELATION: adult ? "（不适用）" : dash(state.a.parentRelation),
    PARENT_PHONE: adult ? "（不适用）" : dash(state.a.parentPhone),
    PARENT_WECHAT_QQ: adult ? "（不适用）" : dash(state.a.parentWechatQq),
    PARENT_EMAIL: adult ? "（不适用）" : dash(state.a.parentEmail),
    ORDER_TABLE: buildOrderAttachmentTable(state),
    ARTICLE_11_BTNS: buildArticle11Html(state, id),
    ARTICLE_15_BTNS: buildArticle15Html(state, id),
    ONLINE_CONFIRM_PRIVACY: buildOnlineConfirmHtml("privacy", state, id),
    ONLINE_CONFIRM_SERVICE: buildOnlineConfirmHtml("service", state, id),
    ONLINE_CONFIRM_QUIZ: buildOnlineConfirmHtml("quiz", state, id),
    ONLINE_CONFIRM_PSYCH: buildOnlineConfirmHtml("psych", state, id),
  };
}

function docChecks(state, id) {
  return state.agreements?.[id]?.docChecks || {};
}

function btnHtml(id, agreementId, label, checked) {
  return `<button type="button" class="agreement-doc-btn ${checked ? "on" : ""}" data-doc-check="${id}" data-agreement-id="${agreementId}">${checked ? "☑" : "□"} ${escapeHtml(label)}</button>`;
}

function buildArticle11Html(state, agreementId) {
  const checks = docChecks(state, agreementId);
  return `<div class="agreement-doc-btns">${ARTICLE_11.map((b) => btnHtml(b.id, agreementId, b.label, !!checks[b.id])).join("")}</div><p class="agreement-doc-hint">请至少点击确认一种线上签署方式（前 3 项任选其一）。</p>`;
}

function buildArticle15Html(state, agreementId) {
  const checks = docChecks(state, agreementId);
  return `<div class="agreement-doc-btns">${ARTICLE_15.map((b) => btnHtml(b.id, agreementId, b.label, !!checks[b.id])).join("")}</div><p class="agreement-doc-hint">请逐项点击确认已阅读各附件。</p>`;
}

function buildOnlineConfirmHtml(kind, state, agreementId) {
  const checks = docChecks(state, agreementId);
  const adult = isAdult(state);
  const agreedAt = state.agreements?.[agreementId]?.confirmedAt || "";
  const info = `<p class="agreement-auto-info">来访者：<strong>${escapeHtml(dash(state.a.visitorName))}</strong>　手机：${escapeHtml(dash(state.a.visitorPhone))}</p>${adult ? "" : `<p class="agreement-auto-info">监护人：${escapeHtml(dash(state.a.parentName))}　手机：${escapeHtml(dash(state.a.parentPhone))}</p>`}<p class="agreement-auto-info">合同编码：<strong>${escapeHtml(getContractCodeForAgreement(state, agreementId))}</strong>${agreedAt ? `　同意时间：${escapeHtml(agreedAt)}` : ""}</p>`;

  if (kind === "privacy") {
    return `${info}<div class="agreement-doc-btns">${btnHtml("privacy_online", agreementId, "我已阅读并同意《桥梁计划信息收集及隐私政策》全部内容", !!checks.privacy_online)}</div>`;
  }
  if (kind === "service") {
    return `${info}<div class="agreement-doc-btns">${btnHtml("svc_online", agreementId, "本人确认信息无误，完全理解并同意《桥梁计划教育咨询服务协议》及附件", !!checks.svc_online)}</div>`;
  }
  if (kind === "quiz") {
    return `${info}<div class="agreement-doc-btns">${btnHtml("quiz_online", agreementId, "我已阅读并同意上述全部内容", !!checks.quiz_online)}</div>`;
  }
  if (kind === "psych") {
    const rows = [
      btnHtml("psych_online", agreementId, "我已阅读并充分理解本须知全部内容，自愿接受本服务", !!checks.psych_online),
      adult
        ? ""
        : btnHtml("psych_guardian", agreementId, "（未成年人适用）我是来访者监护人，已阅读并代为/共同同意", !!checks.psych_guardian),
      btnHtml("psych_rec_yes", agreementId, "同意录音", !!checks.psych_rec_yes),
      btnHtml("psych_rec_no", agreementId, "不同意录音/录像（不影响接受服务）", !!checks.psych_rec_no),
    ].filter(Boolean);
    return `${info}<div class="agreement-doc-btns">${rows.join("")}</div>`;
  }
  return "";
}

/** 文档内必点按钮是否满足 */
export function docChecksSatisfied(state, id) {
  const def = getAgreement(id);
  if (!def?.requiredDocChecks?.length) return true;
  const checks = docChecks(state, id);
  if (id === "service") {
    const a11 = ARTICLE_11.slice(0, 3).some((b) => checks[b.id]);
    const a15 = ARTICLE_15.every((b) => checks[b.id]);
    return a11 && a15 && !!checks.svc_online;
  }
  if (id === "psych" && !isAdult(state)) {
    return !!checks.psych_online && !!checks.psych_guardian && (!!checks.psych_rec_yes || !!checks.psych_rec_no);
  }
  if (id === "psych") {
    return !!checks.psych_online && (!!checks.psych_rec_yes || !!checks.psych_rec_no);
  }
  return def.requiredDocChecks.every((k) => !!checks[k]);
}

/** @param {import('./flow-state.js').FlowState} state @param {string} id @param {string} checkId */
export function toggleDocCheck(state, id, checkId) {
  if (!state.agreements[id]) state.agreements[id] = { checked: false, confirmedAt: "", docChecks: {} };
  if (!state.agreements[id].docChecks) state.agreements[id].docChecks = {};
  const checks = state.agreements[id].docChecks;
  if (checkId.startsWith("psych_rec_")) {
    checks.psych_rec_yes = checkId === "psych_rec_yes";
    checks.psych_rec_no = checkId === "psych_rec_no";
  } else {
    checks[checkId] = !checks[checkId];
  }
  if (id === "service") {
    checks.svc_a11_any = ARTICLE_11.slice(0, 3).some((b) => checks[b.id]);
    checks.svc_a15_all = ARTICLE_15.every((b) => checks[b.id]);
  }
  return checks;
}

const templateCache = new Map();

async function fetchTemplateText(file) {
  if (templateCache.has(file)) return templateCache.get(file);
  // 使用站点根路径 fetch，避免 import.meta.url 在部分环境下中文路径解析失败
  const path = file.startsWith("./") ? file : `./${file}`;
  const resp = await fetch(path);
  if (!resp.ok) throw new Error(`协议文件读取失败（${resp.status}）：${path}`);
  const text = await resp.text();
  templateCache.set(file, text);
  return text;
}

function personalize(md, map) {
  let out = String(md);
  for (const [k, v] of Object.entries(map)) {
    out = out.split(`{{${k}}}`).join(v);
  }
  return out;
}

/**
 * 读取并渲染协议正文（含个性化填充）
 * @param {string} id
 * @param {import('./flow-state.js').FlowState} state
 */
export async function loadAgreementHtml(id, state) {
  const def = getAgreement(id);
  if (!def) throw new Error("未知协议");
  const raw = await fetchTemplateText(def.file);
  const md = personalize(raw, buildPlaceholderMap(state, id));
  return renderMarkdown(md);
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function inline(s) {
  return escapeHtml(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

function splitRow(r) {
  return r.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}

function renderTable(rows) {
  if (!rows.length) return "";
  const header = splitRow(rows[0]);
  let bodyStart = 1;
  if (rows[1] && /^\|?[\s:|-]+\|?$/.test(rows[1])) bodyStart = 2;
  const thead = `<thead><tr>${header.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead>`;
  const body = rows
    .slice(bodyStart)
    .map((r) => `<tr>${splitRow(r).map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`)
    .join("");
  return `<table class="agreement-table">${thead}<tbody>${body}</tbody></table>`;
}

const LIST_RE = /^(\d+\.\s|[-*]\s|·\s)/;

export function renderMarkdown(md) {
  const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let para = [];
  const flushPara = () => {
    if (para.length) {
      const html = para.map(inline).join("<br />");
      if (html.includes("agreement-doc-btn") || html.includes("agreement-doc-btns")) {
        out.push(html);
      } else {
        out.push(`<p>${html}</p>`);
      }
      para = [];
    }
  };
  let i = 0;
  while (i < lines.length) {
    const t = lines[i].trim();
    if (!t) {
      flushPara();
      i++;
      continue;
    }
    if (t.startsWith("<")) {
      flushPara();
      out.push(t);
      i++;
      continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(t)) {
      flushPara();
      out.push("<hr />");
      i++;
      continue;
    }
    const h = t.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      flushPara();
      out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`);
      i++;
      continue;
    }
    if (t.startsWith("|")) {
      flushPara();
      const tbl = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tbl.push(lines[i].trim());
        i++;
      }
      out.push(renderTable(tbl));
      continue;
    }
    if (t.startsWith(">")) {
      flushPara();
      const bq = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        bq.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      out.push(`<blockquote>${bq.map(inline).join("<br />")}</blockquote>`);
      continue;
    }
    if (LIST_RE.test(t)) {
      flushPara();
      const ordered = /^\d+\.\s/.test(t);
      const items = [];
      while (i < lines.length && LIST_RE.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(LIST_RE, ""));
        i++;
      }
      const tag = ordered ? "ol" : "ul";
      out.push(`<${tag}>${items.map((it) => `<li>${inline(it)}</li>`).join("")}</${tag}>`);
      continue;
    }
    para.push(t);
    i++;
  }
  flushPara();
  return out.join("\n");
}
