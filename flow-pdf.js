/**
 * 完整服务流程表 PDF 导出（全流程完成后）
 * 注：自带 PDF 组件加载器，避免依赖测验模块链路导致导出失效。
 */
import { BRAND, DEPOSIT_NOTICE, getPackageDef, majorNamesFromIds } from "./flow-packages.js?v=20260624a";
import { formatConfirmTime, sumConsultDurations, isTerminated } from "./flow-state.js?v=20260624a";
import { getAgreement, getContractCodeForAgreement } from "./flow-agreements.js?v=20260624a";

const PDF_LIB_CANDIDATES = {
  html2canvas: [
    new URL("./vendor/html2canvas.min.js", import.meta.url).href,
    "https://cdn.jsdelivr.net/npm/html2canvas/1.4.1/dist/html2canvas.min.js",
  ],
  jspdf: [
    new URL("./vendor/jspdf.umd.min.js", import.meta.url).href,
    "https://cdn.jsdelivr.net/npm/jspdf/2.5.2/dist/jspdf.umd.min.js",
  ],
};

let libsReady = null;
const loadedScripts = new Map();

function loadScriptOnce(src) {
  if (loadedScripts.get(src) === "ok") return Promise.resolve();
  loadedScripts.set(src, "pending");
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => {
      loadedScripts.set(src, "ok");
      resolve();
    };
    s.onerror = () => {
      loadedScripts.set(src, "fail");
      s.remove();
      reject(new Error(`加载失败: ${src}`));
    };
    document.head.appendChild(s);
  });
}

async function loadScriptWithFallback(urls) {
  let lastErr = null;
  for (const src of urls) {
    try {
      await loadScriptOnce(src);
      return;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("PDF 组件加载失败");
}

export function ensurePdfLibraries() {
  if (!libsReady) {
    libsReady = loadScriptWithFallback(PDF_LIB_CANDIDATES.html2canvas)
      .then(() => loadScriptWithFallback(PDF_LIB_CANDIDATES.jspdf))
      .catch((e) => {
        libsReady = null;
        throw e;
      });
  }
  return libsReady;
}

export const FLOW_PDF_WIDTH = 800;
const LOGO_SRC = new URL(BRAND.logoRel, import.meta.url).href;

const PAGE_W_MM = 210;
const PAGE_H_MM = 297;
const PDF_PAGE_HEIGHT_PX = Math.round(FLOW_PDF_WIDTH * (PAGE_H_MM / PAGE_W_MM));
const PDF_HEADER = BRAND.companyLine;
const PDF_BG = "#ebebef";
const PDF_GRADIENT = "linear-gradient(180deg, #a5a8c7 0%, #ebebef 72%, #f4f4f7 100%)";

const STYLES = `
  .fp-root { width:${FLOW_PDF_WIDTH}px; background:${PDF_GRADIENT}; padding:18px 22px 28px; font-family:"Microsoft YaHei","PingFang SC",sans-serif; color:#1a1a1a; box-sizing:border-box; }
  .fp-unit { margin-bottom:16px; }
  .fp-cover { text-align:center; padding:20px 12px 24px; }
  .fp-cover img { width:56px; height:56px; object-fit:contain; margin:0 auto 10px; display:block; }
  .fp-cover .co { font-size:12px; color:#64748b; margin:0; }
  .fp-cover .slogan { font-size:11px; color:#475569; font-style:italic; margin:6px 0 12px; }
  .fp-cover h1 { margin:0; font-size:21px; color:#2e75b6; }
  .fp-cover .sub { margin:8px 0 0; font-size:13px; color:#334155; }
  .fp-cover .date { margin-top:10px; font-size:11px; color:#94a3b8; }
  .fp-block { background:rgba(255,255,255,0.35); border:1px solid rgba(255,255,255,0.95); border-radius:12px; padding:12px 14px; margin-bottom:14px; }
  .fp-block h2 { margin:0 0 8px; font-size:15px; color:#2e75b6; border-bottom:2px solid rgba(46,117,182,0.25); padding-bottom:4px; }
  .fp-block h3 { margin:10px 0 6px; font-size:12.5px; color:#334155; }
  .fp-row { display:flex; margin:5px 0; font-size:11.5px; line-height:1.5; }
  .fp-label { min-width:8.5em; font-weight:600; color:#475569; }
  .fp-val { flex:1; border-bottom:1px solid rgba(148,163,184,0.45); padding:0 4px 2px; word-break:break-all; }
  .fp-ok { color:#15803d; font-size:10.5px; }
  .fp-note { font-size:10px; color:#64748b; line-height:1.6; margin-top:8px; padding:8px 10px; background:rgba(248,250,252,0.9); border-left:3px solid #f59e0b; }
  .fp-warm { margin-top:10px; padding:12px; background:rgba(255,255,255,0.45); border-radius:10px; font-size:11.5px; line-height:1.75; color:#334155; white-space:pre-wrap; }
  .fp-foot { text-align:center; font-size:10px; color:#94a3b8; margin-top:8px; }
  .fp-export-page { width:${FLOW_PDF_WIDTH}px; min-height:${PDF_PAGE_HEIGHT_PX}px; position:relative; padding:28px 22px 44px; background:${PDF_GRADIENT}; box-sizing:border-box; }
  .fp-export-page--no-header .fp-page-header { display:none; }
  .fp-page-watermark { position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); width:260px; opacity:0.1; pointer-events:none; }
  .fp-page-header { text-align:center; font-size:11px; color:#64748b; margin-bottom:12px; padding-bottom:6px; border-bottom:1px solid rgba(148,163,184,0.35); }
  .fp-page-footer { position:absolute; left:0; right:0; bottom:12px; text-align:center; font-size:10px; color:#94a3b8; }
`;

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function row(label, value, extra = "") {
  return `<div class="fp-row"><span class="fp-label">${esc(label)}</span><span class="fp-val">${esc(value || "—")}</span>${extra}</div>`;
}

function consentLine(label, c) {
  const ok = c?.checked ? `<span class="fp-ok"> ✓ ${esc(c.confirmedAt || "")}</span>` : "";
  return row(label, c?.checked ? "已确认" : "未确认", ok);
}

/** 协议 / 须知阅读同意行 */
function agreementLine(state, id) {
  const def = getAgreement(id);
  if (!def) return "";
  const rec = state.agreements?.[id];
  const code = getContractCodeForAgreement(state, id);
  return row(`已阅读并同意${def.title}`, rec?.checked ? `已确认（合同编码 ${code}）` : "未确认") +
    (rec?.confirmedAt ? row("同意时间", rec.confirmedAt) : "");
}

/** 双方确认：分别输出我方与来访的确认行 */
function dualConsentLine(label, d) {
  const dd = d || {};
  return (
    consentLine(`${label}（我方）`, dd.staff) +
    consentLine(`${label}（来访）`, dd.visitor)
  );
}

/** @param {import('./flow-state.js').FlowState} state */
export function buildFullFlowHtml(state) {
  sumConsultDurations(state);
  const pkg = getPackageDef(state.packageId);
  const adult = state.a.visitorIsAdult || state.a.visitorAge === "25以上" || state.a.grade === "本科生";
  const generatedAt = formatConfirmTime();

  let phaseA = `
    <div class="fp-unit fp-block" data-fp="a">
      <h2>A · 前期意愿确定及定金支付</h2>
      ${row("流程引导员", state.meta?.guideName)}
      ${row("来访日期", state.a.visitDate)}
      ${row("来访姓名", state.a.visitorName)}
      ${row("来访年龄", state.a.visitorAge)}
      ${row("来访年级", state.a.grade)}
      ${row("就读学校", state.a.visitorSchool)}
      ${row("来访电话", state.a.visitorPhone)}
      ${row("来访微信/QQ", state.a.visitorWechatQq)}
      ${row("来访邮箱", state.a.visitorEmail)}
      ${row("家长姓名", adult ? "（不适用）" : `${state.a.parentName || ""}${state.a.parentTitle || ""}`)}
      ${row("家长关系", adult ? "（不适用）" : state.a.parentRelation)}
      ${row("家长电话", adult ? "（不适用）" : state.a.parentPhone)}
      ${row("家长微信/QQ", adult ? "（不适用）" : state.a.parentWechatQq)}
      ${row("家长邮箱", adult ? "（不适用）" : state.a.parentEmail)}
      ${row("套餐", pkg?.label)}
      ${row("合约金额", `¥${state.a.deposit.totalPrice}`)}
      ${dualConsentLine("套餐确认", state.a.packageConfirmed)}
      ${agreementLine(state, "privacy")}
      ${consentLine("来访意愿确认", state.a.visitorConsent)}
      ${adult ? "" : consentLine("家长意愿确认", state.a.parentConsent)}
      ${agreementLine(state, "service")}
  `;

  if (pkg?.fullPaymentUpfront) {
    phaseA += row("全款支付日期", state.a.fullPayment.paidDate);
    phaseA += row("支付订单号", state.a.fullPayment.payOrderNo);
    phaseA += consentLine("全款支付确认", state.a.fullPayment.paid);
  } else {
    phaseA += row("定金（10%）", `¥${state.a.deposit.amount}`);
    phaseA += row("定金支付日期", state.a.deposit.paidDate);
    phaseA += row("支付订单号", state.a.deposit.payOrderNo);
    phaseA += consentLine("定金到账确认", state.a.deposit.paid);
    phaseA += `<div class="fp-note"><strong>【定金重要提示】</strong><br />${DEPOSIT_NOTICE.map(esc).join("<br />")}</div>`;
  }
  phaseA += `</div>`;

  let phaseB = `<div class="fp-unit fp-block" data-fp="b"><h2>B · 过程跟进步骤</h2>`;
  if (!pkg?.fullPaymentUpfront) {
    phaseB += row("尾款金额", `¥${state.b.remaining.amount}`);
    phaseB += row("尾款支付日期", state.b.remaining.paidDate);
    phaseB += row("支付订单号", state.b.remaining.payOrderNo);
    phaseB += consentLine("尾款支付确认", state.b.remaining.paid);
  }
  if (pkg?.includes.quiz) {
    phaseB += `<h3>数理素质测验【专业版】</h3>`;
    phaseB += row("测验日期", state.b.quiz.quizDate);
    phaseB += row("测验时间", state.b.quiz.quizTime);
    phaseB += row("结果链接", state.b.quiz.resultLink);
    phaseB += row("推荐前五专业", majorNamesFromIds(state.b.quiz.top5MajorIds));
    phaseB += agreementLine(state, "quiz");
    phaseB += consentLine("测验与推荐完成", state.b.quiz.completed);
  }
  state.b.consults.forEach((c, i) => {
    phaseB += `<h3>咨询 ${i + 1}</h3>`;
    phaseB += `<div style="font-size:10px;color:#64748b;margin:4px 0">｛拟定时间与事前确认｝</div>`;
    phaseB += row("咨询事项", c.consultType);
    phaseB += row("咨询专业", c.consultMajor);
    phaseB += row("咨询学长", c.consultMentor);
    phaseB += row("拟定咨询时间", `${c.consultDate || ""} ${c.consultTime || ""}`.trim());
    phaseB += row("咨询方式", c.consultMethod);
    phaseB += row("咨询问题（客方填写）", c.consultQuestions);
    phaseB += dualConsentLine("事前确认", c.preConfirmed);
    phaseB += `<div style="font-size:10px;color:#64748b;margin:4px 0">｛事后确认｝</div>`;
    phaseB += row("实际咨询时长", `${c.durationHours || 0} 小时 ${c.durationMinutes || 0} 分钟`);
    const otText =
      c.overtimeFlag === "yes"
        ? `已加时 ${c.overtimeUnits || 0} 课时 · 加时费 ¥${c.overtimeFee || 0}`
        : c.overtimeFlag === "no"
          ? "未加时"
          : "—";
    phaseB += row("是否加时", otText);
    if (c.overtimeFlag === "yes") {
      phaseB += row("加时款支付订单号", c.overtimePayOrderNo);
      phaseB += consentLine("加时款项结清", c.overtimePaid);
    }
    phaseB += row("音视频记录", c.recording);
    phaseB += row("学长寄语", c.mentorMessage);
    phaseB += consentLine("本次咨询完成（来访确认）", c.postConfirmed);
  });
  if (pkg?.includes.psych) {
    const p = state.b.psych;
    phaseB += `<h3>联盟心理辅导</h3>`;
    phaseB += row("心理咨询师", p.counselor);
    phaseB += row("辅导时间", `${p.sessionDate || ""} ${p.sessionTime || ""}`.trim());
    phaseB += row("辅导时长", `${p.durationHours || 0} 小时 ${p.durationMinutes || 0} 分钟`);
    phaseB += agreementLine(state, "psych");
    phaseB += consentLine("心理辅导完成", p.completed);
  }
  phaseB += `</div>`;

  let phaseC = `<div class="fp-unit fp-block" data-fp="c"><h2>C · 服务完成确认</h2>`;
  phaseC += `<h3>服务完成检验表单</h3>`;
  phaseC += row("总咨询时长", `${state.c.totalDurationHours} 小时 ${state.c.totalDurationMinutes} 分钟`);
  phaseC += row("加时时长", state.c.totalOvertime);
  for (const item of state.c.checklist) {
    phaseC += consentLine(item.label, { checked: item.checked, confirmedAt: item.confirmedAt });
  }
  phaseC += row("赠送产品", state.c.gifts);
  phaseC += consentLine("来访服务完成确认", state.c.visitorCompletion);
  if (!adult) phaseC += consentLine("家长服务完成确认", state.c.parentCompletion);
  phaseC += consentLine("我方二次确认（全流程完结）", state.c.staffFinalConfirmed);
  if (state.meta?.clientExportedAt) {
    phaseC += row("来访首次下载时间", state.meta.clientExportedAt);
  }
  if (state.c.warmMessage) {
    phaseC += `<div class="fp-warm"><strong>结语</strong><br /><br />${esc(state.c.warmMessage)}</div>`;
  }
  phaseC += `</div>`;

  return `
    <div class="fp-root">
      <style>${STYLES}</style>
      <div class="fp-unit fp-cover">
        <img src="${LOGO_SRC}" alt="" crossorigin="anonymous" />
        <p class="co">${esc(BRAND.companyLine)}</p>
        <p class="slogan">${esc(BRAND.slogan)}</p>
        <h1>「桥梁计划」教育咨询产品流程表</h1>
        <p class="sub">${esc(state.a.visitorName || "")} · ${esc(pkg?.label || "")}</p>
        ${state.meta?.orderNo ? `<p class="sub">服务流程单号：${esc(state.meta.orderNo)}${state.meta.orderCreatedAt ? ` · 创建于 ${esc(state.meta.orderCreatedAt)}` : ""}</p>` : ""}
        <p class="date">导出时间：${esc(generatedAt)}</p>
        ${isTerminated(state) ? `<p class="date" style="color:#b91c1c">本服务已于 ${esc(state.meta.terminated.at)} 终止：${esc(state.meta.terminated.reason || "（未填写备注）")}</p>` : ""}
      </div>
      ${phaseA}
      ${phaseB}
      ${phaseC}
      <div class="fp-unit fp-foot">本表完整记录 A/B/C 全流程，由双方分步确认生成 · trillionsage.com</div>
    </div>`;
}

function groupForPdf(root) {
  const cover = root.querySelector(".fp-cover");
  const a = root.querySelector('[data-fp="a"]');
  const b = root.querySelector('[data-fp="b"]');
  const c = root.querySelector('[data-fp="c"]');
  const foot = root.querySelector(".fp-foot");
  return [
    [cover, a].filter(Boolean),
    [b].filter(Boolean),
    [c, foot].filter(Boolean),
  ];
}

async function capturePage(units, pageIndex, total, hideHeader) {
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-12000px;top:0;z-index:-1;opacity:0;";
  host.innerHTML = `
    <style>${STYLES}</style>
    <div class="fp-export-page${hideHeader ? " fp-export-page--no-header" : ""}">
      <img class="fp-page-watermark" src="${LOGO_SRC}" crossorigin="anonymous" />
      <div class="fp-page-header">${PDF_HEADER}</div>
      <div class="fp-page-body"></div>
      <div class="fp-page-footer">第${pageIndex}页/共${total}页</div>
    </div>`;
  const body = host.querySelector(".fp-page-body");
  units.forEach((u) => body.appendChild(u.cloneNode(true)));
  document.body.appendChild(host);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const pageEl = host.querySelector(".fp-export-page");
  const h = Math.max(pageEl.offsetHeight, pageEl.scrollHeight, PDF_PAGE_HEIGHT_PX);
  const canvas = await window.html2canvas(pageEl, {
    scale: 2,
    useCORS: true,
    backgroundColor: PDF_BG,
    width: FLOW_PDF_WIDTH,
    height: h,
    windowWidth: FLOW_PDF_WIDTH,
    windowHeight: h,
  });
  host.remove();
  let drawW = PAGE_W_MM;
  let drawH = (h / FLOW_PDF_WIDTH) * PAGE_W_MM;
  if (drawH > PAGE_H_MM) {
    const r = PAGE_H_MM / drawH;
    drawW *= r;
    drawH = PAGE_H_MM;
  }
  return { canvas, x: (PAGE_W_MM - drawW) / 2, y: 0, w: drawW, h: drawH };
}

/** @param {import('./flow-state.js').FlowState} state */
export async function exportFlowStateToPdf(state) {
  await ensurePdfLibraries();
  const { jsPDF } = window.jspdf;
  const host = document.createElement("div");
  host.innerHTML = buildFullFlowHtml(state);
  document.body.appendChild(host);
  const root = host.querySelector(".fp-root");
  const groups = groupForPdf(root);
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const name = (state.a.visitorName || "服务流程").replace(/[\\/:*?"<>|]/g, "_").slice(0, 30);

  for (let i = 0; i < groups.length; i++) {
    if (i > 0) pdf.addPage();
    pdf.setFillColor(235, 235, 239);
    pdf.rect(0, 0, PAGE_W_MM, PAGE_H_MM, "F");
    const { canvas, x, y, w, h } = await capturePage(groups[i], i + 1, groups.length, i === 0);
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", x, y, w, h);
  }
  pdf.save(`${name}_桥梁计划_服务流程表.pdf`);
  host.remove();
}
