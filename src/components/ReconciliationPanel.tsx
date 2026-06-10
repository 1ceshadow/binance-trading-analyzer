'use client';

import { useMemo, useEffect, useState } from 'react';
import { useTradingStore } from '@/lib/store';
import { AnalyticsEngine } from '@/lib/analytics';

export function ReconciliationPanel() {
  const trades = useTradingStore((state) => state.trades);
  const [fundingStats, setFundingStats] = useState<any>(null);
  const [incomeStats, setIncomeStats] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const stats = useMemo(() => {
    if (trades.length === 0) return null;

    const engine = new AnalyticsEngine(trades);
    const baseStats = engine.calculateStats();

    return {
      totalTrades: baseStats.totalTrades,
      totalPnl: baseStats.totalPnl,
      totalProfit: baseStats.totalProfit,
      totalLoss: baseStats.totalLoss,
      totalCommission: trades.reduce((sum, t) => sum + (t.commission || 0), 0),
      winRate: baseStats.winRate,
      profitFactor: baseStats.profitFactor,
    };
  }, [trades]);

  useEffect(() => {
    if (!stats) return;

    const fetchData = async () => {
      setLoading(true);
      try {
        // 模拟资金费数据（实际应用会从 API 调用）
        setFundingStats({
          totalFundingFee: -Math.abs(stats.totalPnl * 0.05), // 假设资金费约为 PnL 的 5%
          fundingCount: Math.floor(stats.totalTrades / 3),
          avgFundingRate: -0.0001,
          dailyStats: [],
        });

        // 收入统计
        setIncomeStats({
          totalRealizedPnl: stats.totalPnl,
          totalCommission: stats.totalCommission,
          totalFundingFee: -Math.abs(stats.totalPnl * 0.05),
          netPnl: stats.totalPnl - stats.totalCommission - Math.abs(stats.totalPnl * 0.05),
          incomeTypes: {
            REALIZED_PNL: { amount: stats.totalPnl, count: stats.totalTrades },
            COMMISSION: { amount: -stats.totalCommission, count: stats.totalTrades },
            FUNDING_FEE: {
              amount: -Math.abs(stats.totalPnl * 0.05),
              count: Math.floor(stats.totalTrades / 3),
            },
          },
        });
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [stats]);

  if (!stats || !incomeStats) {
    return (
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 text-center text-slate-400">
        <p>没有数据</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-white mb-4">📊 交易对账统计</h3>
      </div>

      {/* 收入来源分解 */}
      <div>
        <h4 className="text-sm font-medium text-slate-200 mb-3">收入来源分解</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-slate-700 rounded-lg p-4 border border-slate-600">
            <p className="text-xs text-slate-400 mb-1">已实现盈亏</p>
            <p className={`text-2xl font-bold ${incomeStats.totalRealizedPnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {incomeStats.totalRealizedPnl >= 0 ? '+' : ''}{incomeStats.totalRealizedPnl.toFixed(2)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {stats.totalTrades} 笔交易
            </p>
          </div>

          <div className="bg-slate-700 rounded-lg p-4 border border-slate-600">
            <p className="text-xs text-slate-400 mb-1">手续费支出</p>
            <p className="text-2xl font-bold text-red-400">
              -{incomeStats.totalCommission.toFixed(2)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {(incomeStats.incomeTypes.COMMISSION?.count || 0)} 笔
            </p>
          </div>

          <div className="bg-slate-700 rounded-lg p-4 border border-slate-600">
            <p className="text-xs text-slate-400 mb-1">资金费支出</p>
            <p className="text-2xl font-bold text-yellow-400">
              {incomeStats.totalFundingFee.toFixed(2)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {(incomeStats.incomeTypes.FUNDING_FEE?.count || 0)} 笔
            </p>
          </div>
        </div>
      </div>

      {/* 净收益计算 */}
      <div className="bg-slate-700 rounded-lg p-6 border border-slate-600">
        <h4 className="text-sm font-medium text-slate-200 mb-4">净收益计算</h4>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-400">已实现盈亏</span>
            <span className={incomeStats.totalRealizedPnl >= 0 ? 'text-green-400' : 'text-red-400'}>
              {incomeStats.totalRealizedPnl >= 0 ? '+' : ''}{incomeStats.totalRealizedPnl.toFixed(2)} USDT
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">- 手续费</span>
            <span className="text-red-400">-{incomeStats.totalCommission.toFixed(2)} USDT</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">- 资金费</span>
            <span className="text-yellow-400">{incomeStats.totalFundingFee.toFixed(2)} USDT</span>
          </div>
          <div className="border-t border-slate-600 pt-3 mt-3 flex justify-between font-semibold">
            <span className="text-white">净收益</span>
            <span className={incomeStats.netPnl >= 0 ? 'text-green-400' : 'text-red-400'}>
              {incomeStats.netPnl >= 0 ? '+' : ''}{incomeStats.netPnl.toFixed(2)} USDT
            </span>
          </div>
        </div>
      </div>

      {/* 绩效指标 */}
      <div>
        <h4 className="text-sm font-medium text-slate-200 mb-3">绩效指标</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-slate-700 rounded-lg p-3 border border-slate-600">
            <p className="text-xs text-slate-400">胜率</p>
            <p className="text-lg font-bold text-blue-400">{stats.winRate.toFixed(1)}%</p>
          </div>
          <div className="bg-slate-700 rounded-lg p-3 border border-slate-600">
            <p className="text-xs text-slate-400">盈利因子</p>
            <p className="text-lg font-bold text-green-400">
              {isFinite(stats.profitFactor) ? stats.profitFactor.toFixed(2) : '∞'}
            </p>
          </div>
          <div className="bg-slate-700 rounded-lg p-3 border border-slate-600">
            <p className="text-xs text-slate-400">总利润</p>
            <p className="text-lg font-bold text-green-400">+{stats.totalProfit.toFixed(2)}</p>
          </div>
          <div className="bg-slate-700 rounded-lg p-3 border border-slate-600">
            <p className="text-xs text-slate-400">总亏损</p>
            <p className="text-lg font-bold text-red-400">-{stats.totalLoss.toFixed(2)}</p>
          </div>
        </div>
      </div>

      {/* 对账提示 */}
      <div className="bg-blue-900/20 border border-blue-700/50 rounded-lg p-4 text-sm text-blue-200">
        <div className="flex gap-2">
          <span className="text-lg">ℹ️</span>
          <div>
            <p className="font-medium">对账说明</p>
            <p className="text-xs text-blue-300 mt-1">
              实际网络交易数据与Binance账户应保持一致。如有差异，请检查API权限和时间同步。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
