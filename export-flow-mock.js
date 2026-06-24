/**
 * 生成咨询流程表示例数据（供 export-flow-preview 校验）
 */
import {
  createEmptyFormData,
  createEmptyConsultation,
  formatGeneratedAt,
  GRADE_OPTIONS,
  PACKAGE_OPTIONS,
  CONSULT_TYPE_OPTIONS,
  OVERTIME_OPTIONS,
} from "./export-flow-shared.js";

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function sampleDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * @param {{ adult?: boolean }} [opts]
 */
export function generateMockFlowData(opts = {}) {
  const adult = opts.adult === true;
  const data = createEmptyFormData();
  data.visitTime = `${sampleDate(0)} 14:30`;
  data.visitorName = adult ? "李同学" : "张小明";
  data.visitorAge = adult ? "20" : "16";
  data.grade = adult ? "本科生" : pick(GRADE_OPTIONS.slice(0, 3));
  data.visitorIsAdult = adult;
  data.parentName = adult ? "" : "张女士";
  data.parentRelation = adult ? "" : "母亲";
  data.packageChoice = pick(PACKAGE_OPTIONS);
  data.visitorConsent = "已确认，愿意按流程参与咨询与测验";
  data.parentConsent = adult ? "" : "已确认，支持孩子参与并完成定金支付";
  data.depositPaid = "已支付（合同总额 10%）";
  data.depositTime = `${sampleDate(-2)} 10:15`;
  data.quizTime = data.packageChoice.includes("测验") ? `${sampleDate(-1)} 19:00` : "";
  data.quizResultLink = data.packageChoice.includes("测验")
    ? "https://trillionsage.com/quiz?edition=pro#result-demo"
    : "";
  data.consultations = [0, 1, 2].map((i) => {
    const c = createEmptyConsultation();
    c.consultType = pick(CONSULT_TYPE_OPTIONS);
    c.consultMajor = ["计算机科学与技术", "电子信息工程", "数学与应用数学"][i];
    c.consultMentor = ["王学长", "陈学长", "刘学长"][i];
    c.consultTime = `${sampleDate(i + 3)} ${14 + i}:00（双方协调）`;
    c.consultMethod = "线上腾讯会议";
    c.duration = `${45 + i * 5} 分钟`;
    c.overtime = i === 1 ? pick(OVERTIME_OPTIONS) : "";
    c.recording = i < 2 ? "已留存会议录制链接（内部归档）" : "";
    return c;
  });
  data.totalDuration = "2 课时 15 分钟";
  data.totalOvertime = "0.5 课时";
  data.completionConfirm = "三方确认咨询产品已按约定完成";
  data.completionTime = sampleDate(7);
  data.giftProducts = "数理素质测验体验版复盘说明（电子版）";
  data.generatedAt = formatGeneratedAt();
  return data;
}
