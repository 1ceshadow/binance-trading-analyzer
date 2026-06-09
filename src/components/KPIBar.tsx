'use client';

import { useMemo } from 'react';
import { useTradingStore } from '@/lib/store';
import { AnalyticsEngine } from '@/lib/analytics';

export function KPIBar() {
  const trades = useTradingStore((state) => state.trades);

  const stats = useMemo(() => {
    if (trades.length === 0) return null;
    return new AnalyticsEngine(trades).calculateStats();
  }, [trades]);

  if (!stats) {
    return (
      <div className="bg-slate-800 rounded-lg p-4">
        <div className="text-center text-slate-400 text-sm">等待数据...</div>
      </div>
    );
  }

  const items = [
    {
      label: '总盈亏',
      value: stats.totalPnl.toFixed(2),
      color: stats.totalPnl >= 0 ? 'text-green-400' : 'text-red-400',
      bg: stats.totalPnl >= 0 ? 'bg-green-900' : 'bg-red-900',
    },
    {
      label: '胜率',
      value: `${stats.winRate.toFixed(1)}%`,
      color: stats.winRate >= 50 ? 'text-green-400' : 'text-red-400',
      bg: stats.winRate >= 50 ? 'bg-green-900' : 'bg-red-900',
    },
    {
      label: '最大回撤',
      value: `${stats.maxDrawdownPercent.toFixed(2)}%`,
      color: 'text-orange-400',
      bg: 'bg-orange-900',
    },
    {
      label: '盈利因子',
      value: isFinite(stats.profitFactor) ? stats.profitFactor.toFixed(2) : '∞',
      color: stats.profitFactor > 1 ? 'text-green-400' : 'text-red-400',
      bg: stats.profitFactor > 1 ? 'bg-green-900' : 'bg-red-900',
    },
  ];

  return (
    <div className="bg-slate-800 rounded-lg p-4 border border-slate-700">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {items.map((item, idx) => (
          <div key={idx} className={`${item.bg} rounded px-4 py-3`}>
            <div className="text-xs text-slate-400 mb-1">{item.label}</div>
            <div className={`text-2xl font-bold ${item.color}`}>
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {/* 交易统计行 */}
      <div className="mt-4 pt-4 border-t border-slate-700 grid grid-cols-3 md:grid-cols-6 gap-4 text-xs">
        <div>
          <span className="text-slate-500">总交易数</span>
          <div className="text-slate-200 font-semibold">{stats.totalTrades}</div>
        </div>
        <div>
          <span className="text-slate-500">赢的交易</span>
          <div className="text-green-400 font-semibold">{stats.winningTrades}</div>
        </div>
        <div>
          <span className="text-slate-500">亏的交易</span>
          <div className="text-red-400 font-semibold">{stats.losingTrades}</div>
        </div>
        <div>
          <span className="text-slate-500">平均赢利</span>
          <div className="text-green-400 font-semibold">+{stats.averageWin.toFixed(2)}</div>
        </div>
        <div>
          <span className="text-slate-500">平均亏损</span>
          <div className="text-red-400 font-semibold">-{stats.averageLoss.toFixed(2)}</div>
        </div>
        <div>
          <span className="text-slate-500">Sharpe Ratio</span>
          <div className="text-blue-400 font-semibold">{stats.sharpeRatio.toFixed(2)}</div>
        </div>
      </div>
    </div>
  );
}
