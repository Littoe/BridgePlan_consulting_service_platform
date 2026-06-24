/**
 * 服务流程跟进页 · 登录 / 管理页 / 状态绑定 / 交互
 */
import { buildChecklistItems, RECOMMEND_MAX, getPackageDef } from "./flow-packages.js?v=20260624a";
import {
  autoAdvanceStep,
  computeProgress,
  createEmptyFlowState,
  formatConfirmTime,
  isStepComplete,
  isTerminated,
  loadFlowState,
  rebuildForPackage,
  saveFlowState,
  syncPricing,
  terminateFlow,
  toggleConsent,
  commitStep,
  setAgreement,
  storageKey,
  STORAGE_BASE,
} from "./flow-state.js?v=20260624a";
import { getAgreement, loadAgreementHtml, MIN_READ_SECONDS, docChecksSatisfied, toggleDocCheck } from "./flow-agreements.js?v=20260624a";
import { renderMainHeader, renderSidebar, renderStepPanel, renderThankYou, isStepEditable } from "./flow-render.js?v=20260624a";
import { exportFlowStateToPdf } from "./flow-pdf.js?v=20260624a";
import {
  loadSession,
  saveSession,
  clearSession,
  loginStaff,
  loginFamily,
  enterOrderAsStaff,
  backToConsole,
  createOrder,
  listOrders,
  getOrder,
  updateOrderMeta,
  deleteOrder,
  formatDateTime,
  loadOrders,
  getGuideName,
  setGuideName,
  ORDERS_KEY,
} from "./flow-session.js?v=20260624a";

const QUIZ_EXPORT_KEY = "bridge_quiz_export_v1";

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getByPath(obj, path) {
  return path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);
}

function setByPath(obj, path, value) {
  const keys = path.split(".");
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (cur[keys[i]] == null) cur[keys[i]] = {};
    cur = cur[keys[i]];
  }
  cur[keys[keys.length - 1]] = value;
}

/** 是否为「确认」结构 { checked, confirmedAt }（含双方确认子项、完成/款项确认等） */
function isConsentObj(o) {
  return !!o && typeof o === "object" && "checked" in o && "confirmedAt" in o;
}

let session = loadSession();
let state = null; // 进入某个单号后才加载
let lastSyncStamp = ""; // 本窗口最近一次渲染所基于的 updatedAt，用于跨窗口同步去重

const els = {
  loginCover: document.getElementById("loginCover"),
  staffConsole: document.getElementById("staffConsole"),
  app: document.getElementById("app"),

  familyCodeInput: document.getElementById("familyCodeInput"),
  btnFamilyLogin: document.getElementById("btnFamilyLogin"),
  familyLoginMsg: document.getElementById("familyLoginMsg"),
  btnStaffToggle: document.getElementById("btnStaffToggle"),
  staffPanel: document.getElementById("staffPanel"),
  teamCodeInput: document.getElementById("teamCodeInput"),
  btnStaffLogin: document.getElementById("btnStaffLogin"),
  staffLoginMsg: document.getElementById("staffLoginMsg"),

  consoleWho: document.getElementById("consoleWho"),
  guideNameInput: document.getElementById("guideNameInput"),
  btnSaveGuide: document.getElementById("btnSaveGuide"),
  guideNameMsg: document.getElementById("guideNameMsg"),
  btnConsoleLogout: document.getElementById("btnConsoleLogout"),
  btnCreateOrder: document.getElementById("btnCreateOrder"),
  btnExportDb: document.getElementById("btnExportDb"),
  btnImportDb: document.getElementById("btnImportDb"),
  importDbFile: document.getElementById("importDbFile"),
  consoleStatus: document.getElementById("consoleStatus"),
  orderList: document.getElementById("orderList"),

  btnBackConsole: document.getElementById("btnBackConsole"),
  mainHeader: document.getElementById("mainHeader"),
  sidebar: document.getElementById("sidebar"),
  stepHost: document.getElementById("stepHost"),
  terminatedBanner: document.getElementById("terminatedBanner"),
  btnSave: document.getElementById("btnSave"),
  btnPrev: document.getElementById("btnPrev"),
  btnNext: document.getElementById("btnNext"),
  btnTerminate: document.getElementById("btnTerminate"),
  btnLogout: document.getElementById("btnLogout"),
  status: document.getElementById("status"),

  agreementModal: document.getElementById("agreementModal"),
  agreementModalTitle: document.getElementById("agreementModalTitle"),
  agreementModalBody: document.getElementById("agreementModalBody"),
  agreementReadHint: document.getElementById("agreementReadHint"),
  agreementAgreeCheck: document.getElementById("agreementAgreeCheck"),
  agreementAgreeText: document.getElementById("agreementAgreeText"),
  btnAgreementConfirm: document.getElementById("btnAgreementConfirm"),
  btnAgreementClose: document.getElementById("btnAgreementClose"),
};

function setStatus(msg, type = "") {
  els.status.textContent = msg;
  els.status.className = type ? `is-${type}` : "";
}

/* ============ 视图切换 ============ */

function showOnly(view) {
  els.loginCover.hidden = view !== "login";
  els.staffConsole.hidden = view !== "console";
  els.app.hidden = view !== "app";
}

function route() {
  if (!session.loggedIn) {
    showOnly("login");
    return;
  }
  if (session.role === "staff" && !session.orderNo) {
    showOnly("console");
    renderConsole();
    return;
  }
  // 进入具体单号
  state = loadFlowState(session.orderNo);
  // 身份只由登录方式决定，不可在页内切换
  state.role = session.role;
  syncOrderMetaIntoState();
  saveFlowState(state);
  showOnly("app");
  els.btnTerminate.hidden = session.role !== "staff";
  els.btnBackConsole.hidden = session.role !== "staff";
  render();
  autoImportQuizIfNeeded();
}

function syncOrderMetaIntoState() {
  const rec = getOrder(session.orderNo);
  if (rec) {
    state.meta.orderNo = rec.orderNo;
    state.meta.familyCode = rec.familyCode;
    state.meta.orderCreatedAt = formatDateTime(rec.createdAt);
    if (rec.createdByName) state.meta.guideName = rec.createdByName;
  }
}

/* ============ 登录 ============ */

els.btnStaffToggle?.addEventListener("click", () => {
  els.staffPanel.hidden = !els.staffPanel.hidden;
});

els.btnFamilyLogin?.addEventListener("click", () => {
  const code = els.familyCodeInput.value.trim();
  els.familyLoginMsg.className = "login-msg";
  if (!code) {
    els.familyLoginMsg.textContent = "请输入家庭联合码。";
    return;
  }
  try {
    loginFamily(code);
    session = loadSession();
    route();
  } catch (e) {
    els.familyLoginMsg.textContent = e?.message || "进入失败。";
  }
});

els.familyCodeInput?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") els.btnFamilyLogin.click();
});

els.btnStaffLogin?.addEventListener("click", () => {
  const team = els.teamCodeInput.value.trim();
  els.staffLoginMsg.className = "login-msg";
  if (!team) {
    els.staffLoginMsg.textContent = "请输入团队成员码。";
    return;
  }
  session = loginStaff(team);
  route();
});

els.teamCodeInput?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") els.btnStaffLogin.click();
});

/* ============ 管理页 ============ */

function renderConsole() {
  const guideName = getGuideName(session.teamCode);
  els.consoleWho.textContent = `团队成员：${session.teamCode}${guideName ? ` · 引导员：${guideName}` : ""}`;
  if (els.guideNameInput && document.activeElement !== els.guideNameInput) {
    els.guideNameInput.value = guideName;
  }
  const orders = listOrders(session.teamCode);
  if (!orders.length) {
    els.orderList.innerHTML = `<div class="order-empty">尚无服务流程。点击「＋ 创建服务流程」生成单号与家庭联合码。</div>`;
    return;
  }
  els.orderList.innerHTML = orders
    .map((o) => {
      const fs = loadFlowState(o.orderNo);
      const pkg = getPackageDef(fs.packageId);
      const progress = computeProgress(fs);
      const terminated = isTerminated(fs);
      const statusTag = terminated
        ? `<span class="order-tag tag-stop">已终止</span>`
        : progress.allComplete
          ? `<span class="order-tag tag-done">已完成</span>`
          : `<span class="order-tag tag-doing">进行中 ${progress.percent}%</span>`;
      const student = fs.a.visitorName || o.studentName || "（未填写来访）";
      return `
        <div class="order-card" data-order="${esc(o.orderNo)}">
          <div class="order-main">
            <button type="button" class="order-no" data-enter="${esc(o.orderNo)}">${esc(o.orderNo)}</button>
            ${statusTag}
          </div>
          <div class="order-meta">
            <span>家庭联合码：<strong class="fam-code">${esc(o.familyCode)}</strong>
              <button type="button" class="btn-copy" data-copy="${esc(o.familyCode)}">复制</button>
            </span>
            <span>来访：${esc(student)}</span>
            <span>套餐：${esc(pkg?.label || "未选择")}</span>
            <span>创建于：${esc(formatDateTime(o.createdAt))}</span>
          </div>
          <div class="order-bind">
            <label>绑定团队登录码
              <input type="text" class="bind-input" data-bindteam="${esc(o.orderNo)}" value="${esc(o.createdBy || "")}" placeholder="团队成员码" />
            </label>
            <button type="button" class="btn-secondary btn-sm" data-savebind="${esc(o.orderNo)}">改绑</button>
          </div>
          <div class="order-actions">
            <button type="button" class="btn-secondary btn-sm" data-enter="${esc(o.orderNo)}">进入引导员界面</button>
            <button type="button" class="btn-danger btn-sm" data-del="${esc(o.orderNo)}">删除</button>
          </div>
        </div>`;
    })
    .join("");
}

els.btnSaveGuide?.addEventListener("click", () => {
  const name = (els.guideNameInput?.value || "").trim();
  setGuideName(session.teamCode, name);
  els.guideNameMsg.textContent = name ? "已保存引导员昵称。" : "已清空引导员昵称。";
  renderConsole();
});

els.btnCreateOrder?.addEventListener("click", () => {
  const rec = createOrder(session.teamCode);
  // 初始化该单号的流程状态
  const fresh = createEmptyFlowState(undefined, rec.orderNo);
  fresh.meta.familyCode = rec.familyCode;
  fresh.meta.orderCreatedAt = formatDateTime(rec.createdAt);
  fresh.meta.guideName = rec.createdByName || getGuideName(session.teamCode);
  saveFlowState(fresh);
  els.consoleStatus.className = "console-status is-ok";
  els.consoleStatus.textContent = `已创建：单号 ${rec.orderNo} · 家庭联合码 ${rec.familyCode}`;
  renderConsole();
});

els.orderList?.addEventListener("click", (e) => {
  const enterBtn = e.target.closest("[data-enter]");
  if (enterBtn) {
    session = enterOrderAsStaff(session, enterBtn.getAttribute("data-enter"));
    route();
    return;
  }
  const copyBtn = e.target.closest("[data-copy]");
  if (copyBtn) {
    const code = copyBtn.getAttribute("data-copy");
    navigator.clipboard?.writeText(code).then(
      () => {
        els.consoleStatus.className = "console-status is-ok";
        els.consoleStatus.textContent = `已复制家庭联合码：${code}`;
      },
      () => {
        els.consoleStatus.className = "console-status";
        els.consoleStatus.textContent = `家庭联合码：${code}（请手动复制）`;
      }
    );
    return;
  }
  const saveBindBtn = e.target.closest("[data-savebind]");
  if (saveBindBtn) {
    const orderNo = saveBindBtn.getAttribute("data-savebind");
    const input = els.orderList.querySelector(`[data-bindteam="${CSS.escape(orderNo)}"]`);
    const newCode = (input?.value || "").trim();
    if (!newCode) {
      els.consoleStatus.className = "console-status";
      els.consoleStatus.textContent = "团队登录码不能为空。";
      return;
    }
    updateOrderMeta(orderNo, { createdBy: newCode });
    els.consoleStatus.className = "console-status is-ok";
    els.consoleStatus.textContent =
      newCode === session.teamCode
        ? `已将 ${orderNo} 绑定到当前团队码。`
        : `已将 ${orderNo} 改绑到团队码「${newCode}」（将从当前列表移出）。`;
    renderConsole();
    return;
  }
  const delBtn = e.target.closest("[data-del]");
  if (delBtn) {
    const orderNo = delBtn.getAttribute("data-del");
    if (confirm(`确定删除服务流程 ${orderNo}？（仅移除登记，流程数据保留）`)) {
      deleteOrder(orderNo);
      renderConsole();
    }
  }
});

els.btnConsoleLogout?.addEventListener("click", () => {
  session = clearSession();
  els.staffPanel.hidden = true;
  els.staffLoginMsg.textContent = "";
  showOnly("login");
});

els.btnBackConsole?.addEventListener("click", () => {
  session = backToConsole(session);
  route();
});

els.btnLogout?.addEventListener("click", () => {
  session = clearSession();
  els.familyLoginMsg.textContent = "";
  els.staffLoginMsg.textContent = "";
  els.staffPanel.hidden = true;
  showOnly("login");
});

/* ============ 主渲染 ============ */

function render() {
  try {
    syncPricing(state);
    const progress = computeProgress(state);
    if (!progress.pipeline.some((s) => s.id === state.currentStepId)) {
      state.currentStepId = progress.activeStepId || progress.pipeline[0]?.id || "a-intake";
    }
    els.mainHeader.innerHTML = renderMainHeader(state);
    els.sidebar.innerHTML = renderSidebar(state);
    // 全流程完成且停留在最后一步（且未终止）展示结束感谢页；返回上一步可回看各环节
    const lastStepId = progress.pipeline[progress.pipeline.length - 1]?.id;
    const showThankYou =
      progress.allComplete && !isTerminated(state) && state.currentStepId === lastStepId;
    els.stepHost.innerHTML = showThankYou
      ? renderThankYou(state)
      : renderStepPanel(state, state.currentStepId);
    // 主区仅保留上一步/下一步：完成页时隐藏「下一步」
    els.btnNext.hidden = showThankYou;
    renderTerminatedBanner();
    bindStepEvents();
    if (isTerminated(state)) {
      setStatus("服务已终止，流程为只读状态。", "error");
    } else {
      setStatus(
        progress.allComplete
          ? "全流程已完成，可在结束页导出完整服务流程表 PDF。"
          : `当前进行至：${progress.pipeline.find((s) => s.id === progress.activeStepId)?.title || ""}（${progress.percent}%）`
      );
    }
    lastSyncStamp = state?.meta?.updatedAt || lastSyncStamp;
  } catch (err) {
    console.error(err);
    els.stepHost.innerHTML = `<div class="step-panel"><p style="color:#b91c1c">页面渲染错误：${err?.message || err}</p><p style="font-size:0.85rem;color:#64748b">请尝试点击「退出」重新登录。</p></div>`;
    setStatus(err?.message || "渲染失败", "error");
  }
}

function renderTerminatedBanner() {
  const t = state.meta?.terminated;
  if (t?.flag) {
    els.terminatedBanner.hidden = false;
    els.terminatedBanner.innerHTML = `<strong>服务已于 ${esc(t.at)} 由${esc(t.by || "我方")}终止。</strong><br />终止备注：${esc(t.reason || "（未填写）")}`;
    els.btnTerminate.hidden = true;
  } else {
    els.terminatedBanner.hidden = true;
    els.btnTerminate.hidden = session.role !== "staff";
  }
}

function bindStepEvents() {
  const panel = els.stepHost.querySelector(".step-panel");
  if (!panel) return;
  panel.querySelectorAll("[data-bind]").forEach((el) => {
    const bind = el.getAttribute("data-bind");
    const evt = el.type === "checkbox" ? "change" : "input";
    el.addEventListener(evt, () => applyBinding(bind, el));
  });
  panel.querySelectorAll("[data-major]").forEach((el) => {
    el.addEventListener("change", () => toggleMajor(el.getAttribute("data-major"), el.checked));
  });
  panel.querySelectorAll("[data-overtime]").forEach((btn) => {
    btn.addEventListener("click", () => setOvertimeFlag(Number(btn.getAttribute("data-consult")), btn.getAttribute("data-overtime")));
  });
  panel.querySelectorAll("[data-agreement]").forEach((btn) => {
    btn.addEventListener("click", () => openAgreementModal(btn.getAttribute("data-agreement")));
  });
  const importBtn = panel.querySelector('[data-action="import-quiz"]');
  if (importBtn) importBtn.addEventListener("click", importQuizResult);
  const exportBtn = panel.querySelector('[data-action="export-pdf"]');
  if (exportBtn) exportBtn.addEventListener("click", doExportPdf);
}

async function doExportPdf() {
  if (!computeProgress(state).allComplete) {
    setStatus("流程尚未完成，暂不可导出。", "error");
    return;
  }
  // 客户端首次导出：记录下载时间，供引导员端显示（引导员导出不记录）
  if (session.role === "visitor" && !state.meta.clientExportedAt) {
    state.meta.clientExportedAt = formatConfirmTime();
    saveFlowState(state);
    render();
  }
  setStatus("正在生成完整流程表 PDF…");
  try {
    await exportFlowStateToPdf(state);
    setStatus("PDF 已下载。", "ok");
  } catch (e) {
    console.error(e);
    setStatus(e?.message || "导出失败", "error");
  }
}

/* ============ 协议 / 须知阅读弹窗 ============ */

let agreementCtx = null; // { id, def, canAgree, alreadyAgreed, reachedBottom, startTs }
let agreementInterval = null;
let agreementScrollHandler = null;

function updateAgreementGate() {
  if (!agreementCtx) return;
  const { canAgree, alreadyAgreed } = agreementCtx;
  const elapsed = (Date.now() - agreementCtx.startTs) / 1000;
  const remain = Math.max(0, Math.ceil(MIN_READ_SECONDS - elapsed));
  const readOk = agreementCtx.reachedBottom && elapsed >= MIN_READ_SECONDS;

  if (alreadyAgreed) {
    els.agreementReadHint.textContent = "您已阅读并同意本文件。";
    els.agreementReadHint.className = "agreement-read-hint ok";
  } else if (!canAgree) {
    els.agreementReadHint.textContent =
      session.role === "staff"
        ? "本文件需由家庭端阅读并同意；您可查看全文。"
        : "本文件由我方确认。";
    els.agreementReadHint.className = "agreement-read-hint wait";
  } else {
    const parts = [];
    parts.push(agreementCtx.reachedBottom ? "✓ 已读到底部" : "请继续向下滑动至全文底部");
    parts.push(remain > 0 ? `阅读计时 ${remain} 秒` : "✓ 已满足阅读时间");
    els.agreementReadHint.textContent = parts.join("　·　");
    els.agreementReadHint.className = `agreement-read-hint ${readOk ? "ready" : "todo"}`;
  }

  const checkEnabled = readOk && canAgree && !alreadyAgreed && docChecksSatisfied(state, agreementCtx.id);
  els.agreementAgreeCheck.disabled = !checkEnabled;
  els.btnAgreementConfirm.disabled = !(checkEnabled && els.agreementAgreeCheck.checked);
}

function onAgreementScroll() {
  const b = els.agreementModalBody;
  if (b.scrollTop + b.clientHeight >= b.scrollHeight - 6) {
    agreementCtx.reachedBottom = true;
  }
  updateAgreementGate();
}

async function openAgreementModal(id) {
  const def = getAgreement(id);
  if (!def || !state) return;
  const rec = state.agreements?.[id];
  const alreadyAgreed = !!(rec && rec.checked && rec.confirmedAt);
  const canAgree = (def.by === "both" || state.role === def.by) && !isTerminated(state);

  agreementCtx = { id, def, canAgree, alreadyAgreed, reachedBottom: false, startTs: Date.now() };

  els.agreementModalTitle.textContent = def.title;
  els.agreementAgreeText.textContent = def.agreeText;
  els.agreementAgreeCheck.checked = alreadyAgreed;
  els.agreementAgreeCheck.disabled = true;
  els.btnAgreementConfirm.disabled = true;
  els.btnAgreementConfirm.textContent = alreadyAgreed ? "已同意" : "同意并继续";
  els.agreementModalBody.innerHTML = '<p class="agreement-loading">正在载入文件内容…</p>';
  els.agreementModal.hidden = false;
  document.body.classList.add("modal-open");

  try {
    const html = await loadAgreementHtml(id, state);
    if (!agreementCtx || agreementCtx.id !== id) return;
    els.agreementModalBody.innerHTML = `<div class="agreement-doc">${html}</div>`;
    bindAgreementDocButtons();
  } catch (e) {
    els.agreementModalBody.innerHTML = `<p class="agreement-loading" style="color:#b91c1c">文件载入失败：${e?.message || e}</p>`;
  }
  els.agreementModalBody.scrollTop = 0;
  // 内容不足一屏时无需滚动，直接视为已读到底部
  if (els.agreementModalBody.scrollHeight <= els.agreementModalBody.clientHeight + 6) {
    agreementCtx.reachedBottom = true;
  }

  els.agreementModalBody.removeEventListener("scroll", agreementScrollHandler || (() => {}));
  agreementScrollHandler = onAgreementScroll;
  els.agreementModalBody.addEventListener("scroll", agreementScrollHandler);

  if (agreementInterval) clearInterval(agreementInterval);
  agreementInterval = setInterval(updateAgreementGate, 400);
  updateAgreementGate();
}

function bindAgreementDocButtons() {
  els.agreementModalBody.querySelectorAll("[data-doc-check]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!agreementCtx || !state) return;
      const checkId = btn.getAttribute("data-doc-check");
      const aid = btn.getAttribute("data-agreement-id") || agreementCtx.id;
      toggleDocCheck(state, aid, checkId);
      saveFlowState(state);
      const html = await loadAgreementHtml(aid, state);
      if (!agreementCtx || agreementCtx.id !== aid) return;
      const scrollTop = els.agreementModalBody.scrollTop;
      els.agreementModalBody.innerHTML = `<div class="agreement-doc">${html}</div>`;
      els.agreementModalBody.scrollTop = scrollTop;
      bindAgreementDocButtons();
      updateAgreementGate();
    });
  });
}

function closeAgreementModal() {
  els.agreementModal.hidden = true;
  document.body.classList.remove("modal-open");
  if (agreementInterval) {
    clearInterval(agreementInterval);
    agreementInterval = null;
  }
  if (agreementScrollHandler) {
    els.agreementModalBody.removeEventListener("scroll", agreementScrollHandler);
    agreementScrollHandler = null;
  }
  agreementCtx = null;
}

function confirmAgreement() {
  if (!agreementCtx || !agreementCtx.canAgree || agreementCtx.alreadyAgreed) return;
  if (!els.agreementAgreeCheck.checked) return;
  if (!docChecksSatisfied(state, agreementCtx.id)) {
    setStatus("请先完成文档内必选项的点击确认。", "error");
    return;
  }
  const { id, def } = agreementCtx;
  setAgreement(state, id, true);
  saveFlowState(state);
  closeAgreementModal();
  render();
  setStatus(`已阅读并同意${def.title}。`, "ok");
}

els.agreementAgreeCheck?.addEventListener("change", updateAgreementGate);
els.btnAgreementConfirm?.addEventListener("click", confirmAgreement);
els.agreementModal?.addEventListener("click", (e) => {
  if (e.target.closest("[data-agreement-close]")) closeAgreementModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && els.agreementModal && !els.agreementModal.hidden) closeAgreementModal();
});

function toggleMajor(id, checked) {
  const list = state.b.quiz.top5MajorIds || (state.b.quiz.top5MajorIds = []);
  if (checked) {
    if (!list.includes(id) && list.length < RECOMMEND_MAX) list.push(id);
  } else {
    const i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1);
  }
  saveFlowState(state);
  render();
}

function setOvertimeFlag(idx, flag) {
  const c = state.b.consults[idx];
  if (!c) return;
  c.overtimeFlag = flag;
  if (flag === "no") {
    c.overtimeUnits = 0;
    c.overtimeFee = 0;
  }
  saveFlowState(state);
  render();
}

function importQuizResult() {
  let payload = null;
  try {
    payload = JSON.parse(localStorage.getItem(QUIZ_EXPORT_KEY) || "null");
  } catch {
    payload = null;
  }
  if (!payload || !payload.resultLink) {
    setStatus("未找到最近的专业版测验结果，请先在测验页导出结果 PDF。", "error");
    return;
  }
  state.b.quiz.resultLink = payload.resultLink;
  if (Array.isArray(payload.top5)) {
    state.b.quiz.top5MajorIds = payload.top5.map((m) => m.id).filter(Boolean).slice(0, RECOMMEND_MAX);
  }
  if (payload.generatedAt && !state.b.quiz.quizDate) {
    const d = new Date(payload.generatedAt);
    if (!Number.isNaN(d.getTime())) {
      const p = (n) => String(n).padStart(2, "0");
      state.b.quiz.quizDate = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
      state.b.quiz.quizTime = `${p(d.getHours())}:${p(d.getMinutes())}`;
    }
  }
  saveFlowState(state);
  render();
  setStatus("已从最近专业版测验结果导入链接与推荐专业。", "ok");
}

function autoImportQuizIfNeeded() {
  if (!state || state.currentStepId !== "b-quiz") return;
  if (state.b.quiz.resultLink) return;
  if (!isStepEditable(state, "b-quiz")) return;
  try {
    const payload = JSON.parse(localStorage.getItem(QUIZ_EXPORT_KEY) || "null");
    if (payload && payload.resultLink) importQuizResult();
  } catch {
    /* ignore */
  }
}

function applyBinding(bind, el) {
  if (bind === "packageId") {
    state = rebuildForPackage(state, el.value);
    state.c.checklist = buildChecklistItems(state.packageId).map((item) => ({
      ...item,
      checked: false,
      confirmedAt: "",
    }));
    // 套餐变更后需双方重新确认
    state.a.packageConfirmed = {
      staff: { checked: false, confirmedAt: "" },
      visitor: { checked: false, confirmedAt: "" },
    };
    saveFlowState(state);
    if (state.meta.orderNo) updateOrderMeta(state.meta.orderNo, { packageId: state.packageId });
    render();
    return;
  }

  if (el.type === "checkbox") {
    if (/^c\.checklist\.\d+$/.test(bind)) {
      const idx = Number(bind.split(".")[2]);
      const item = state.c.checklist[idx];
      if (item) {
        item.checked = el.checked;
        item.confirmedAt = el.checked ? formatConfirmTime() : "";
      }
      saveFlowState(state);
      render();
      return;
    }
    const target = getByPath(state, bind);
    if (isConsentObj(target)) {
      toggleConsent(target, el.checked);
      saveFlowState(state);
      render();
      return;
    }
    // 其它布尔复选框（如 a.visitorIsAdult）走下方普通赋值
  }

  let value = el.value;
  if (el.type === "checkbox") value = el.checked;
  if (bind === "priceTier") value = Number(value);
  if (bind.includes("durationHours") || bind.includes("durationMinutes") || bind.endsWith("overtimeUnits")) {
    value = Number(value);
  }
  setByPath(state, bind, value);
  saveFlowState(state);
  if (bind === "a.visitorName" && state.meta.orderNo) {
    updateOrderMeta(state.meta.orderNo, { studentName: value });
  }

  if (
    ["a.visitorIsAdult", "a.visitorAge", "a.grade", "packageId", "priceTier"].includes(bind) ||
    bind.endsWith("overtimeUnits")
  ) {
    render();
  }
}

function goStep(stepId) {
  state.currentStepId = stepId;
  saveFlowState(state);
  render();
  autoImportQuizIfNeeded();
}

function stepNav(delta) {
  const pipeline = computeProgress(state).pipeline;
  const idx = pipeline.findIndex((s) => s.id === state.currentStepId);
  const next = pipeline[idx + delta];
  if (next) goStep(next.id);
}

els.btnSave?.addEventListener("click", () => {
  // 保存进度：本环节若已完成则提交锁定（确认项此后不可修改）
  const locked = commitStep(state, state.currentStepId);
  saveFlowState(state);
  render();
  setStatus(locked ? "已保存并锁定本环节，确认内容不可再修改。" : "已保存当前进度。", "ok");
});

els.btnPrev?.addEventListener("click", () => stepNav(-1));

els.btnNext?.addEventListener("click", () => {
  if (isTerminated(state)) {
    setStatus("服务已终止，无法继续。", "error");
    return;
  }
  // 本环节若已完成则自动保存并锁定（业务环节相互独立，无需强制顺序完成）
  if (isStepComplete(state, state.currentStepId)) {
    commitStep(state, state.currentStepId);
  }
  const progress = computeProgress(state);
  if (progress.allComplete) {
    // 全部业务流程完成：生成结语并进入结束页
    autoAdvanceStep(state);
    saveFlowState(state);
    render();
    autoImportQuizIfNeeded();
    return;
  }
  // 下一步：顺序浏览至下一环节（各业务环节可独立操作，可经左侧栏自由切换）
  const pipeline = progress.pipeline;
  const idx = pipeline.findIndex((s) => s.id === state.currentStepId);
  const next = pipeline[idx + 1];
  if (next) {
    goStep(next.id);
  } else {
    saveFlowState(state);
    render();
    setStatus("已是最后一个环节，请完成尚未确认的业务流程。", "ok");
  }
});

els.btnTerminate?.addEventListener("click", () => {
  if (session.role !== "staff") return;
  if (isTerminated(state)) return;
  const reason = prompt("确认终止本次服务流程？请填写终止备注（发生的情况）：", "");
  if (reason === null) return;
  terminateFlow(state, reason, "我方引导员");
  saveFlowState(state);
  render();
  setStatus("服务已终止，并已记录备注。", "ok");
});

els.sidebar?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-goto]");
  if (btn) goStep(btn.getAttribute("data-goto"));
});

/* ============ 跨窗口实时同步 ============ */
/**
 * 成员端与家庭端在「同一浏览器的不同窗口」共享 localStorage。
 * storage 事件在其它窗口写入时触发；再加 3 秒兜底轮询，
 * 任一端推进进度/填写内容后，另一端会自动刷新（保留本端当前步骤与正在输入的焦点）。
 * 说明：localStorage 不能写入磁盘文件夹，「临时数据库」用作校验快照（见管理页导出/导入）。
 */
function isEditingNow() {
  const el = document.activeElement;
  if (!el || !els.stepHost.contains(el)) return false;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

function syncFromStorage(key) {
  // 管理页：订单登记变化 → 刷新列表
  if ((!key || key === ORDERS_KEY) && session.loggedIn && session.role === "staff" && !session.orderNo) {
    if (!els.staffConsole.hidden) renderConsole();
    return;
  }
  if (!session.loggedIn || !session.orderNo) return;
  if (key && key !== storageKey(session.orderNo)) return;
  if (isEditingNow()) return; // 正在输入时不打断，待失焦或下次轮询再同步
  const keepStep = state?.currentStepId;
  state = loadFlowState(session.orderNo);
  state.role = session.role;
  syncOrderMetaIntoState();
  if (keepStep && computeProgress(state).pipeline.some((s) => s.id === keepStep)) {
    state.currentStepId = keepStep;
  }
  render();
}

window.addEventListener("storage", (e) => {
  if (e.key && e.key !== ORDERS_KEY && !String(e.key).startsWith(STORAGE_BASE)) return;
  syncFromStorage(e.key);
});

setInterval(() => {
  if (!session.loggedIn || !session.orderNo || isEditingNow()) return;
  try {
    const raw = localStorage.getItem(storageKey(session.orderNo));
    if (!raw) return;
    const stamp = JSON.parse(raw)?.meta?.updatedAt || "";
    if (stamp && stamp !== lastSyncStamp) syncFromStorage(storageKey(session.orderNo));
  } catch {
    /* ignore */
  }
}, 3000);

/* ============ 校验数据导出 / 导入（临时数据库快照） ============ */

function buildDbSnapshot() {
  const orders = loadOrders();
  const states = {};
  for (const orderNo of Object.keys(orders)) {
    try {
      const raw = localStorage.getItem(storageKey(orderNo));
      if (raw) states[orderNo] = JSON.parse(raw);
    } catch {
      /* ignore */
    }
  }
  return { schema: "bridge-flow-db/v1", exportedAt: new Date().toISOString(), orders, states };
}

els.btnExportDb?.addEventListener("click", () => {
  const snap = buildDbSnapshot();
  const blob = new Blob([JSON.stringify(snap, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const p = (n) => String(n).padStart(2, "0");
  const d = new Date();
  a.href = url;
  a.download = `flow-db_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.json`;
  a.click();
  URL.revokeObjectURL(url);
  els.consoleStatus.className = "console-status is-ok";
  els.consoleStatus.textContent = "已导出全部数据快照，可存入「临时数据库」文件夹作校验记录。";
});

els.btnImportDb?.addEventListener("click", () => els.importDbFile?.click());

els.importDbFile?.addEventListener("change", async () => {
  const file = els.importDbFile.files?.[0];
  if (!file) return;
  try {
    const snap = JSON.parse(await file.text());
    if (!snap || typeof snap !== "object" || !snap.orders) throw new Error("文件格式不符（缺少 orders）。");
    localStorage.setItem(ORDERS_KEY, JSON.stringify(snap.orders));
    for (const [orderNo, st] of Object.entries(snap.states || {})) {
      localStorage.setItem(storageKey(orderNo), JSON.stringify(st));
    }
    els.consoleStatus.className = "console-status is-ok";
    els.consoleStatus.textContent = "已导入数据快照。";
    renderConsole();
  } catch (e) {
    els.consoleStatus.className = "console-status";
    els.consoleStatus.textContent = `导入失败：${e?.message || e}`;
  } finally {
    els.importDbFile.value = "";
  }
});

/* ============ 启动 ============ */
route();
