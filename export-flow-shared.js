/** 咨询流程表 PDF / 预览页共用字段与文案 */

export const BRAND_LOGO_REL = "./assets/千殊logo.png";

export const GRADE_OPTIONS = ["高一学生", "高二学生", "高三学生", "本科生", "其它"];

export const PACKAGE_OPTIONS = [
  "1v1专业咨询",
  "数理素质测验套餐【专业版】",
  "教育规划【水晶套餐】",
  "教育规划【白银套餐】",
  "教育规划【黄金套餐】",
];

export const CONSULT_TYPE_OPTIONS = [
  "大学专业信息咨询",
  "留学信息咨询",
  "竞赛信息咨询",
  "职业规划信息咨询",
  "其它",
];

export const OVERTIME_OPTIONS = ["0.5课时", "1课时", "1.5课时"];

export const DEFAULT_CONSULT_METHOD = "线上腾讯会议";

export const DEPOSIT_NOTICE = [
  "本表所涉及的10%款项性质为法律规定的「定金」。",
  "若因客户个人原因放弃本次咨询，该定金不予退还；",
  "若因本公司原因未能提供对应教育产品，本公司将双倍返还定金。",
];

export function createEmptyConsultation() {
  return {
    consultType: "",
    consultMajor: "",
    consultMentor: "",
    consultTime: "",
    consultMethod: DEFAULT_CONSULT_METHOD,
    duration: "",
    overtime: "",
    recording: "",
  };
}

/** @returns {import("./export-flow-pdf.js").FlowFormData} */
export function createEmptyFormData() {
  return {
    visitTime: "",
    visitorName: "",
    visitorAge: "",
    grade: "",
    visitorIsAdult: false,
    parentName: "",
    parentRelation: "",
    packageChoice: "",
    visitorConsent: "",
    parentConsent: "",
    depositPaid: "",
    depositTime: "",
    quizTime: "",
    quizResultLink: "",
    consultations: [createEmptyConsultation(), createEmptyConsultation(), createEmptyConsultation()],
    totalDuration: "",
    totalOvertime: "",
    completionConfirm: "",
    completionTime: "",
    giftProducts: "",
    generatedAt: "",
  };
}

export function formatGeneratedAt(date = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} ${p(date.getHours())}:${p(date.getMinutes())}`;
}

/**
 * 从预览页 DOM 收集表单数据
 * @param {HTMLElement} formRoot
 */
export function collectFormDataFromDom(formRoot) {
  const data = createEmptyFormData();
  const val = (id) => {
    const el = formRoot.querySelector(`#${id}`);
    if (!el) return "";
    if (el.type === "checkbox") return el.checked;
    return String(el.value ?? "").trim();
  };

  data.visitTime = val("visitTime");
  data.visitorName = val("visitorName");
  data.visitorAge = val("visitorAge");
  data.grade = val("grade");
  data.visitorIsAdult = val("visitorIsAdult") === true;
  data.parentName = val("parentName");
  data.parentRelation = val("parentRelation");
  data.packageChoice = val("packageChoice");
  data.visitorConsent = val("visitorConsent");
  data.parentConsent = val("parentConsent");
  data.depositPaid = val("depositPaid");
  data.depositTime = val("depositTime");
  data.quizTime = val("quizTime");
  data.quizResultLink = val("quizResultLink");
  data.totalDuration = val("totalDuration");
  data.totalOvertime = val("totalOvertime");
  data.completionConfirm = val("completionConfirm");
  data.completionTime = val("completionTime");
  data.giftProducts = val("giftProducts");
  data.generatedAt = formatGeneratedAt();

  data.consultations = [0, 1, 2].map((i) => {
    const c = createEmptyConsultation();
    c.consultType = val(`c${i}_type`);
    c.consultMajor = val(`c${i}_major`);
    c.consultMentor = val(`c${i}_mentor`);
    c.consultTime = val(`c${i}_time`);
    c.consultMethod = val(`c${i}_method`) || DEFAULT_CONSULT_METHOD;
    c.duration = val(`c${i}_duration`);
    c.overtime = val(`c${i}_overtime`);
    c.recording = val(`c${i}_recording`);
    return c;
  });

  return data;
}

/**
 * 将数据写回预览页表单（示例填充 / 恢复）
 * @param {HTMLElement} formRoot
 * @param {ReturnType<typeof createEmptyFormData>} data
 */
export function applyFormDataToDom(formRoot, data) {
  const set = (id, value) => {
    const el = formRoot.querySelector(`#${id}`);
    if (!el) return;
    if (el.type === "checkbox") el.checked = Boolean(value);
    else el.value = value ?? "";
  };

  set("visitTime", data.visitTime);
  set("visitorName", data.visitorName);
  set("visitorAge", data.visitorAge);
  set("grade", data.grade);
  set("visitorIsAdult", data.visitorIsAdult);
  set("parentName", data.parentName);
  set("parentRelation", data.parentRelation);
  set("packageChoice", data.packageChoice);
  set("visitorConsent", data.visitorConsent);
  set("parentConsent", data.parentConsent);
  set("depositPaid", data.depositPaid);
  set("depositTime", data.depositTime);
  set("quizTime", data.quizTime);
  set("quizResultLink", data.quizResultLink);
  set("totalDuration", data.totalDuration);
  set("totalOvertime", data.totalOvertime);
  set("completionConfirm", data.completionConfirm);
  set("completionTime", data.completionTime);
  set("giftProducts", data.giftProducts);

  (data.consultations || []).forEach((c, i) => {
    set(`c${i}_type`, c.consultType);
    set(`c${i}_major`, c.consultMajor);
    set(`c${i}_mentor`, c.consultMentor);
    set(`c${i}_time`, c.consultTime);
    set(`c${i}_method`, c.consultMethod);
    set(`c${i}_duration`, c.duration);
    set(`c${i}_overtime`, c.overtime);
    set(`c${i}_recording`, c.recording);
  });
}

export function displayValue(value, placeholder = "　　　　　　　") {
  const s = String(value ?? "").trim();
  return s || placeholder;
}

export function parentFieldValue(data, field) {
  if (data.visitorIsAdult) return "（来访已成年，不适用）";
  return displayValue(data[field]);
}
