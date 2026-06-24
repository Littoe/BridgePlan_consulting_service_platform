/**
 * 流程会话与登录管理（多服务流程单号版）
 * - 双入口：团队成员（团队成员码）/ 家庭客户（家庭联合码）
 * - 团队成员登录后进入「服务流程管理页」，可创建/管理其名下多个服务流程单号。
 * - 创建服务流程时同时生成：服务流程单号 + 家庭联合码（含 trillionsage 字样）+ 创建时间，
 *   登记到「后台」（此处以 localStorage 模拟，接入网站后改为数据库）。
 * - 家庭客户凭家庭联合码进入对应单号的服务流程。
 */

export const SESSION_KEY = "bridge_flow_session_v1";
/** 模拟「后台数据库」：服务流程订单登记表（v2：以单号为键） */
export const ORDERS_KEY = "bridge_flow_orders_v2";
/** 引导员昵称表：以团队成员码为键 */
export const GUIDES_KEY = "bridge_flow_guides_v1";

/** 读取引导员昵称表 */
export function loadGuides() {
  try {
    const obj = JSON.parse(localStorage.getItem(GUIDES_KEY) || "{}");
    return obj && typeof obj === "object" ? obj : {};
  } catch {
    return {};
  }
}

/** 取某团队成员的引导员昵称（默认回退为团队码） */
export function getGuideName(teamCode) {
  const tc = String(teamCode || "").trim();
  return loadGuides()[tc] || "";
}

/** 设置某团队成员的引导员昵称 */
export function setGuideName(teamCode, name) {
  const tc = String(teamCode || "").trim();
  if (!tc) return;
  const guides = loadGuides();
  guides[tc] = String(name || "").trim();
  localStorage.setItem(GUIDES_KEY, JSON.stringify(guides));
}

/** @typedef {'staff'|'visitor'} SessionRole */

function nowIso() {
  return new Date().toISOString();
}

function pad(n) {
  return String(n).padStart(2, "0");
}

/** 生成服务流程单号：BP-YYYYMMDD-XXXX */
export function generateOrderNo(date = new Date()) {
  const ymd = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `BP-${ymd}-${rand}`;
}

/** 生成家庭联合码（含 trillionsage 字样） */
export function generateFamilyCode(existing = {}) {
  const used = new Set(Object.values(existing).map((o) => o.familyCode));
  let code = "";
  let guard = 0;
  do {
    code = `trillionsage-${Math.floor(1000 + Math.random() * 9000)}`;
    guard += 1;
  } while (used.has(code) && guard < 50);
  return code;
}

/** 读取订单登记表（对象，键为单号） */
export function loadOrders() {
  try {
    const obj = JSON.parse(localStorage.getItem(ORDERS_KEY) || "{}");
    return obj && typeof obj === "object" ? obj : {};
  } catch {
    return {};
  }
}

function saveOrders(orders) {
  localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
}

/**
 * 创建一个新的服务流程（我方引导员）。
 * @param {string} teamCode 团队成员码
 * @returns {{orderNo:string, familyCode:string, createdAt:string, createdBy:string, studentName:string, packageId:string}}
 */
export function createOrder(teamCode) {
  const orders = loadOrders();
  let orderNo = generateOrderNo();
  let guard = 0;
  while (orders[orderNo] && guard < 50) {
    orderNo = generateOrderNo();
    guard += 1;
  }
  const record = {
    orderNo,
    familyCode: generateFamilyCode(orders),
    createdAt: nowIso(),
    createdBy: String(teamCode || "").trim(),
    createdByName: getGuideName(teamCode), // 流程引导员昵称（创建时快照）
    studentName: "",
    packageId: "",
  };
  orders[orderNo] = record;
  saveOrders(orders);
  return record;
}

/** 按单号获取订单 */
export function getOrder(orderNo) {
  return loadOrders()[orderNo] || null;
}

/** 按家庭联合码查找订单 */
export function findOrderByFamilyCode(familyCode) {
  const code = String(familyCode || "").trim();
  if (!code) return null;
  const orders = loadOrders();
  return Object.values(orders).find((o) => o.familyCode === code) || null;
}

/** 列出某团队成员名下的订单（teamCode 为空则列出全部）；按创建时间倒序 */
export function listOrders(teamCode) {
  const tc = String(teamCode || "").trim();
  return Object.values(loadOrders())
    .filter((o) => !tc || o.createdBy === tc)
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}

/** 更新订单展示信息（如学生姓名、套餐），供管理页列表显示 */
export function updateOrderMeta(orderNo, patch) {
  const orders = loadOrders();
  if (!orders[orderNo]) return;
  orders[orderNo] = { ...orders[orderNo], ...patch };
  saveOrders(orders);
}

/** 删除订单（仅清登记，不动其流程数据） */
export function deleteOrder(orderNo) {
  const orders = loadOrders();
  delete orders[orderNo];
  saveOrders(orders);
}

/* ============ 会话 ============ */

export function emptySession() {
  return { loggedIn: false, role: "visitor", teamCode: "", orderNo: "" };
}

export function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return emptySession();
    return { ...emptySession(), ...JSON.parse(raw) };
  } catch {
    return emptySession();
  }
}

export function saveSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  return emptySession();
}

/** 我方登录（进入管理页，尚未选择具体单号） */
export function loginStaff(teamCode) {
  return saveSession({ loggedIn: true, role: "staff", teamCode: String(teamCode || "").trim(), orderNo: "" });
}

/** 我方进入某个服务流程的引导员界面 */
export function enterOrderAsStaff(session, orderNo) {
  return saveSession({ ...session, role: "staff", orderNo });
}

/** 我方返回管理页 */
export function backToConsole(session) {
  return saveSession({ ...session, orderNo: "" });
}

/**
 * 家庭客户登录：凭家庭联合码进入对应单号。
 * @param {string} familyCode
 */
export function loginFamily(familyCode) {
  const record = findOrderByFamilyCode(familyCode);
  if (!record) {
    throw new Error("未找到该家庭联合码对应的服务流程，请向引导员确认。");
  }
  saveSession({ loggedIn: true, role: "visitor", teamCode: "", orderNo: record.orderNo });
  return record;
}

export function formatDateTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
