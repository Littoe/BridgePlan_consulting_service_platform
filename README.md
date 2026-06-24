# 桥梁计划 · 教育咨询服务流程平台

千殊教育（TrillionSage）「桥梁计划」咨询流程在线跟进系统。支持**引导员端**与**来访家庭端**双入口、实时同步、套餐化服务流程、合同/协议阅读确认、PDF 导出。

在线演示入口：打开 [`flow-tracker.html`](./flow-tracker.html)（需本地 HTTP 服务，见下方「快速开始」）。

---

## 功能概览

| 模块 | 说明 |
|------|------|
| 双端登录 | 家庭联合码（`trillionsage-XXXX`）/ 团队成员码 |
| 服务单管理 | 创建单号、家庭码、引导员昵称、订单列表 |
| 套餐流程 | 1v1 / 测验专业版 / 水晶 / 白银 / 黄金（含 3 次独立咨询） |
| 合同协议 | 隐私政策、咨询服务协议、测验须知、心理辅导须知 |
| 实时同步 | 同浏览器多窗口 `localStorage` + storage 事件 |
| PDF 导出 | 全流程完成后导出完整服务流程表 |

---

## 快速开始

```bash
# 在项目根目录启动静态服务（任选其一）
python -m http.server 8810 --bind 127.0.0.1
# 或：npx serve -l 8810
```

浏览器访问：

- 导航页：http://127.0.0.1:8810/
- 主应用：http://127.0.0.1:8810/flow-tracker.html
- 家长流程说明：http://127.0.0.1:8810/parent-flow-display.html

**内测说明**：团队成员码、家庭联合码当前为任意非空字符串即可（由 `flow-session.js` 管理会话与订单登记）。

---

## 项目结构

```
咨询流程表/
├── flow-tracker.html      # 主应用入口
├── flow-tracker.js        # 路由、事件、协议弹窗、同步
├── flow-tracker.css       # 主界面样式
├── flow-render.js         # 步骤面板 / 侧栏 / 感谢页渲染
├── flow-state.js          # 流程状态、完成判定、持久化
├── flow-session.js        # 登录、订单、家庭码
├── flow-packages.js       # 套餐定义、步骤管线、专业列表
├── flow-agreements.js     # 合同协议元数据、Markdown 渲染、阅读门控
├── flow-contract-codes.js # 合同编码生成（见 合同参考/合同编码方式.md）
├── flow-pinyin.js         # 姓名拼音首字母（合同编码用）
├── flow-pdf.js            # 完整流程表 PDF 导出
├── 合同参考/              # 协议 Markdown 模板（含 {{占位符}}）
├── assets/                # 主题 CSS、千殊 logo
├── vendor/                # html2canvas、jsPDF
├── 临时数据库/            # 校验期数据说明与 schema
├── 流程表.md              # 业务流程文字说明（与线上一致）
└── index.html             # 简易导航
```

---

## 流程阶段

### A · 前期意愿

1. **来访信息与套餐确认**（`a-intake`）— 真实姓名、学校、联系方式；阅读《信息收集及隐私政策》
2. **意愿确认**（`a-consent`）— 阅读《教育咨询服务协议》（含动态合同编码、附件确认）
3. **定金 / 全款确认**（`a-deposit` / `a-fullpay`）

### B · 过程跟进（业务环节可并行）

完成 A 后，以下环节**相互独立、可同时办理**（黄金套餐三次咨询各自独立事前/事后确认）：

- 剩余款项确认（`b-remaining`）
- 数理素质测验【专业版】（`b-quiz`）
- 咨询 N · 拟定时间与事前确认 / 事后确认（`b-consult-{n}-pre|post`）
- 联盟心理辅导（`b-psych`）

**门控规则**：

- 每次咨询的「事后确认」须在其「事前确认」完成后方可操作
- **步骤 C 须在 B 全部业务流程完成后才能进入**

### C · 服务完成

- 服务完成检验 → 赠送产品 → 服务完成确认（来访确认 + 引导员二次确认）
- 全流程完成后展示**感谢页**（logo 烟花动画 + 结语依次浮现）并支持导出 PDF

---

## 界面与交互（2026-06 更新）

1. **顶部双栏**：左侧身份卡（突出「当前套餐」），右侧「桥梁计划」服务流程跟进说明
2. **底部导航**：「上一步 / 下一步」位于主内容区正下方居中
3. **大文本框**：咨询「可咨询问题」、事后「学长寄语」为铺满主区的固定白底文本框（不可拖拽调节大小）
4. **协议弹窗**：滚动至底部 + 至少阅读 5 秒 + 文内按钮确认 → 方可勾选同意
5. **侧栏**：各环节显示关联合同简称及完成状态

---

## 合同与编码

- 模板目录：[`合同参考/`](./合同参考/)
- 编码规则：[`合同参考/合同编码方式.md`](./合同参考/合同编码方式.md)
- 运行时由 `flow-contract-codes.js` 根据来访信息、套餐、日期生成 `QS` 前缀合同编码
- 咨询服务协议附件阅读确认位于**全部附件最底端**（附件五之后、在线确认区之前）

---

## 数据与持久化

校验阶段数据存于浏览器 `localStorage`：

| Key | 用途 |
|-----|------|
| `bridge_flow_session_v1` | 当前登录会话 |
| `bridge_flow_orders_v2` | 订单登记表 |
| `bridge_flow_tracker_v2::{orderNo}` | 各单完整流程状态 |

导出/导入 JSON 见 [`临时数据库/README.md`](./临时数据库/README.md)。

---

## 技术说明

- 纯静态前端：HTML + CSS + ES Modules（无构建步骤）
- 模块通过 `?v=20260624a` 查询参数做缓存刷新
- PDF 依赖 `vendor/html2canvas.min.js`、`vendor/jspdf.umd.min.js`

---

## 相关仓库

GitHub：[Littoe/BridgePlan_consulting_service_platform](https://github.com/Littoe/BridgePlan_consulting_service_platform)

---

## 许可与联系

千殊教育 TrillionSage · 桥梁计划  
客服/引导助理：13360455457 · huty@trillionsage.com
