# 临时数据库（咨询流程平台 · 校验期）

本文件夹用于**校验期间**记录、核对服务流程数据。它也是**未来独立后端**的数据落点占位（见下方 schema），方便后续把本文件夹整体移出、接入真正的数据库 / 服务端。

## 当前阶段（无后端）

校验时，平台数据存在**浏览器 localStorage** 里：

- 团队成员端（`flow-tracker.html` 团队成员登录）与家庭客户端（家庭联合码登录），
  在**同一浏览器的不同窗口**自动共享同一份数据；
- 任一端推进进度 / 填写内容后，另一端**实时刷新**（storage 事件 + 3 秒兜底轮询）。

> 注意：网页无法直接把文件写入本文件夹。要把数据落到这里做「核对记录」，
> 请用管理页（团队成员端）的 **导出全部数据(JSON)** 按钮，下载快照后存入本文件夹；
> 需要恢复时用 **导入数据(JSON)**。

## 快照 / 数据结构（schema：`bridge-flow-db/v1`）

导出的 JSON、以及将来独立后端建议遵循同一结构：

```jsonc
{
  "schema": "bridge-flow-db/v1",
  "exportedAt": "2026-06-17T09:00:00.000Z",
  "orders": {
    "BP-20260617-3039": {
      "orderNo": "BP-20260617-3039",
      "familyCode": "trillionsage-7715",
      "createdAt": "2026-06-17T03:59:00.000Z",
      "createdBy": "TEAM-001",
      "studentName": "",
      "packageId": "crystal"
    }
  },
  "states": {
    "BP-20260617-3039": { /* 该单完整流程状态，见 flow-state.js createEmptyFlowState() */ }
  }
}
```

### 流程状态扩展字段（2026-06）

`states[orderNo]` 除基础来访/套餐/咨询数据外，还包括：

| 字段 | 说明 |
|------|------|
| `a.visitorSchool` / `visitorPhone` / `visitorWechatQq` / `visitorEmail` | 来访学校与联系方式 |
| `a.parentPhone` / `parentWechatQq` / `parentEmail` | 家长联系方式 |
| `agreements.{privacy\|service\|quiz\|psych}` | 各协议同意状态、`confirmedAt`、文内 `docChecks` |
| `committedSteps` | 已锁定（保存/下一步后不可改）的环节 id |
| `meta.clientExportedAt` | 家庭端首次导出 PDF 时间 |

将来独立后端时，建议按单号分文件存放：

```
临时数据库/
  orders.json              # 订单登记表（上面的 orders 部分）
  states/
    BP-20260617-3039.json  # 各单完整流程状态
```

## 字段对应代码

- 订单登记：`flow-session.js`（`createOrder` / `loadOrders`）
- 单据流程状态：`flow-state.js`（`createEmptyFlowState` / `setAgreement`）
- 合同编码：`flow-contract-codes.js`、`flow-agreements.js`
- 身份分端与同步：`flow-tracker.js`

## 合同与协议

合同 Markdown 模板位于 `合同参考/`；线上阅读门控与步骤绑定见 `flow-agreements.js` 中 `agreementIdsForStep`：

| 步骤 | 协议 |
|------|------|
| `a-intake` | 信息收集及隐私政策 |
| `a-consent` | 教育咨询服务协议 |
| `b-quiz` | 数理素质测验【专业版】阅读须知 |
| `b-psych` | 联盟心理辅导知情同意与服务须知 |

PDF 导出中的协议确认行含合同编码与同意时间（`flow-pdf.js`）。
