/**
 * 流程跟进页 · 步骤表单与侧栏渲染
 */
import {
  AGE_OPTIONS,
  BRAND,
  CONSULT_TYPE_OPTIONS,
  GRADE_OPTIONS,
  MINUTE_OPTIONS,
  PACKAGE_LIST,
  PACKAGES,
  DEPOSIT_NOTICE,
  getPackageDef,
  LEVEL2_MAJORS,
  RECOMMEND_MAX,
  OVERTIME_UNIT_OPTIONS,
  OVERTIME_MAX_UNITS,
  OVERTIME_FEE_PER_HALF,
  calcOvertimeFee,
  majorNamesFromIds,
} from "./flow-packages.js?v=20260624a";
import { computeProgress, isStepComplete, isTerminated, isStepCommitted } from "./flow-state.js?v=20260624a";
import { agreementIdsForStep, getAgreement } from "./flow-agreements.js?v=20260624a";

/**
 * 步骤是否可编辑：仅「正在查看且为当前前沿」的步骤可操作。
 * - 必须是当前查看的步骤（currentStepId）；
 * - 该步骤尚未被提交锁定（保存进度 / 下一步后才锁定，见 req6）；
 * - 其之前的所有步骤均已完成（不能跳着改后面的步骤）；
 * - 服务终止后全部只读。
 * @param {import('./flow-state.js').FlowState} state @param {string} stepId
 */
export function isStepEditable(state, stepId) {
  if (isTerminated(state)) return false;
  if (stepId !== state.currentStepId) return false;
  if (isStepCommitted(state, stepId)) return false;
  const pipeline = computeProgress(state).pipeline;
  const step = pipeline.find((s) => s.id === stepId);
  if (!step) return false;
  return prerequisitesMet(pipeline, step);
}

/**
 * 步骤前置条件（业务环节可同时独立进行）：
 * - 阶段 A：阶段内顺序进行（前置 A 步骤须先完成）；
 * - 阶段 B：A 全部完成后，各业务环节相互独立、可同时操作；
 *   其中「咨询事后确认」需其对应「咨询事前确认」先完成；
 * - 阶段 C：B 全部业务流程完成后方可进入，阶段内顺序进行。
 * @param {Array<{id:string,phase:string,done:boolean}>} pipeline
 * @param {{id:string,phase:string}} step
 */
function prerequisitesMet(pipeline, step) {
  const phase = step.phase;
  if (phase === "a") {
    for (const s of pipeline) {
      if (s.id === step.id) break;
      if (s.phase === "a" && !s.done) return false;
    }
    return true;
  }
  if (phase === "b") {
    if (pipeline.some((s) => s.phase === "a" && !s.done)) return false;
    const m = step.id.match(/^b-consult-(\d+)-post$/);
    if (m) {
      const pre = pipeline.find((s) => s.id === `b-consult-${m[1]}-pre`);
      if (pre && !pre.done) return false;
    }
    return true;
  }
  // phase === "c"：必须走完 A、B 全部流程
  if (pipeline.some((s) => (s.phase === "a" || s.phase === "b") && !s.done)) return false;
  for (const s of pipeline) {
    if (s.id === step.id) break;
    if (s.phase === "c" && !s.done) return false;
  }
  return true;
}

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 本端身份（'staff' | 'visitor'）：决定徽章与文案的称呼口吻 */
let VIEWER = "visitor";

/**
 * 角色徽章：按本端身份调整称呼。
 * - 本端负责的环节标「我方填写 / 您填写」并高亮；
 * - 对端负责的环节：家庭端看我方环节标「引导员填写」，引导员端看家庭环节标「家庭」（本端只读）。
 */
function roleBadge(role) {
  let text;
  if (role === "both") text = "双方确认";
  else if (role === VIEWER) text = VIEWER === "staff" ? "我方填写" : "您填写";
  else if (role === "staff") text = VIEWER === "visitor" ? "引导员填写" : "我方"; // 客户端：我方→引导员填写
  else text = "家庭";
  const own = role === "both" || role === VIEWER ? "role-own" : "role-other";
  return `<span class="role-badge role-${role} ${own}">${text}</span>`;
}

/** @param {import('./flow-state.js').FlowState} state @param {import('./flow-packages.js').FillRole} fieldRole */
function canEdit(state, fieldRole) {
  if (fieldRole === "both") return true;
  return state.role === fieldRole;
}

/** @param {import('./flow-state.js').FlowState} state @param {import('./flow-packages.js').FillRole} fieldRole */
function lockAttr(state, fieldRole) {
  return canEdit(state, fieldRole) ? "" : "disabled";
}

function consentRow(id, label, consent, role, state, editable = true) {
  const checked = consent?.checked ? "checked" : "";
  const at = consent?.confirmedAt ? `<span class="confirm-at">确认于 ${esc(consent.confirmedAt)}</span>` : "";
  const dis = editable && canEdit(state, role) ? "" : "disabled";
  return `
    <label class="consent-row" data-field="${id}">
      <input type="checkbox" data-bind="${id}" ${checked} ${dis} />
      <span class="consent-text">${esc(label)}</span>
      ${roleBadge(role)}
      ${at}
    </label>`;
}

/**
 * 双方确认行：我方 + 来访各一格，需两方都勾选方可推进。
 * @param {string} base 例如 "a.packageConfirmed"，子键为 .staff / .visitor
 */
function dualConsentRow(base, label, dual, state, editable = true) {
  const d = dual || {};
  const both = consentOk(d.staff) && consentOk(d.visitor);
  return `
    <div class="dual-consent ${both ? "dual-ok" : ""}">
      <p class="dual-consent-title">${esc(label)}<span class="dual-consent-tag">双方均需确认</span></p>
      ${consentRow(`${base}.staff`, "我方引导员确认", d.staff, "staff", state, editable)}
      ${consentRow(`${base}.visitor`, VIEWER === "staff" ? "来访方确认" : "本人/家长确认", d.visitor, "visitor", state, editable)}
    </div>`;
}

function consentOk(c) {
  return !!c && c.checked === true && !!c.confirmedAt;
}

/**
 * 协议 / 须知阅读同意门控块：点击标题超链接弹窗阅读，滑到底部并停留 5 秒后方可同意；
 * 未同意前本环节不可进入下一步。
 * @param {import('./flow-state.js').FlowState} state @param {string} stepId
 */
function renderAgreementGate(state, stepId) {
  const ids = agreementIdsForStep(stepId);
  if (!ids.length) return "";
  const rows = ids
    .map((id) => {
      const def = getAgreement(id);
      if (!def) return "";
      const rec = state.agreements?.[id];
      const agreed = consentOk(rec);
      const canAgreeHere = def.by === "both" || state.role === def.by;
      let status;
      if (agreed) {
        status = `<span class="agreement-status ok">✓ 已于 ${esc(rec.confirmedAt)} 阅读并同意</span>`;
      } else if (!canAgreeHere) {
        status = `<span class="agreement-status wait">待${VIEWER === "staff" ? "家庭端" : "本人"}阅读并同意（可点击标题查看全文）</span>`;
      } else {
        status = `<span class="agreement-status todo">未确认 · 点击标题阅读，滑动至全文底部并停留 5 秒后方可同意</span>`;
      }
      return `
        <div class="agreement-item ${agreed ? "agreed" : ""}">
          <span class="agreement-doc-ico">📑</span>
          <div class="agreement-item-main">
            <button type="button" class="agreement-link" data-agreement="${esc(id)}">${esc(def.title)}</button>
            ${status}
          </div>
        </div>`;
    })
    .join("");
  return `
    <div class="agreement-gate" data-step="${esc(stepId)}">
      <p class="agreement-gate-lead">进行下一步前，请点击阅读并同意以下文件：</p>
      ${rows}
    </div>`;
}

function field(label, inner, role, state) {
  return `<div class="field-row">${roleBadge(role)}<label class="field-label">${esc(label)}${inner}</label></div>`;
}

/**
 * 整行铺满的固定大文本框（标题在上、白底大框在下，不可手动调节大小）。
 * 用于「咨询问题」「学长寄语」等需要充分书写空间的字段。
 */
function fieldArea(label, bind, value, placeholder, role, dis) {
  return `<div class="field-row field-row-full">
      <div class="field-area-head">${roleBadge(role)}<span class="field-area-label">${esc(label)}</span></div>
      <textarea class="field-fullarea" data-bind="${bind}" placeholder="${esc(placeholder || "")}" ${dis ? "disabled" : ""}>${esc(value)}</textarea>
    </div>`;
}

function hourSelect(id, value) {
  const opts = Array.from({ length: 11 }, (_, h) => {
    const sel = Number(value) === h ? "selected" : "";
    return `<option value="${h}" ${sel}>${h} 小时</option>`;
  }).join("");
  return `<select data-bind="${id}">${opts}</select>`;
}

function minuteSelect(id, value) {
  const opts = MINUTE_OPTIONS.map((m) => {
    const sel = Number(value) === m ? "selected" : "";
    return `<option value="${m}" ${sel}>${m} 分钟</option>`;
  }).join("");
  return `<select data-bind="${id}">${opts}</select>`;
}

const DURATION_MINUTE_OPTIONS = [0, 10, 15, 20, 30, 40, 45, 50];
function durMinuteSelect(id, value, dis = "") {
  const opts = DURATION_MINUTE_OPTIONS.map((m) => {
    const sel = Number(value) === m ? "selected" : "";
    return `<option value="${m}" ${sel}>${m} 分钟</option>`;
  }).join("");
  return `<select data-bind="${id}" ${dis}>${opts}</select>`;
}

/** @param {import('./flow-state.js').FlowState} state */
export function renderSidebar(state) {
  VIEWER = state.role;
  const progress = computeProgress(state);
  const phaseLabels = { a: "A · 前期意愿", b: "B · 过程跟进", c: "C · 服务完成" };
  const bizLabels = { quiz: "测验业务", consult: "咨询业务", psych: "心理辅导" };
  let lastPhase = "";
  let openBiz = null;
  let items = "";
  for (const step of progress.pipeline) {
    if (step.phase !== lastPhase) {
      if (openBiz) {
        items += "</div>";
        openBiz = null;
      }
      items += `<div class="rail-phase">${phaseLabels[step.phase] || step.phase}</div>`;
      lastPhase = step.phase;
    }
    const biz = step.biz || null;
    if (biz !== openBiz) {
      if (openBiz) items += "</div>";
      if (biz) items += `<div class="rail-biz biz-${biz}"><span class="rail-biz-label">${bizLabels[biz] || biz}</span>`;
      openBiz = biz;
    }
    // req5：当前进度环节（下一步要做的）= 黄框；正在查看的页面 = 蓝框（两者可叠加）
    const cls = [step.done ? "done" : "pending"];
    if (step.active) cls.push("progress-active");
    if (step.id === state.currentStepId) cls.push("viewing");
    const railAgreements = agreementIdsForStep(step.id)
      .map((id) => {
        const def = getAgreement(id);
        if (!def) return "";
        const agreed = consentOk(state.agreements?.[id]);
        return `<span class="rail-agreement-chip ${agreed ? "agreed" : ""}">${esc(def.shortTitle)}${agreed ? " ✓" : ""}</span>`;
      })
      .join("");
    items += `
      <button type="button" class="rail-step ${cls.join(" ")}" data-goto="${step.id}">
        <span class="rail-dot"></span>
        <span class="rail-title">${esc(step.title)}${railAgreements ? `<span class="rail-agreements">${railAgreements}</span>` : ""}</span>
        ${step.done ? '<span class="rail-ok">✓</span>' : ""}
      </button>`;
  }
  if (openBiz) items += "</div>";

  return `
    <div class="rail-card">
      <div class="rail-head">
        <img src="${BRAND.logoRel}" alt="logo" class="rail-logo" />
        <div>
          <div class="rail-brand">${esc(BRAND.companyLine)}</div>
          <div class="rail-slogan">${esc(BRAND.slogan)}</div>
        </div>
      </div>
      <div class="rail-progress">
        <div class="rail-bar"><div class="rail-fill" style="width:${progress.percent}%"></div></div>
        <div class="rail-meta">${progress.doneCount} / ${progress.totalCount} 步 · ${progress.percent}%</div>
      </div>
      <nav class="rail-steps">${items}</nav>
      ${progress.allComplete ? '<p class="rail-done-hint">全流程已完成，可导出完整服务流程表。</p>' : ""}
    </div>`;
}

/** @param {import('./flow-state.js').FlowState} state @param {string} stepId */
export function renderStepPanel(state, stepId) {
  VIEWER = state.role;
  const step = computeProgress(state).pipeline.find((s) => s.id === stepId);
  if (!step) return `<p class="empty-step">未找到步骤。</p>`;

  const pkg = getPackageDef(state.packageId);
  const adult = state.a.visitorIsAdult || state.a.visitorAge === "25以上" || state.a.grade === "本科生";
  const editable = isStepEditable(state, stepId);
  const done = isStepComplete(state, stepId);
  const committed = isStepCommitted(state, stepId);
  const f = (label, inner, role = "both") => field(label, inner, role, state);
  const cr = (id, label, consent, role) => consentRow(id, label, consent, role, state, editable);
  const lk = (role) => (editable && canEdit(state, role) ? "" : "disabled");
  let lockHint = "";
  if (isTerminated(state)) lockHint = '<p class="step-lock-hint">服务已终止，本表为只读状态。</p>';
  else if (committed) lockHint = '<p class="step-lock-hint">本环节已保存锁定，内容不可更改。</p>';
  else if (!editable && step.phase === "c") lockHint = '<p class="step-lock-hint">需先完成步骤 B 的全部业务流程，方可进行服务完成确认。</p>';
  else if (!editable && /^b-consult-\d+-post$/.test(stepId)) lockHint = '<p class="step-lock-hint">请先完成本次咨询的「拟定时间与事前确认」，再进行事后确认。</p>';
  else if (!editable && step.phase === "b") lockHint = '<p class="step-lock-hint">请先完成步骤 A 的基础环节；本业务环节随后可与其它业务环节同时独立办理。</p>';
  else if (!editable) lockHint = '<p class="step-lock-hint">该环节尚未轮到，暂不可操作。请先完成前面的环节。</p>';
  else if (done) lockHint = '<p class="step-save-hint">本环节信息已填妥，点击「保存进度」或「下一步」即锁定确认。</p>';
  // 整段环节归属对端时，本端仅查看进度
  const ownStep = step.fillRole === "both" || step.fillRole === state.role;
  let roleHint = "";
  if (!ownStep && !isTerminated(state)) {
    const other = state.role === "staff" ? "家庭客户" : "我方引导员";
    roleHint = `<p class="step-role-hint">本环节由${other}操作，您可实时查看进度，无需填写。</p>`;
  }
  const header = `
    <header class="step-header">
      <p class="step-phase">步骤 ${step.phase.toUpperCase()}</p>
      <h2 class="step-title">${esc(step.title)}</h2>
      ${step.subtitle ? `<p class="step-sub">${esc(step.subtitle)}</p>` : ""}
      ${roleBadge(step.fillRole)}
      ${done ? '<span class="step-complete-tag">本步已完成</span>' : ""}
      ${lockHint}
      ${roleHint}
    </header>`;

  let body = "";
  switch (stepId) {
    case "a-intake": {
      const parentDis = adult || !(editable && canEdit(state, "visitor")) ? "disabled" : "";
      const opts = PACKAGE_LIST.map(
        (p) => `<option value="${p.id}" ${state.packageId === p.id ? "selected" : ""}>${esc(p.label)} · ¥${p.price ?? `${p.priceMin}-${p.priceMax}`}</option>`
      ).join("");
      let tier = "";
      if (pkg?.priceTiers) {
        tier = f(
          "咨询档位",
          `<select data-bind="priceTier" ${lk("both")}>${pkg.priceTiers.map((t) => `<option value="${t}" ${state.priceTier === t ? "selected" : ""}>¥${t}</option>`).join("")}</select>`,
          "both"
        );
      }
      const titleOpts = ["女士", "男士"]
        .map((t) => `<option value="${t}" ${state.a.parentTitle === t ? "selected" : ""}>${t}</option>`)
        .join("");
      body = `
        <p class="muted-note intake-name-hint"><strong>请填写真实姓名</strong>（与证件一致，用于合同与服务档案，不得使用昵称或化名）。</p>
        <h3 class="intake-sec">一、来访信息</h3>
        ${f("来访日期", `<input type="date" data-bind="a.visitDate" value="${esc(state.a.visitDate)}" ${lk("visitor")} />`, "visitor")}
        ${f("来访姓名（真实姓名）", `<input type="text" data-bind="a.visitorName" value="${esc(state.a.visitorName)}" maxlength="40" placeholder="请填写与证件一致的真实姓名" ${lk("visitor")} />`, "visitor")}
        ${f("来访年龄", `<select data-bind="a.visitorAge" ${lk("visitor")}>${optionHtml(AGE_OPTIONS, state.a.visitorAge)}</select>`, "visitor")}
        ${f("来访年级", `<select data-bind="a.grade" ${lk("visitor")}>${optionHtml(GRADE_OPTIONS, state.a.grade)}</select>`, "visitor")}
        ${f("就读学校", `<input type="text" data-bind="a.visitorSchool" value="${esc(state.a.visitorSchool)}" placeholder="请填写当前就读学校全称" ${lk("visitor")} />`, "visitor")}
        ${f("联系电话", `<input type="tel" data-bind="a.visitorPhone" value="${esc(state.a.visitorPhone)}" placeholder="手机或固话" ${lk("visitor")} />`, "visitor")}
        ${f("微信 / QQ", `<input type="text" data-bind="a.visitorWechatQq" value="${esc(state.a.visitorWechatQq)}" placeholder="至少填写一种常用联系方式" ${lk("visitor")} />`, "visitor")}
        ${f("电子邮箱", `<input type="email" data-bind="a.visitorEmail" value="${esc(state.a.visitorEmail)}" placeholder="选填微信/QQ或邮箱至少一项" ${lk("visitor")} />`, "visitor")}
        <label class="consent-row inline-check">
          <input type="checkbox" data-bind="a.visitorIsAdult" ${state.a.visitorIsAdult ? "checked" : ""} ${lk("visitor")} />
          <span>来访已成年（免填家长信息）</span>
        </label>
        ${f("家长姓名（真实姓名）", `<input type="text" data-bind="a.parentName" value="${esc(state.a.parentName)}" placeholder="请填写家长真实姓名" ${parentDis} />`, "visitor")}
        ${f("家长称谓", `<select data-bind="a.parentTitle" ${parentDis}><option value="">— 请选择 —</option>${titleOpts}</select>`, "visitor")}
        ${f("来访与家长关系", `<input type="text" data-bind="a.parentRelation" value="${esc(state.a.parentRelation)}" ${parentDis} />`, "visitor")}
        ${f("家长联系电话", `<input type="tel" data-bind="a.parentPhone" value="${esc(state.a.parentPhone)}" ${parentDis} />`, "visitor")}
        ${f("家长微信 / QQ", `<input type="text" data-bind="a.parentWechatQq" value="${esc(state.a.parentWechatQq)}" ${parentDis} />`, "visitor")}
        ${f("家长电子邮箱", `<input type="email" data-bind="a.parentEmail" value="${esc(state.a.parentEmail)}" ${parentDis} />`, "visitor")}
        <h3 class="intake-sec">二、套餐选择</h3>
        ${f("套餐选择", `<select data-bind="packageId" ${lk("both")}>${opts}</select>`, "both")}
        ${tier}
        <p class="pkg-summary">${esc(pkg?.summary || "")}</p>
        <p class="price-hint">合约总额：<strong>¥${state.a.deposit.totalPrice}</strong>
          ${pkg?.fullPaymentUpfront ? "（本套餐全款支付，无定金）" : ` · 定金 10%：<strong>¥${state.a.deposit.amount}</strong>`}
        </p>
        ${dualConsentRow("a.packageConfirmed", "双方确认以上来访信息、套餐与金额无误。", state.a.packageConfirmed, state, editable)}`;
      break;
    }

    case "a-consent": {
      const svcAgreed = consentOk(state.agreements?.service);
      const consentDis = !svcAgreed || !(editable && canEdit(state, "visitor")) ? "disabled" : "";
      body = `
        ${svcAgreed ? "" : '<p class="step-lock-hint">请先阅读并同意上方《桥梁计划教育咨询服务协议》，确认信息无误后方可进行意愿确认。</p>'}
        <label class="consent-row" data-field="a.visitorConsent">
          <input type="checkbox" data-bind="a.visitorConsent" ${state.a.visitorConsent?.checked ? "checked" : ""} ${consentDis} />
          <span class="consent-text">本人已了解套餐内容与服务流程，自愿参与并确认以上信息属实。</span>
          ${roleBadge("visitor")}
          ${state.a.visitorConsent?.confirmedAt ? `<span class="confirm-at">确认于 ${esc(state.a.visitorConsent.confirmedAt)}</span>` : ""}
        </label>
        ${adult ? '<p class="muted-note">来访已成年，无需家长确认。</p>' : `
        <label class="consent-row" data-field="a.parentConsent">
          <input type="checkbox" data-bind="a.parentConsent" ${state.a.parentConsent?.checked ? "checked" : ""} ${consentDis} />
          <span class="consent-text">家长已了解套餐内容与服务流程，同意孩子参与并配合后续安排。</span>
          ${roleBadge("visitor")}
          ${state.a.parentConsent?.confirmedAt ? `<span class="confirm-at">确认于 ${esc(state.a.parentConsent.confirmedAt)}</span>` : ""}
        </label>`}`;
      break;
    }

    case "a-deposit":
      body = `
        <p class="price-hint">应付定金（自动计算 10%）：<strong>¥${state.a.deposit.amount}</strong> / 合约总额 ¥${state.a.deposit.totalPrice}</p>
        ${f("定金支付日期", `<input type="date" data-bind="a.deposit.paidDate" value="${esc(state.a.deposit.paidDate)}" ${lk("staff")} />`, "staff")}
        ${f("支付订单号", `<input type="text" data-bind="a.deposit.payOrderNo" value="${esc(state.a.deposit.payOrderNo)}" placeholder="由我方录入交易/订单号" ${lk("staff")} />`, "staff")}
        ${cr("a.deposit.paid", "已确认客户定金 ¥" + state.a.deposit.amount + " 已到账（支付在其它渠道完成，此处仅确认）。", state.a.deposit.paid, "staff")}
        <div class="legal-note"><strong>【定金重要提示】</strong><br />${DEPOSIT_NOTICE.map(esc).join("<br />")}</div>`;
      break;

    case "a-fullpay":
      body = `
        <p class="price-hint">应付全款：<strong>¥${state.a.fullPayment.amount}</strong>（本套餐无需定金）</p>
        ${f("全款支付日期", `<input type="date" data-bind="a.fullPayment.paidDate" value="${esc(state.a.fullPayment.paidDate)}" ${lk("staff")} />`, "staff")}
        ${f("支付订单号", `<input type="text" data-bind="a.fullPayment.payOrderNo" value="${esc(state.a.fullPayment.payOrderNo)}" placeholder="由我方录入交易/订单号" ${lk("staff")} />`, "staff")}
        ${cr("a.fullPayment.paid", "已确认客户全款 ¥" + state.a.fullPayment.amount + " 已到账。", state.a.fullPayment.paid, "staff")}`;
      break;

    case "b-schedule": {
      const s = state.b.schedule;
      const slotRows = (s.slots || [])
        .map(
          (sl, i) => `
          <div class="schedule-slot">
            <span class="slot-no">第 ${i + 1} 次咨询</span>
            ${f("拟定日期", `<input type="date" data-bind="b.schedule.slots.${i}.date" value="${esc(sl.date)}" ${lk("both")} />`, "both")}
            ${f("拟定时间", `<input type="time" data-bind="b.schedule.slots.${i}.time" value="${esc(sl.time)}" ${lk("both")} />`, "both")}
          </div>`
        )
        .join("");
      body = `
        <p class="muted-note">由我方引导员与学长、家长学生沟通后拟定各次咨询时间；双方确认后再结清剩余款项。</p>
        <div class="schedule-list">${slotRows}</div>
        ${f("时间沟通备注", `<textarea data-bind="b.schedule.note" rows="2" placeholder="如：与王学长确认周末晚间可行" ${lk("both")}>${esc(s.note)}</textarea>`, "both")}
        ${cr("b.schedule.confirmed", "双方已就以上咨询时间达成一致。", s.confirmed, "both")}`;
      break;
    }

    case "b-remaining":
      body = `
        <p class="price-hint">应付尾款：<strong>¥${state.b.remaining.amount}</strong></p>
        ${f("尾款支付日期", `<input type="date" data-bind="b.remaining.paidDate" value="${esc(state.b.remaining.paidDate)}" ${lk("staff")} />`, "staff")}
        ${f("支付订单号", `<input type="text" data-bind="b.remaining.payOrderNo" value="${esc(state.b.remaining.payOrderNo)}" placeholder="由我方录入交易/订单号" ${lk("staff")} />`, "staff")}
        ${cr("b.remaining.paid", "已确认尾款 ¥" + state.b.remaining.amount + " 已到账。", state.b.remaining.paid, "staff")}`;
      break;

    case "b-quiz": {
      const selected = state.b.quiz.top5MajorIds || [];
      const atMax = selected.length >= RECOMMEND_MAX;
      const majorChecks = LEVEL2_MAJORS.map((m) => {
        const on = selected.includes(m.id);
        const dis = !(editable && canEdit(state, "staff")) || (!on && atMax) ? "disabled" : "";
        return `<label class="major-pick ${on ? "on" : ""}">
            <input type="checkbox" data-major="${m.id}" ${on ? "checked" : ""} ${dis} />
            <span>${esc(m.name)}</span>
          </label>`;
      }).join("");
      const linkHint = state.b.quiz.resultLink
        ? ""
        : `<button type="button" class="btn-import-quiz" data-action="import-quiz" ${editable && canEdit(state, "staff") ? "" : "disabled"}>从最近专业版测验结果导入</button>`;
      body = `
        ${f("测验日期", `<input type="date" data-bind="b.quiz.quizDate" value="${esc(state.b.quiz.quizDate)}" ${lk("staff")} />`, "staff")}
        ${f("测验时间", `<input type="time" data-bind="b.quiz.quizTime" value="${esc(state.b.quiz.quizTime)}" ${lk("staff")} />`, "staff")}
        ${f("测验结果链接", `<input type="url" data-bind="b.quiz.resultLink" value="${esc(state.b.quiz.resultLink)}" placeholder="导出结果 PDF 后自动写入，或手动粘贴 https://" ${lk("staff")} />`, "staff")}
        ${linkHint}
        <p class="muted-note">推荐前五专业（二级专业，最多选 ${RECOMMEND_MAX} 项，已选 ${selected.length}）：</p>
        <div class="major-pick-grid">${majorChecks}</div>
        ${selected.length ? `<p class="price-hint">已选：<strong>${esc(majorNamesFromIds(selected))}</strong></p>` : ""}
        ${cr("b.quiz.completed", "本人确认：测验与专业推荐服务已完成并已收到。", state.b.quiz.completed, "visitor")}`;
      break;
    }

    default: {
      const cm = stepId.match(/^b-consult-(\d+)-(pre|post)$/);
      if (cm) {
        const c = state.b.consults[Number(cm[1]) - 1];
        if (!c) break;
        if (cm[2] === "pre") {
          const pi = cm[1] - 1;
          body = `
            <p class="muted-note">由我方与学长、家长学生沟通后拟定本次咨询时间，双方确认后再进行。</p>
            ${f("咨询事项", `<select data-bind="b.consults.${pi}.consultType" ${lk("staff")}>${optionHtml(CONSULT_TYPE_OPTIONS, c.consultType)}</select>`, "staff")}
            ${f("咨询专业", `<input type="text" data-bind="b.consults.${pi}.consultMajor" value="${esc(c.consultMajor)}" ${lk("staff")} />`, "staff")}
            ${f("咨询学长", `<input type="text" data-bind="b.consults.${pi}.consultMentor" value="${esc(c.consultMentor)}" ${lk("staff")} />`, "staff")}
            ${f("拟定咨询日期", `<input type="date" data-bind="b.consults.${pi}.consultDate" value="${esc(c.consultDate)}" ${lk("staff")} />`, "staff")}
            ${f("拟定咨询时间", `<input type="time" data-bind="b.consults.${pi}.consultTime" value="${esc(c.consultTime)}" ${lk("staff")} />`, "staff")}
            ${f("咨询方式", `<input type="text" data-bind="b.consults.${pi}.consultMethod" value="${esc(c.consultMethod)}" ${lk("staff")} />`, "staff")}
            ${fieldArea("咨询问题（由家庭客户填写，供学长准备）", `b.consults.${pi}.consultQuestions`, c.consultQuestions, "家长 / 学生填写想了解的问题", "visitor", lk("visitor") === "disabled")}
            ${dualConsentRow(`b.consults.${pi}.preConfirmed`, "双方已就以上咨询时间与事前事项达成一致。", c.preConfirmed, state, editable)}`;
        } else {
          const idx = cm[1] - 1;
          const staffEditable = editable && canEdit(state, "staff");
          const sd = staffEditable ? "" : "disabled";
          const isYes = c.overtimeFlag === "yes";
          const isNo = c.overtimeFlag === "no";
          const fee = calcOvertimeFee(c.overtimeUnits);
          const unitOpts = OVERTIME_UNIT_OPTIONS.map(
            (u) => `<option value="${u}" ${Number(c.overtimeUnits) === u ? "selected" : ""}>${u} 课时</option>`
          ).join("");
          const overtimeDetail = isYes
            ? `
            <div class="overtime-detail">
              ${f(`加时课时（最多 ${OVERTIME_MAX_UNITS} 课时）`, `<select data-bind="b.consults.${idx}.overtimeUnits" ${sd}><option value="0">— 请选择 —</option>${unitOpts}</select>`, "staff")}
              <p class="price-hint">加时费用（每 0.5 课时 ¥${OVERTIME_FEE_PER_HALF}）：<strong>¥${fee}</strong></p>
              ${f("加时款支付订单号", `<input type="text" data-bind="b.consults.${idx}.overtimePayOrderNo" value="${esc(c.overtimePayOrderNo)}" placeholder="由我方录入交易/订单号" ${sd} />`, "staff")}
              ${cr(`b.consults.${idx}.overtimePaid`, "已确认结清本次加时款项 ¥" + fee + "。", c.overtimePaid, "staff")}
            </div>`
            : "";
          body = `
            <div class="field-row">${roleBadge("staff")}<span class="field-label">实际咨询时长</span>
              <div class="duration-row">${hourSelect(`b.consults.${idx}.durationHours`, c.durationHours)} ${durMinuteSelect(`b.consults.${idx}.durationMinutes`, c.durationMinutes, sd)}</div>
              <p class="muted-note">默认 1 课时（50 分钟 = 40 分钟学生学长 1v1 + 10 分钟家长学长）。</p>
            </div>
            <div class="field-row">${roleBadge("staff")}<span class="field-label">是否加时</span>
              <div class="ot-btns">
                <button type="button" class="ot-btn ${isYes ? "on" : ""}" data-overtime="yes" data-consult="${idx}" ${sd}>已加时</button>
                <button type="button" class="ot-btn ${isNo ? "on" : ""}" data-overtime="no" data-consult="${idx}" ${sd}>未加时</button>
              </div>
            </div>
            ${overtimeDetail}
            ${f("咨询视频/音频记录", `<input type="text" data-bind="b.consults.${idx}.recording" value="${esc(c.recording)}" ${lk("staff")} />`, "staff")}
            ${fieldArea("学长寄语", `b.consults.${idx}.mentorMessage`, c.mentorMessage, "学长寄语，供来访留念", "staff", lk("staff") === "disabled")}
            ${cr(`b.consults.${idx}.postConfirmed`, "本人确认：本次咨询已完成。", c.postConfirmed, "visitor")}`;
        }
        break;
      }
      if (stepId === "b-psych") {
        const p = state.b.psych;
        body = `
          ${f("心理咨询师", `<input type="text" data-bind="b.psych.counselor" value="${esc(p.counselor)}" ${lk("staff")} />`, "staff")}
          ${f("辅导日期", `<input type="date" data-bind="b.psych.sessionDate" value="${esc(p.sessionDate)}" ${lk("staff")} />`, "staff")}
          ${f("辅导时间", `<input type="time" data-bind="b.psych.sessionTime" value="${esc(p.sessionTime)}" ${lk("staff")} />`, "staff")}
          <div class="duration-row">${f("辅导时长", `${hourSelect("b.psych.durationHours", p.durationHours)} ${minuteSelect("b.psych.durationMinutes", p.durationMinutes)}`, "staff")}</div>
          ${cr("b.psych.completed", "联盟心理辅导已完成。", p.completed, "staff")}`;
        break;
      }
      if (stepId === "c-checklist") {
        body = `
          <p class="muted-note">依据套餐自动生成本次服务检验项，请我方逐项勾选确认。</p>
          <p class="price-hint">总咨询时长（自动合计）：<strong>${state.c.totalDurationHours} 小时 ${state.c.totalDurationMinutes} 分钟</strong></p>
          ${f("加时时长", `<input type="text" data-bind="c.totalOvertime" value="${esc(state.c.totalOvertime)}" placeholder="例：0.5 课时" ${lk("staff")} />`, "staff")}
          <div class="checklist">${state.c.checklist
            .map((item, i) =>
              cr(`c.checklist.${i}`, item.label, { checked: item.checked, confirmedAt: item.confirmedAt }, "staff")
            )
            .join("")}</div>`;
        break;
      }
      if (stepId === "c-gifts") {
        body = f("赠送产品", `<textarea data-bind="c.gifts" rows="3" placeholder="例：体验版复盘说明（电子版）" ${lk("staff")}>${esc(state.c.gifts)}</textarea>`, "staff");
        break;
      }
      if (stepId === "c-completion") {
        const clientDone =
          consentOk(state.c.visitorCompletion) && (adult || consentOk(state.c.parentCompletion));
        body = `
          <p class="muted-note">第一步：请来访方确认全部约定服务已完成；第二步：由我方引导员二次确认后，全流程完结。</p>
          ${cr("c.visitorCompletion", "来访确认：全部约定服务已完成，信息无误。", state.c.visitorCompletion, "visitor")}
          ${adult ? "" : cr("c.parentCompletion", "家长确认：同意本次服务完结。", state.c.parentCompletion, "visitor")}
          <div class="staff-final ${clientDone ? "" : "staff-final-wait"}">
            ${clientDone ? "" : '<p class="muted-note">（待来访方完成确认后，我方方可二次确认）</p>'}
            ${consentRow("c.staffFinalConfirmed", "我方二次确认：服务流程全部完结。", state.c.staffFinalConfirmed, "staff", state, editable && clientDone)}
          </div>`;
        break;
      }
      break;
    }
  }

  const gate = renderAgreementGate(state, stepId);
  return `<section class="step-panel" data-step="${stepId}">${header}<div class="step-body">${gate}${body}</div></section>`;
}

function optionHtml(options, current, withEmpty = true) {
  const head = withEmpty ? '<option value="">— 请选择 —</option>' : "";
  const body = options
    .map((o) => `<option value="${esc(o)}" ${o === current ? "selected" : ""}>${esc(o)}</option>`)
    .join("");
  return head + body;
}

/** @param {import('./flow-state.js').FlowState} state */
export function renderMainHeader(state) {
  VIEWER = state.role;
  const pkg = PACKAGES[state.packageId];
  const m = state.meta || {};
  const isStaff = state.role === "staff";
  const subLine = isStaff
    ? `${esc(BRAND.companyLine)} · 当前身份：<strong>我方引导员</strong>`
    : "<strong>来访家庭端</strong>";
  const intro = isStaff
    ? "您看到的是「我方引导员端」：标有「我方」的环节由您操作；「家庭」环节由来访方填写。进度与内容双方实时同步。"
    : "您看到的是「家庭端」：标有「您填写」的环节请您完成；其余由引导员推进。进度与内容实时同步刷新。";
  const endLabel = isStaff ? "我方引导员端" : "来访家庭端";
  // 左框：身份卡（精简冗余，仅保留端别、来访、引导员/单号），重点突出当前套餐
  const identityBox = `
    <section class="mh-box mh-identity role-end-${state.role}">
      <p class="mh-end-label">${endLabel}</p>
      <p class="mh-visitor">来访：<strong>${esc(state.a.visitorName || "—")}</strong></p>
      <div class="mh-pkg-card">
        <span class="mh-pkg-label">当前套餐</span>
        <strong class="mh-pkg-name">${esc(pkg?.label || "未选择")}</strong>
      </div>
      <p class="mh-meta">引导员：<strong>${esc(m.guideName || "（待设置）")}</strong>${m.orderNo ? ` · 单号 ${esc(m.orderNo)}` : ""}</p>
    </section>`;
  // 右框：服务流程跟进
  const serviceBox = `
    <section class="mh-box mh-service">
      <img src="${BRAND.logoRel}" alt="" class="hdr-logo" />
      <div class="mh-service-text">
        <h1>「桥梁计划」服务流程跟进</h1>
        <p class="hdr-sub">${subLine}</p>
        <p class="hdr-end-note">${intro}</p>
      </div>
    </section>`;
  return `<div class="main-header-row role-end-${state.role}">${identityBox}${serviceBox}</div>`;
}

/**
 * 结束感谢页：全流程完成后展示，含结语与「导出完整流程表 PDF」入口。
 * 客户端导出会记录首次下载时间并在引导员端显示。
 * @param {import('./flow-state.js').FlowState} state
 */
export function renderThankYou(state) {
  VIEWER = state.role;
  const isStaff = state.role === "staff";
  const name = esc(state.a.visitorName || "同学");
  const warm = state.c.warmMessage ? esc(state.c.warmMessage).replace(/\n/g, "<br />") : "";
  const clientAt = state.meta?.clientExportedAt || "";
  const downloadNote = isStaff
    ? `<p class="ty-download-note">${clientAt ? `来访方首次下载完整流程表：<strong>${esc(clientAt)}</strong>` : "来访方尚未下载完整流程表。"}</p>`
    : "";
  // 烟花粒子（围绕 logo 缓缓绽开）
  const sparkCount = 14;
  const sparks = Array.from({ length: sparkCount }, (_, i) => {
    const angle = (360 / sparkCount) * i;
    const hue = (i * 360) / sparkCount;
    return `<span class="ty-spark" style="--ang:${angle}deg;--sd:${i * 60}ms;--hue:${hue}"></span>`;
  }).join("");
  return `
    <section class="step-panel thankyou-panel" data-step="thankyou">
      <div class="ty-firework">
        <div class="ty-sparks">${sparks}</div>
        <img src="${BRAND.logoRel}" alt="千殊 logo" class="ty-logo" />
      </div>
      <p class="ty-line ty-line-1">感谢你的参与！</p>
      <p class="ty-line ty-line-2">「桥梁计划」很高兴作为一盏引路灯引向你梦想的桥梁，千殊全体成员祝您的前途璀璨光明！</p>
      <p class="ty-line ty-line-3">千殊教育始终在你需要时，以专业与真诚陪伴。我们随时欢迎你再回来聊聊。</p>
      ${warm ? `<div class="warm-box ty-line ty-line-4"><h3>结语</h3><p>${warm}</p></div>` : ""}
      <div class="ty-actions ty-line ty-line-5">
        <button type="button" class="btn-export-pdf" data-action="export-pdf">导出完整流程表 PDF</button>
      </div>
      ${downloadNote ? `<div class="ty-line ty-line-5">${downloadNote}</div>` : ""}
    </section>`;
}
