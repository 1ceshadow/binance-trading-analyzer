# 网站强化实现计划

## 🎯 概览

根据要求.md，需要实现6大功能强化。已修复的时间戳问题为基础。

---

## 📋 需求分析与优先级

### 优先级 1 - 核心功能（必做）

#### 1.1 完整数据同步 + 优化速度
**当前问题**：
- 只同步最近100条收入记录，导致交易对发现不完整
- 同步耗时30-60秒（内存溢出和网络限制）

**解决方案**：
1. **分批同步策略**
   - 使用分页查询收入记录（每次1000条，循环直到无新记录）
   - 缓存已知交易对，增量查询新交易对
   - 支持后台同步（不阻塞UI）

2. **前端优化**
   - 显示实时进度条（当前 X/Y 交易对）
   - 分步骤显示（发现交易对 → 拉取交易 → 聚合仓位）
   - 支持"只同步最近30天"快速同步选项

3. **后端优化**
   - 增加超时到 300 秒（现已改 120 秒）
   - 减小 rateLimit 到 100ms（平衡速度和限流）
   - 缓存交易对列表到 localStorage

**文件改动**：
- `src/lib/binanceClient.ts` - 重写 fetchAllUsdmTrades()
- `src/components/DataSyncPanel.tsx` - 改进进度UI
- `src/pages/api/fetch-trades.ts` - 添加分页逻辑

---

#### 1.2 资金曲线图增强
**当前**：只有简单的折线图，无对数坐标

**需求**：
- 三个数据源可切换：总资产、净利润(PnL)、持仓数量
- 三个时间粒度：日、周、月
- 对数/线性坐标可切换
- 显示回撤线

**技术方案**：
- ECharts 已支持，只需改 yAxis type: 'log'
- 新增图表选项控制条（按钮组）
- 计算周/月聚合数据

**文件改动**：
- `src/components/Charts.tsx` - 增强 EquityCurve 组件
- `src/pages/index.tsx` - 添加切换按钮

**代码示例**：
```typescript
// 支持对数坐标
const yAxisConfig = useLogScale ? { type: 'log' } : { type: 'value' };

// 按时间粒度聚合
const aggregateByPeriod = (trades, period: 'day' | 'week' | 'month') => {
  // 按指定粒度分组并求和
}
```

---

#### 1.3 日历版收益表现
**目标**：日历热力图（类似 GitHub commit 日历）

**设计**：
- 每个日期一个方块，颜色代表收益
- 绿色 = 盈利，红色 = 亏损，灰色 = 无交易
- 悬停显示当日详情（交易数、总盈亏、胜率）

**技术方案**：
- 利用现有的 timeDistributionAnalyzer 获取日期数据
- 用 Tailwind CSS Grid 构建日历
- ECharts heatmap 备选方案

**文件改动**：
- 新建 `src/components/CalendarHeatmap.tsx`
- 新建 `src/pages/calendar.tsx`
- 更新 Navigation

---

### 优先级 2 - 高价值功能（强做）

#### 2.1 智能对账（增强版）
**当前**：PositionAnalyzer 已做基础聚合

**需求**：
- 考虑资金费率（从收入历史提取）
- 显示实际成本（考虑手续费和资金费）
- 对账报告（对比Binance账户vs本地计算）

**技术方案**：
1. 新增方法：`getIncomeDetails()` 获取资金费明细
2. 改进 ClosedPosition：添加 `fundingFees` 字段
3. 新增 `AccountReconciliation` 类计算差异

**文件改动**：
- `src/lib/binanceClient.ts` - 添加 getIncomeDetails()
- `src/lib/positionAnalyzer.ts` - 增加资金费字段
- 新建 `src/lib/accountReconciliation.ts`
- 新建 `src/pages/reconciliation.tsx`

---

#### 2.2 K线图打点（TradingView集成）
**难度**：较高，可选功能

**方案**：
- 使用 TradingView Lightweight Charts（开源）
- 获取交易对 OHLC 数据（Binance API）
- 在 K线上标注：B（开仓）、加仓、减仓、S（平仓）

**集成点**：
- 新增 Binance 获取 OHLC 数据的方法
- 创建 Chart 组件包装 TradingView
- 链接到仓位详情页面

**文件改动**：
- `src/lib/binanceClient.ts` - 添加 fetchOHLC()
- 新建 `src/components/TradingViewChart.tsx`
- 新建 `src/pages/analysis/[symbol].tsx`

---

### 优先级 3 - UI/UX改进

#### 3.1 设置界面
**需求**：
- 将 API 凭证从首页移到设置页面
- 集中管理所有配置
- 新增配置项：同步范围（全部/30天/7天）、图表样式等

**设计**：
```
设置页面结构：
├── 账户设置
│   ├── API Key 管理
│   ├── API Secret 管理
│   └── 权限检查
├── 同步设置
│   ├── 同步范围选择
│   ├── 自动更新频率
│   └── 历史数据保留
├── 显示设置
│   ├── 图表样式（线性/对数）
│   ├── 时间粒度（日/周/月）
│   └── 主题选择
└── 数据管理
    ├── 导出数据
    ├── 导入备份
    └── 清空所有数据
```

**文件改动**：
- 新建 `src/pages/settings.tsx`
- 移动 `src/components/ApiKeyForm.tsx` → 成为设置子组件
- 改进 `src/lib/store.ts` - 添加用户偏好存储
- 更新 Navigation - 添加设置菜单

---

## 🔧 技术栈补充

### 已有工具
- ECharts 6.1.0（图表）
- Zustand 5.0.14（状态管理）
- Tailwind CSS 4（样式）
- CCXT 4.x（交易所API）

### 新增建议
- `dayjs` - 时间处理（已有 date-fns）
- `recharts` - 备选轻量级图表库
- `TradingView Lightweight Charts` - K线图（可选）

---

## 📊 实现顺序建议

```
第1阶段（关键）：
1. 修复时间戳同步 ✅ 完成
2. 优化数据同步（分批、进度条）
3. 改进设置界面（重新组织UI）

第2阶段（核心）：
4. 资金曲线图增强（对数坐标、时间粒度）
5. 日历版收益表现（日期热力图）

第3阶段（高价值）：
6. 智能对账增强（资金费）
7. 账户对账报告

第4阶段（可选）：
8. K线图打点集成
9. 性能优化
```

---

## ✅ 验收标准

### 完整数据同步
- [ ] 支持查询所有历史交易对（不限100个）
- [ ] 显示实时进度条
- [ ] 提供"快速同步"选项（最近30天）
- [ ] 同步耗时 < 120 秒

### 资金曲线图
- [ ] 三个数据源可切换（总资产/净利润/持仓数）
- [ ] 三个时间粒度可切换（日/周/月）
- [ ] 对数/线性坐标可切换
- [ ] 显示最大回撤

### 日历版收益
- [ ] 日历热力图能展示每天的盈亏
- [ ] 悬停显示详情
- [ ] 颜色编码清晰（绿/红/灰）

### 智能对账
- [ ] 计算资金费并列示
- [ ] 对比 Binance 账户数据
- [ ] 生成对账报告

### UI/UX改进
- [ ] API 凭证在设置页面管理
- [ ] 界面美观度提升 30%
- [ ] 新增设置项可访问

---

## 🚀 快速开始

要开始实现第 1 阶段，请：

```bash
# 1. 测试时间戳修复
npm run dev
# 尝试同步数据，观察是否解决时间戳错误

# 2. 如果通过，开始优化同步
# 修改 binanceClient.ts 的 fetchAllUsdmTrades()
```

---

要我先从哪个功能开始实现？建议顺序：
1. ✅ 修复时间戳（已完成）
2. **优化数据同步**（10-15分钟快速版）
3. 改进设置界面（30分钟）
4. 资金曲线图增强（20分钟）
5. 日历版收益表现（25分钟）

现在要开始第2项吗？
