'use client';

import { useMemo } from 'react';
import { useTradingStore } from '@/lib/store';
import { AnalyticsEngine } from '@/lib/analytics';
import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';

function StatCard({
  label,
  value,
  unit = '',
  color = 'text-gray-900',
}: {
  label: string;
  value: number | string;
  unit?: string;
  color?: string;
}) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <p className="text-sm text-gray-600">{label}</p>
      <p className={`text-2xl font-bold mt-2 ${color}`}>
        {typeof value === 'number' ? value.toFixed(2) : value}
        <span className="text-lg ml-1">{unit}</span>
      </p>
    </div>
  );
}

export function Dashboard() {
  const trades = useTradingStore((state) => state.trades);

  const stats = useMemo(() => {
    if (trades.length === 0) return null;
    const engine = new AnalyticsEngine(trades);
    return engine.calculateStats();
  }, [trades]);

  if (!stats) {
    return (
      <div className="bg-white shadow rounded-lg p-6 text-center text-gray-500">
        <p>没有交易数据，请先同步</p>
      </div>
    );
  }

  const profitColor = stats.totalPnl >= 0 ? 'text-green-600' : 'text-red-600';
  const winRateColor = stats.winRate >= 50 ? 'text-green-600' : 'text-red-600';

  return (
    <div className="space-y-6">
      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">交易统计</h2>
        <p className="text-sm text-gray-600 mb-6">
          {format(stats.startDate, 'yyyy-MM-dd', { locale: zhCN })} 到{' '}
          {format(stats.endDate, 'yyyy-MM-dd', { locale: zhCN })}
        </p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="总交易数" value={stats.totalTrades} color="text-blue-600" />
          <StatCard label="胜率" value={stats.winRate} unit="%" color={winRateColor} />
          <StatCard label="总盈亏" value={stats.totalPnl} color={profitColor} />
          <StatCard
            label="盈利因子"
            value={isFinite(stats.profitFactor) ? stats.profitFactor : 0}
            color="text-blue-600"
          />
        </div>
      </div>

      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">风险指标</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="最大回撤" value={stats.maxDrawdown} color="text-orange-600" />
          <StatCard label="最大回撤%" value={stats.maxDrawdownPercent} unit="%" color="text-orange-600" />
          <StatCard label="连续赢" value={stats.consecutiveWins} color="text-green-600" />
          <StatCard label="连续亏" value={stats.consecutiveLosses} color="text-red-600" />
        </div>
      </div>

      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">收益分析</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="赢的交易" value={stats.winningTrades} color="text-green-600" />
          <StatCard label="亏的交易" value={stats.losingTrades} color="text-red-600" />
          <StatCard label="平均赢利" value={stats.averageWin} color="text-green-600" />
          <StatCard label="平均亏损" value={stats.averageLoss} color="text-red-600" />
        </div>
      </div>

      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">评分</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <StatCard label="Sharpe Ratio" value={stats.sharpeRatio} color="text-blue-600" />
          <StatCard
            label="交易周期"
            value={`${Math.floor(
              (stats.endDate.getTime() - stats.startDate.getTime()) / (1000 * 60 * 60 * 24)
            )}`}
            unit="天"
            color="text-blue-600"
          />
        </div>
      </div>
    </div>
  );
}
