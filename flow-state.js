/**
 * 流程跟进状态、进度计算与本地持久化
 */
import {
  buildChecklistItems,
  buildStepPipeline,
  calcDepositAmount,
  calcRemainingAmount,
  getPackageDef,
  resolvePackagePrice,
  generateWarmClosing,
  calcOvertimeFee,
  DEFAULT_SESSION_MINUTES,
} from "./flow-packages.js?v=20260624a";
import { agreementIdsForStep } from "./flow-agreements.js?v=20260624a";

export const STORAGE_BASE = "bridge_flow_tracker_v2";

/** 每个服务流程单号独立存储；无单号时回退到基础键（兼容旧数据） */
export function storageKey(orderNo) {
  return orderNo ? `${STORAGE_BASE}::${orderNo}` : STORAGE_BASE;
}

export function createEmptyConsent() {
  return { checked: false, confirmedAt: "" };
}

/** 双方确认：我方 + 来访各自一份，两者均确认方算通过 */
export function createEmptyDualConsent() {
  return { staff: createEmptyConsent(), visitor: createEmptyConsent() };
}

/** 判断一个对象是否为「确认」结构 { checked, confirmedAt } */
export function isConsentObj(o) {
  return !!o && typeof o === "object" && "checked" in o && "confirmedAt" in o;
}

/** 双方确认是否均通过 */
export function dualConsentOk(d) {
  return !!d && consentOk(d.staff) && consentOk(d.visitor);
}

/** 兼容旧数据：把缺失/单确认补齐为双方确认结构 */
function ensureDual(d) {
  if (d && isConsentObj(d.staff) && isConsentObj(d.visitor)) return d;
  if (isConsentObj(d)) return { staff: { ...d }, visitor: createEmptyConsent() };
  return createEmptyDualConsent();
}

export function createEmptyConsult() {
  return {
    consultType: "",
    consultMajor: "",
    consultMentor: "",
    consultDate: "",
    consultTime: "",
    consultMethod: "线上腾讯会议",
    consultQuestions: "",
    // 实际咨询时长（默认 1 课时 = 50 分钟）
    durationHours: 0,
    durationMinutes: DEFAULT_SESSION_MINUTES,
    // 加时：'' 未选 / 'yes' 已加时 / 'no' 未加时
    overtimeFlag: "",
    overtimeUnits: 0, // 加时课时数（0.5 步进，最多 2）
    overtimeFee: 0, // 自动计算
    overtimePaid: createEmptyConsent(), // 我方确认是否结清加时款项
    overtimePayOrderNo: "", // 加时款项支付订单号（我方录入）
    recording: "",
    mentorMessage: "",
    // 事前确认：拟定时间与事前事项，双方确认
    preConfirmed: createEmptyDualConsent(),
    // 事后「是否完成」：由客户方确认
    postConfirmed: createEmptyConsent(),
  };
}

export function createEmptySchedule(slotCount = 0) {
  return {
    slots: Array.from({ length: slotCount }, () => ({ date: "", time: "" })),
    note: "",
    confirmed: createEmptyConsent(),
  };
}

/** @returns {import('./flow-state.js').FlowState} */
export function createEmptyFlowState(packageId = "crystal", orderNo = "") {
  const pkg = getPackageDef(packageId);
  const price = resolvePackagePrice(pkg);
  const consultCount = pkg?.includes.consultCount || (pkg?.id === "1v1" ? 1 : 0);
  const checklist = buildChecklistItems(packageId).map((item) => ({
    ...item,
    checked: false,
    confirmedAt: "",
  }));

  return {
    packageId,
    priceTier: pkg?.priceTiers?.[0] ?? price,
    currentStepId: "a-intake",
    role: "visitor",
    // 已提交（保存进度/下一步后锁定）的环节集合
    committedSteps: {},
    // 各协议 / 须知的「阅读并同意」记录：{ [agreementId]: { checked, confirmedAt } }
    agreements: {},
    a: {
      visitDate: "",
      visitorName: "",
      visitorAge: "",
      grade: "",
      visitorSchool: "",
      visitorPhone: "",
      visitorWechatQq: "",
      visitorEmail: "",
      visitorIsAdult: false,
      parentName: "",
      parentRelation: "",
      parentTitle: "", // 家长称谓：女士 / 男士
      parentPhone: "",
      parentWechatQq: "",
      parentEmail: "",
      guideAssistant: "",
      visitorConsent: createEmptyConsent(),
      parentConsent: createEmptyConsent(),
      // 套餐确认：双方确认
      packageConfirmed: createEmptyDualConsent(),
      deposit: {
        amount: calcDepositAmount(pkg, price),
        totalPrice: price,
        paid: createEmptyConsent(),
        paidDate: "",
        payOrderNo: "", // 支付订单号（我方录入）
      },
      fullPayment: {
        amount: price,
        paid: createEmptyConsent(),
        paidDate: "",
        payOrderNo: "", // 支付订单号（我方录入）
      },
    },
    b: {
      remaining: {
        amount: calcRemainingAmount(pkg, price, calcDepositAmount(pkg, price)),
        paid: createEmptyConsent(),
        paidDate: "",
        payOrderNo: "", // 支付订单号（我方录入）
      },
      schedule: createEmptySchedule(consultCount),
      quiz: {
        quizDate: "",
        quizTime: "",
        resultLink: "",
        top5MajorIds: [],
        completed: createEmptyConsent(),
      },
      consults: Array.from({ length: consultCount }, () => createEmptyConsult()),
      psych: {
        counselor: "",
        sessionDate: "",
        sessionTime: "",
        durationHours: 0,
        durationMinutes: 0,
        completed: createEmptyConsent(),
      },
    },
    c: {
      checklist,
      totalDurationHours: 0,
      totalDurationMinutes: 0,
      totalOvertime: "",
      gifts: "",
      visitorCompletion: createEmptyConsent(),
      parentCompletion: createEmptyConsent(),
      // 全流程结束后由我方二次确认
      staffFinalConfirmed: createEmptyConsent(),
      warmMessage: "",
    },
    meta: {
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      orderNo: orderNo || "",
      familyCode: "",
      orderCreatedAt: "",
      guideName: "", // 流程引导员昵称（创建流程单时写入）
      clientExportedAt: "", // 客户端首次导出完整流程表 PDF 的时间
      terminated: { flag: false, reason: "", at: "", by: "" },
    },
  };
}

/** @param {FlowState} state */
export function syncPricing(state) {
  const pkg = getPackageDef(state.packageId);
  if (!pkg) return state;
  const total = resolvePackagePrice(pkg, state.priceTier);
  state.a.deposit.totalPrice = total;
  state.a.deposit.amount = calcDepositAmount(pkg, total);
  state.a.fullPayment.amount = total;
  state.b.remaining.amount = calcRemainingAmount(pkg, total, state.a.deposit.amount);
  return state;
}

/** @param {FlowState} state */
export function rebuildForPackage(state, packageId) {
  const next = createEmptyFlowState(packageId, state.meta?.orderNo || "");
  next.a = { ...next.a, ...state.a, visitorConsent: state.a.visitorConsent, parentConsent: state.a.parentConsent };
  next.role = state.role;
  next.currentStepId = "a-intake";
  next.meta = { ...next.meta, ...state.meta, terminated: state.meta?.terminated || next.meta.terminated };
  syncPricing(next);
  return next;
}

function isAdult(state) {
  return state.a.visitorIsAdult || state.a.visitorAge === "25以上" || state.a.grade === "本科生";
}

function consentOk(c) {
  return c?.checked === true && !!c.confirmedAt;
}

function hasText(v) {
  return String(v ?? "").trim().length > 0;
}

function dateTimeOk(date, time) {
  return hasText(date) && hasText(time);
}

/** 本环节绑定的协议是否均已（由对应方）阅读并同意 */
export function agreementsAgreedForStep(state, stepId) {
  const ids = agreementIdsForStep(stepId);
  if (!ids.length) return true;
  return ids.every((id) => consentOk(state.agreements?.[id]));
}

/** @param {FlowState} state @param {string} stepId */
export function isStepComplete(state, stepId) {
  return isStepCompleteBase(state, stepId) && agreementsAgreedForStep(state, stepId);
}

/** 环节本身的填写 / 确认是否齐备（不含协议同意门控） */
function isStepCompleteBase(state, stepId) {
  const adult = isAdult(state);
  const consultMatch = stepId.match(/^b-consult-(\d+)-(pre|post)$/);
  if (consultMatch) {
    const idx = Number(consultMatch[1]) - 1;
    const c = state.b.consults[idx];
    if (!c) return false;
    if (consultMatch[2] === "pre") {
      return (
        hasText(c.consultType) &&
        hasText(c.consultMajor) &&
        hasText(c.consultMentor) &&
        dateTimeOk(c.consultDate, c.consultTime) &&
        dualConsentOk(c.preConfirmed)
      );
    }
    const durationOk = c.durationHours > 0 || c.durationMinutes > 0;
    const overtimeChosen = c.overtimeFlag === "no" || c.overtimeFlag === "yes";
    const overtimeUnitsOk = c.overtimeFlag !== "yes" || Number(c.overtimeUnits) > 0;
    // 加时则需我方确认结清并录入支付订单号
    const overtimePayOk =
      c.overtimeFlag !== "yes" || (consentOk(c.overtimePaid) && hasText(c.overtimePayOrderNo));
    return (
      durationOk &&
      overtimeChosen &&
      overtimeUnitsOk &&
      overtimePayOk &&
      consentOk(c.postConfirmed)
    );
  }

  switch (stepId) {
    case "a-intake":
      return (
        hasText(state.a.visitDate) &&
        hasText(state.a.visitorName) &&
        hasText(state.a.visitorAge) &&
        hasText(state.a.grade) &&
        hasText(state.a.visitorSchool) &&
        hasText(state.a.visitorPhone) &&
        (hasText(state.a.visitorWechatQq) || hasText(state.a.visitorEmail)) &&
        (adult ||
          (hasText(state.a.parentName) &&
            hasText(state.a.parentRelation) &&
            hasText(state.a.parentPhone) &&
            (hasText(state.a.parentWechatQq) || hasText(state.a.parentEmail)))) &&
        !!getPackageDef(state.packageId) &&
        state.priceTier > 0 &&
        dualConsentOk(state.a.packageConfirmed)
      );
    case "a-consent":
      return consentOk(state.a.visitorConsent) && (adult || consentOk(state.a.parentConsent));
    case "a-deposit":
      return (
        consentOk(state.a.deposit.paid) &&
        hasText(state.a.deposit.paidDate) &&
        hasText(state.a.deposit.payOrderNo)
      );
    case "a-fullpay":
      return (
        consentOk(state.a.fullPayment.paid) &&
        hasText(state.a.fullPayment.paidDate) &&
        hasText(state.a.fullPayment.payOrderNo)
      );
    case "b-schedule": {
      const s = state.b.schedule;
      if (!s) return false;
      const slotsOk = (s.slots || []).length > 0 && s.slots.every((sl) => dateTimeOk(sl.date, sl.time));
      return slotsOk && consentOk(s.confirmed);
    }
    case "b-remaining":
      return (
        consentOk(state.b.remaining.paid) &&
        hasText(state.b.remaining.paidDate) &&
        hasText(state.b.remaining.payOrderNo)
      );
    case "b-quiz":
      return (
        hasText(state.b.quiz.quizDate) &&
        hasText(state.b.quiz.quizTime) &&
        hasText(state.b.quiz.resultLink) &&
        Array.isArray(state.b.quiz.top5MajorIds) &&
        state.b.quiz.top5MajorIds.length > 0 &&
        consentOk(state.b.quiz.completed)
      );
    case "b-psych": {
      const p = state.b.psych;
      return (
        hasText(p.counselor) &&
        hasText(p.sessionDate) &&
        hasText(p.sessionTime) &&
        consentOk(p.completed)
      );
    }
    case "c-checklist":
      return state.c.checklist.every((item) => consentOk({ checked: item.checked, confirmedAt: item.confirmedAt }));
    case "c-gifts":
      return hasText(state.c.gifts);
    case "c-completion": {
      const visitorOk = consentOk(state.c.visitorCompletion);
      const parentOk = adult || consentOk(state.c.parentCompletion);
      // 客户确认完成后，再由我方二次确认，全流程方完结
      const staffOk = consentOk(state.c.staffFinalConfirmed);
      return visitorOk && parentOk && staffOk;
    }
    default:
      break;
  }
  return false;
}

/** @param {FlowState} state */
export function getStepPipeline(state) {
  return buildStepPipeline(state.packageId);
}

/**
 * 提交（锁定）某环节：仅当该环节已完成时锁定。
 * 锁定后该环节内容/确认不可再修改（保存进度或点击下一步触发）。
 * @param {FlowState} state @param {string} stepId
 */
export function commitStep(state, stepId) {
  if (!state.committedSteps) state.committedSteps = {};
  if (isStepComplete(state, stepId)) {
    state.committedSteps[stepId] = true;
    return true;
  }
  return false;
}

/** 某环节是否已提交锁定 */
export function isStepCommitted(state, stepId) {
  return !!(state.committedSteps && state.committedSteps[stepId]);
}

/** @param {FlowState} state */
export function computeProgress(state) {
  const pipeline = getStepPipeline(state);
  const items = pipeline.map((step) => {
    const done = isStepComplete(state, step.id);
    return { ...step, done, active: false };
  });
  let activeIndex = items.findIndex((s) => !s.done);
  if (activeIndex < 0) activeIndex = items.length - 1;
  items.forEach((s, i) => {
    s.active = i === activeIndex && !s.done;
  });
  const doneCount = items.filter((s) => s.done).length;
  return {
    pipeline: items,
    doneCount,
    totalCount: items.length,
    percent: items.length ? Math.round((doneCount / items.length) * 100) : 0,
    allComplete: doneCount === items.length,
    activeStepId: items[activeIndex]?.id || items[0]?.id,
  };
}

/** @param {FlowState} state */
export function autoAdvanceStep(state) {
  const progress = computeProgress(state);
  if (progress.allComplete) {
    state.currentStepId = progress.pipeline[progress.pipeline.length - 1].id;
    state.c.warmMessage = generateWarmClosing(state);
    return state;
  }
  const curIdx = progress.pipeline.findIndex((s) => s.id === state.currentStepId);
  const cur = progress.pipeline[curIdx];
  if (cur && !cur.done) return state;
  const next = progress.pipeline.find((s) => !s.done);
  if (next) state.currentStepId = next.id;
  return state;
}

/** @param {FlowState} state */
export function sumConsultDurations(state) {
  let hours = 0;
  let minutes = 0;
  for (const c of state.b.consults) {
    hours += Number(c.durationHours) || 0;
    minutes += Number(c.durationMinutes) || 0;
  }
  hours += Math.floor(minutes / 60);
  minutes = minutes % 60;
  state.c.totalDurationHours = hours;
  state.c.totalDurationMinutes = minutes;
  return state;
}

/** 重新计算各次咨询的加时费用 */
export function recomputeOvertime(state) {
  for (const c of state.b.consults) {
    if (c.overtimeFlag === "yes") {
      c.overtimeFee = calcOvertimeFee(c.overtimeUnits);
    } else {
      c.overtimeUnits = c.overtimeFlag === "no" ? 0 : c.overtimeUnits;
      c.overtimeFee = 0;
    }
  }
  return state;
}

/** 将「双方拟定咨询时间」的时间段填入对应次咨询（仅在咨询事前未填时回填） */
export function applyScheduleToConsults(state) {
  const slots = state.b.schedule?.slots || [];
  state.b.consults.forEach((c, i) => {
    const slot = slots[i];
    if (!slot) return;
    if (!hasText(c.consultDate) && hasText(slot.date)) c.consultDate = slot.date;
    if (!hasText(c.consultTime) && hasText(slot.time)) c.consultTime = slot.time;
  });
  return state;
}

/** 终止服务（仅我方），记录备注与时间 */
export function terminateFlow(state, reason, by = "我方引导员") {
  state.meta.terminated = {
    flag: true,
    reason: String(reason || "").trim(),
    at: formatConfirmTime(),
    by,
  };
  return state;
}

export function isTerminated(state) {
  return !!state?.meta?.terminated?.flag;
}

/** 深度补齐旧数据缺失的嵌套字段，保证向后兼容 */
function ensureShape(state) {
  const empty = createEmptyFlowState(state.packageId);
  state.a = { ...empty.a, ...state.a };
  state.a.deposit = { ...empty.a.deposit, ...state.a.deposit };
  state.a.fullPayment = { ...empty.a.fullPayment, ...state.a.fullPayment };
  state.b = { ...empty.b, ...state.b };
  state.b.remaining = { ...empty.b.remaining, ...state.b.remaining };
  state.b.quiz = { ...empty.b.quiz, ...state.b.quiz };
  if (!Array.isArray(state.b.quiz.top5MajorIds)) state.b.quiz.top5MajorIds = [];
  if (!state.b.schedule) state.b.schedule = empty.b.schedule;
  if (!Array.isArray(state.b.schedule.slots)) state.b.schedule.slots = empty.b.schedule.slots;
  if (!state.b.schedule.confirmed) state.b.schedule.confirmed = createEmptyConsent();
  state.b.consults = (state.b.consults || []).map((c) => {
    const merged = { ...createEmptyConsult(), ...c };
    // 兼容旧数据：preConfirmed 由单确认升级为双方确认
    if (!merged.preConfirmed || !("staff" in merged.preConfirmed)) {
      const old = isConsentObj(c?.preConfirmed) ? c.preConfirmed : createEmptyConsent();
      merged.preConfirmed = { staff: { ...old }, visitor: createEmptyConsent() };
    }
    if (!isConsentObj(merged.overtimePaid)) merged.overtimePaid = createEmptyConsent();
    if (typeof merged.overtimePayOrderNo !== "string") merged.overtimePayOrderNo = "";
    return merged;
  });
  state.b.psych = { ...empty.b.psych, ...state.b.psych };
  state.a.packageConfirmed = ensureDual(state.a.packageConfirmed);
  state.c = { ...empty.c, ...state.c };
  state.c.staffFinalConfirmed = isConsentObj(state.c.staffFinalConfirmed)
    ? state.c.staffFinalConfirmed
    : createEmptyConsent();
  state.meta = { ...empty.meta, ...state.meta };
  if (!state.meta.terminated) state.meta.terminated = { flag: false, reason: "", at: "", by: "" };
  if (typeof state.meta.clientExportedAt !== "string") state.meta.clientExportedAt = "";
  if (typeof state.meta.guideName !== "string") state.meta.guideName = "";
  if (typeof state.a.parentTitle !== "string") state.a.parentTitle = "";
  for (const k of [
    "visitorSchool",
    "visitorPhone",
    "visitorWechatQq",
    "visitorEmail",
    "parentPhone",
    "parentWechatQq",
    "parentEmail",
  ]) {
    if (typeof state.a[k] !== "string") state.a[k] = "";
  }
  if (!state.committedSteps || typeof state.committedSteps !== "object") state.committedSteps = {};
  if (!state.agreements || typeof state.agreements !== "object") state.agreements = {};
  for (const [k, v] of Object.entries(state.agreements)) {
    if (!isConsentObj(v)) state.agreements[k] = createEmptyConsent();
    if (!state.agreements[k].docChecks || typeof state.agreements[k].docChecks !== "object") {
      state.agreements[k].docChecks = {};
    }
  }
  return state;
}

/** @param {string} [orderNo] 服务流程单号；不同单号各自独立存储 */
export function loadFlowState(orderNo = "") {
  try {
    const raw = localStorage.getItem(storageKey(orderNo));
    if (!raw) return createEmptyFlowState(undefined, orderNo);
    const parsed = JSON.parse(raw);
    const merged = ensureShape({ ...createEmptyFlowState(parsed.packageId, orderNo), ...parsed });
    if (orderNo) merged.meta.orderNo = orderNo;
    return syncPricing(merged);
  } catch {
    return createEmptyFlowState(undefined, orderNo);
  }
}

/** @param {FlowState} state */
export function saveFlowState(state) {
  state.meta.updatedAt = new Date().toISOString();
  sumConsultDurations(state);
  recomputeOvertime(state);
  applyScheduleToConsults(state);
  if (!isTerminated(state) && computeProgress(state).allComplete) {
    state.c.warmMessage = generateWarmClosing(state);
  }
  localStorage.setItem(storageKey(state.meta.orderNo), JSON.stringify(state));
}

export function formatConfirmTime(date = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} ${p(date.getHours())}:${p(date.getMinutes())}`;
}

/** 记录某协议的「阅读并同意」（或撤销） */
export function setAgreement(state, id, agreed) {
  if (!state.agreements || typeof state.agreements !== "object") state.agreements = {};
  const prev = state.agreements[id] || {};
  state.agreements[id] = agreed
    ? {
        checked: true,
        confirmedAt: formatConfirmTime(),
        docChecks: prev.docChecks || {},
      }
    : { checked: false, confirmedAt: "", docChecks: prev.docChecks || {} };
  return state.agreements[id];
}

/** @param {import('./flow-state.js').FlowConsent} consent */
export function toggleConsent(consent, checked) {
  if (checked) {
    consent.checked = true;
    consent.confirmedAt = formatConfirmTime();
  } else {
    consent.checked = false;
    consent.confirmedAt = "";
  }
  return consent;
}
