/**
 * 「桥梁计划」教育咨询产品流程表 PDF 导出
 * - 与测验结果 PDF 同源：html2canvas 截图 + jsPDF 分页
 * - 支持实时填入关键信息后导出
 */

import { ensurePdfLibraries } from "./flow-pdf.js";
import {
  BRAND_LOGO_REL,
  DEPOSIT_NOTICE,
  displayValue,
  parentFieldValue,
} from "./export-flow-shared.js";

export const FLOW_PDF_WIDTH = 800;

const BRAND_LOGO_SRC = new URL(BRAND_LOGO_REL, import.meta.url).href;

const PAGE_W_MM = 210;
const PAGE_H_MM = 297;
const PDF_PAGE_HEIGHT_PX = Math.round(FLOW_PDF_WIDTH * (PAGE_H_MM / PAGE_W_MM));
const PDF_HEADER_TEXT = "千殊教育 TrillionSage";
const PDF_PAGE_BG = "#ebefef";
const PDF_PAGE_GRADIENT = "linear-gradient(180deg, #a5a8c7 0%, #ebebef 72%, #f4f4f7 100%)";

const FLOW_STYLES = `
  .flow-pdf-root {
    box-sizing: border-box;
    width: ${FLOW_PDF_WIDTH}px;
    background: ${PDF_PAGE_GRADIENT};
    color: #1a1a1a;
    padding: 18px 22px 28px;
    font-family: "Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif;
  }
  .flow-page-unit { width: 100%; box-sizing: border-box; }
  .flow-cover { text-align: center; padding: 24px 16px 28px; margin-bottom: 18px; }
  .flow-cover .flow-logo { width: 52px; height: 52px; object-fit: contain; display: block; margin: 0 auto 12px; }
  .flow-cover .co { font-size: 12px; color: #64748b; margin: 0 0 8px; letter-spacing: 0.04em; }
  .flow-cover h1 { margin: 0; font-size: 22px; color: #2e75b6; letter-spacing: 0.04em; }
  .flow-cover .sub { margin: 8px 0 0; font-size: 13px; color: #475569; }
  .flow-cover .date { margin-top: 12px; font-size: 11px; color: #94a3b8; }
  .flow-block {
    background: rgba(255,255,255,0.35);
    border: 1px solid rgba(255,255,255,0.95);
    border-radius: 12px;
    padding: 14px 16px;
    margin: 0 0 18px;
    box-shadow: 0 4px 16px rgba(46,117,182,0.08);
  }
  .flow-block h2 {
    margin: 0 0 10px;
    font-size: 15px;
    font-weight: 700;
    color: #2e75b6;
    border-bottom: 2px solid rgba(46,117,182,0.25);
    padding-bottom: 5px;
  }
  .flow-block h3 {
    margin: 12px 0 8px;
    font-size: 13px;
    font-weight: 700;
    color: #334155;
  }
  .flow-block h3:first-of-type { margin-top: 0; }
  .flow-subhead {
    margin: 10px 0 6px;
    font-size: 11.5px;
    font-weight: 700;
    color: #475569;
  }
  .flow-field {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    margin: 6px 0;
    font-size: 12px;
    line-height: 1.55;
  }
  .flow-label {
    flex: 0 0 auto;
    min-width: 7.5em;
    color: #334155;
    font-weight: 600;
  }
  .flow-value {
    flex: 1 1 12rem;
    color: #0f172a;
    border-bottom: 1px solid rgba(148,163,184,0.55);
    padding: 0 4px 2px;
    min-height: 1.2em;
    word-break: break-all;
  }
  .flow-value.is-muted { color: #94a3b8; font-style: italic; }
  .flow-value.is-link { color: #2563eb; }
  .flow-note {
    margin-top: 10px;
    padding: 10px 12px;
    background: rgba(248,250,252,0.85);
    border-left: 3px solid #f59e0b;
    font-size: 10.5px;
    line-height: 1.65;
    color: #475569;
  }
  .flow-note strong { color: #b45309; }
  .flow-consult {
    margin: 10px 0 14px;
    padding: 10px 12px;
    background: rgba(255,255,255,0.25);
    border: 1px dashed rgba(148,163,184,0.45);
    border-radius: 8px;
  }
  .flow-foot {
    margin-top: 4px;
    font-size: 10px;
    color: #94a3b8;
    text-align: center;
    line-height: 1.6;
  }
  .flow-export-page {
    box-sizing: border-box;
    width: ${FLOW_PDF_WIDTH}px;
    min-height: ${PDF_PAGE_HEIGHT_PX}px;
    position: relative;
    padding: 28px 22px 44px;
    background: ${PDF_PAGE_GRADIENT};
    font-family: "Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif;
  }
  .flow-export-page--no-header { padding-top: 32px; }
  .flow-export-page--no-header .flow-page-header { display: none; }
  .flow-export-page .flow-page-watermark {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: 280px;
    opacity: 0.1;
    filter: grayscale(1) brightness(1.35);
    pointer-events: none;
    z-index: 0;
  }
  .flow-export-page .flow-page-header {
    position: relative;
    z-index: 1;
    text-align: center;
    font-size: 11px;
    color: #64748b;
    letter-spacing: 0.06em;
    margin: 0 0 14px;
    padding-bottom: 8px;
    border-bottom: 1px solid rgba(148, 163, 184, 0.35);
  }
  .flow-export-page .flow-page-body { position: relative; z-index: 1; }
  .flow-export-page .flow-page-footer {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 14px;
    z-index: 1;
    text-align: center;
    font-size: 10px;
    color: #94a3b8;
  }
`;

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeFileName(name) {
  return String(name || "咨询流程表")
    .trim()
    .replace(/[\\/:*?"<>|]/g, "_")
    .slice(0, 40) || "咨询流程表";
}

function fieldRow(label, value, opts = {}) {
  const cls = ["flow-value"];
  if (opts.muted) cls.push("is-muted");
  if (opts.link && value) cls.push("is-link");
  const shown = opts.muted ? value : displayValue(value);
  return `
    <div class="flow-field">
      <span class="flow-label">${esc(label)}</span>
      <span class="${cls.join(" ")}">${esc(shown)}</span>
    </div>`;
}

function buildConsultBlock(index, c) {
  const n = index + 1;
  return `
    <div class="flow-consult" data-consult="${n}">
      <h3>【咨询${n}】</h3>
      <div class="flow-subhead">{事前确认}</div>
      ${fieldRow("咨询事项：", c.consultType)}
      ${fieldRow("咨询专业：", c.consultMajor)}
      ${fieldRow("咨询学长：", c.consultMentor)}
      ${fieldRow("咨询时间（经双方协调）：", c.consultTime)}
      ${fieldRow("咨询方式：", c.consultMethod || "线上腾讯会议")}
      <div class="flow-subhead">{事后确认}</div>
      ${fieldRow("咨询时长：", c.duration)}
      ${fieldRow("是否加时：", c.overtime)}
      ${fieldRow("咨询视频/音频记录：", c.recording)}
    </div>`;
}

function buildBasicSection(data) {
  return `
    <div class="flow-page-unit flow-block" data-section="basic">
      <h2>来访与套餐信息</h2>
      ${fieldRow("来访时间：", data.visitTime)}
      ${fieldRow("来访姓名：", data.visitorName)}
      ${fieldRow("来访年龄：", data.visitorAge)}
      ${fieldRow("来访年级：", data.grade)}
      ${fieldRow("家长姓名：", parentFieldValue(data, "parentName"), { muted: data.visitorIsAdult })}
      ${fieldRow("来访与家长关系：", parentFieldValue(data, "parentRelation"), { muted: data.visitorIsAdult })}
      ${fieldRow("选择套餐：", data.packageChoice)}
      ${fieldRow("来访意愿确认：", data.visitorConsent)}
      ${fieldRow("来访家长意愿确认：", data.visitorIsAdult ? "（来访已成年，不适用）" : displayValue(data.parentConsent), { muted: data.visitorIsAdult })}
    </div>`;
}

function buildDepositSection(data) {
  const notice = DEPOSIT_NOTICE.map((p) => esc(p)).join("<br />");
  return `
    <div class="flow-page-unit flow-block" data-section="deposit">
      <h2>定金支付</h2>
      ${fieldRow("定金支付（10%）：", data.depositPaid)}
      ${fieldRow("定金支付时间：", data.depositTime)}
      <div class="flow-note"><strong>【定金重要提示】</strong><br />${notice}</div>
    </div>`;
}

function buildQuizSection(data) {
  return `
    <div class="flow-page-unit flow-block" data-section="quiz">
      <h2>数理素质测验套餐【专业版】</h2>
      ${fieldRow("测验时间：", data.quizTime)}
      ${fieldRow("测验结果链接：", data.quizResultLink, { link: true })}
    </div>`;
}

function buildSummarySection(data) {
  return `
    <div class="flow-page-unit flow-block" data-section="summary">
      <h2>咨询完成汇总</h2>
      ${fieldRow("总咨询时长：", data.totalDuration)}
      ${fieldRow("共补时：", data.totalOvertime)}
      ${fieldRow("咨询产品完成确认：", data.completionConfirm)}
      ${fieldRow("完成时间：", data.completionTime)}
      ${fieldRow("赠送产品：", data.giftProducts)}
    </div>`;
}

function buildTailSection() {
  return `
    <div class="flow-page-unit flow-tail">
      <p class="flow-foot">本表由千殊教育「桥梁计划」教育咨询产品流程生成，请双方妥善留存。</p>
      <p class="flow-foot">官方网站：trillionsage.com · 公众号：桥梁计划 Bridge</p>
    </div>`;
}

/**
 * @typedef {import("./export-flow-shared.js").ReturnType<import("./export-flow-shared.js").createEmptyFormData>} FlowFormData
 */

/** @param {FlowFormData} data */
export function buildFlowFormHtml(data) {
  const generatedAt = data.generatedAt || new Date().toISOString().slice(0, 16).replace("T", " ");
  const consults = (data.consultations || []).map((c, i) => buildConsultBlock(i, c)).join("");

  return `
    <div class="flow-pdf-root" id="flowPdfRoot">
      <style>${FLOW_STYLES}</style>
      <div class="flow-page-unit flow-cover">
        <img class="flow-logo" src="${BRAND_LOGO_SRC}" alt="千殊教育" crossorigin="anonymous" />
        <p class="co">— 千殊教育 TrillionSage —</p>
        <h1>「桥梁计划」教育咨询产品流程表</h1>
        <p class="sub">${esc(data.visitorName) ? `来访：${esc(displayValue(data.visitorName, "—"))}` : "教育咨询产品流程记录"}</p>
        <p class="date">导出时间：${esc(generatedAt)}</p>
      </div>
      ${buildBasicSection(data)}
      ${buildDepositSection(data)}
      ${buildQuizSection(data)}
      <div class="flow-page-unit flow-block" data-section="consults">
        <h2>咨询记录</h2>
        ${consults}
      </div>
      ${buildSummarySection(data)}
      ${buildTailSection()}
    </div>`;
}

/** @param {HTMLElement} container @param {FlowFormData} data */
export function renderFlowInto(container, data) {
  container.innerHTML = buildFlowFormHtml(data);
  return container.querySelector(".flow-pdf-root");
}

function groupUnitsForFlowPdf(rootEl) {
  const pick = (sel) => rootEl.querySelector(sel);
  const cover = pick(".flow-cover");
  const basic = pick('[data-section="basic"]');
  const deposit = pick('[data-section="deposit"]');
  const quiz = pick('[data-section="quiz"]');
  const consults = pick('[data-section="consults"]');
  const summary = pick('[data-section="summary"]');
  const tail = pick(".flow-tail");

  return [
    [cover, basic, deposit].filter(Boolean),
    [quiz, consults].filter(Boolean),
    [summary, tail].filter(Boolean),
  ];
}

function computePdfImageLayout(captureHeightPx) {
  let drawW = PAGE_W_MM;
  let drawH = (captureHeightPx / FLOW_PDF_WIDTH) * PAGE_W_MM;
  if (drawH > PAGE_H_MM) {
    const ratio = PAGE_H_MM / drawH;
    drawW *= ratio;
    drawH = PAGE_H_MM;
  }
  return {
    x: (PAGE_W_MM - drawW) / 2,
    y: 0,
    w: drawW,
    h: drawH,
    captureHeightPx,
  };
}

function fillPdfPageBackground(pdf) {
  pdf.setFillColor(235, 235, 239);
  pdf.rect(0, 0, PAGE_W_MM, PAGE_H_MM, "F");
}

function canvasToJpeg(canvas, quality = 0.92) {
  return canvas.toDataURL("image/jpeg", quality);
}

async function captureFlowPage(units, pageIndex, totalPages, options = {}) {
  const hideHeader = options.hideHeader === true;
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-12000px;top:0;z-index:-1;opacity:0;pointer-events:none;";
  host.innerHTML = `
    <style>${FLOW_STYLES}</style>
    <style>
      .flow-export-page--capture {
        min-height: ${PDF_PAGE_HEIGHT_PX}px !important;
        height: auto !important;
      }
    </style>
    <div class="flow-export-page flow-export-page--capture${hideHeader ? " flow-export-page--no-header" : ""}">
      <img class="flow-page-watermark" src="${BRAND_LOGO_SRC}" alt="" crossorigin="anonymous" />
      <div class="flow-page-header">${PDF_HEADER_TEXT}</div>
      <div class="flow-page-body"></div>
      <div class="flow-page-footer">第${pageIndex}页/共${totalPages}页</div>
    </div>
  `;
  const body = host.querySelector(".flow-page-body");
  for (const u of units) body.appendChild(u.cloneNode(true));
  document.body.appendChild(host);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  const pageEl = host.querySelector(".flow-export-page");
  const captureHeightPx = Math.max(pageEl.offsetHeight, pageEl.scrollHeight, PDF_PAGE_HEIGHT_PX);
  const canvas = await window.html2canvas(pageEl, {
    scale: 2,
    useCORS: true,
    backgroundColor: PDF_PAGE_BG,
    logging: false,
    width: FLOW_PDF_WIDTH,
    height: captureHeightPx,
    windowWidth: FLOW_PDF_WIDTH,
    windowHeight: captureHeightPx,
  });
  host.remove();
  return { canvas, layout: computePdfImageLayout(captureHeightPx) };
}

/** @param {HTMLElement} rootEl @param {string} fileName */
export async function exportFlowElementToPdf(rootEl, fileName) {
  if (!rootEl) throw new Error("无可导出的流程表内容");
  await ensurePdfLibraries();
  const { jsPDF } = window.jspdf;
  if (!jsPDF || !window.html2canvas) {
    throw new Error("PDF 组件加载失败，请刷新后重试。");
  }

  if (document.fonts?.ready) await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  const pageGroups = groupUnitsForFlowPdf(rootEl);
  if (!pageGroups.length) throw new Error("流程表结构异常：未找到可导出板块");

  const totalPages = pageGroups.length;
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });

  for (let i = 0; i < pageGroups.length; i++) {
    if (i > 0) pdf.addPage();
    fillPdfPageBackground(pdf);
    const { canvas, layout } = await captureFlowPage(pageGroups[i], i + 1, totalPages, {
      hideHeader: i === 0,
    });
    pdf.addImage(canvasToJpeg(canvas), "JPEG", layout.x, layout.y, layout.w, layout.h);
  }

  pdf.save(fileName);
}

/** @param {FlowFormData} data */
export async function exportFlowFormToPdf(data) {
  const host = document.createElement("div");
  host.style.cssText = `position:fixed;left:0;top:0;width:${FLOW_PDF_WIDTH}px;z-index:-9999;opacity:0;pointer-events:none;`;
  renderFlowInto(host, data);
  document.body.appendChild(host);
  try {
    const root = host.querySelector(".flow-pdf-root");
    const name = safeFileName(data.visitorName);
    await exportFlowElementToPdf(root, `${name}_桥梁计划_教育咨询流程表.pdf`);
  } finally {
    host.remove();
  }
}
