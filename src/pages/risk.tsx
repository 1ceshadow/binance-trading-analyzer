'use client';

import { useMemo } from 'react';
import { Navigation } from '@/components/Navigation';
import { useTradingStore } from '@/lib/store';
import { AnalyticsEngine } from '@/lib/analytics';

export default function RiskPage() {
  const trades = useTradingStore((state) => state.trades);

  const stats = useMemo(() => {
    if (trades.length === 0) return null;
    return new AnalyticsEngine(trades).calculateStats();
  }, [trades]);

  if (!stats) {
    return (
      <div className="min-h-screen bg-slate-950">
        <Navigation />
        <main className="max-w-7xl mx-auto px-4 py-8">
          <div className="bg-slate-800 border border-slate-700 rounded-lg p-8 text-center">
            <p className="text-slate-400">没有数据，请先同步交易记录</p>
          </div>
        </main>
      </div>
    );
  }

  const riskMetrics = [
    {
      category: '回撤分析',
      items: [
        {
          label: '最大回撤（USDT）',
          value: stats.maxDrawdown.toFixed(2),
          unit: 'USDT',
          color: 'text-orange-400',
          desc: '账户从最高点到最低点的最大下降'
        },
        {
          label: '最大回撤（%）',
          value: stats.maxDrawdownPercent.toFixed(2),
          unit: '%',
          color: 'text-orange-400',
          desc: '相对于账户最高点的下降百分比'
        },
      ]
    },
    {
      category: '连续性分析',
      items: [
        {
          label: '连续赢',
          value: stats.consecutiveWins,
          unit: '次',
          color: 'text-green-400',
          desc: '最长连续盈利交易次数'
        },
        {
          label: '连续亏',
          value: stats.consecutiveLosses,
          unit: '次',
          color: 'text-red-400',
          desc: '最长连续亏损交易次数'
        },
      ]
    },
    {
      category: '盈利效率',
      items: [
        {
          label: '盈利因子',
          value: isFinite(stats.profitFactor) ? stats.profitFactor.toFixed(2) : '∞',
          unit: 'x',
          color: stats.profitFactor > 1 ? 'text-green-400' : 'text-red-400',
          desc: '总盈利 / 总亏损。> 1 表示盈利大于亏损'
        },
        {
          label: 'Sharpe 比率',
          value: stats.sharpeRatio.toFixed(2),
          unit: '',
          color: stats.sharpeRatio > 1 ? 'text-green-400' : 'text-yellow-400',
          desc: '风险调整后的收益。> 1 表示超额收益'
        },
      ]
    },
    {
      category: '单笔分析',
      items: [
        {
          label: '平均赢利',
          value: stats.averageWin.toFixed(2),
          unit: 'USDT',
          color: 'text-green-400',
          desc: '每次获利交易的平均盈利'
        },
        {
          label: '平均亏损',
          value: stats.averageLoss.toFixed(2),
          unit: 'USDT',
          color: 'text-red-400',
          desc: '每次亏损交易的平均亏损'
        },
      ]
    }
  ];

  return (
    <div className="min-h-screen bg-slate-950">
      <Navigation />
      <main className="max-w-7xl mx-auto px-4 py-8 space-y-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-100 mb-2">⚠️ 风险指标</h1>
          <p className="text-slate-400">全面了解交易中的风险和效率指标</p>
        </div>

        <div className="space-y-8">
          {riskMetrics.map((section) => (
            <div key={section.category}>
              <h2 className="text-xl font-bold text-slate-100 mb-4">{section.category}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {section.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="bg-slate-800 border border-slate-700 rounded-lg p-6 hover:border-slate-600 transition-colors"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <p className="text-slate-400 text-sm">{item.label}</p>
                        <p className={`text-3xl font-bold mt-2 ${item.color}`}>
                          {item.value}
                          <span className="text-lg ml-1 opacity-75">{item.unit}</span>
                        </p>
                      </div>
                    </div>
                    <p className="text-slate-500 text-xs border-t border-slate-700 pt-3">
                      💡 {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* 风险等级评估 */}
        <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
          <h2 className="text-xl font-bold text-slate-100 mb-4">🎯 风险等级评估</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-slate-900 rounded">
              <span className="text-slate-300">最大回撤比例</span>
              <div className="flex items-center gap-2">
                <div className="w-48 bg-slate-700 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      stats.maxDrawdownPercent > 20
                        ? 'bg-red-600'
                        : stats.maxDrawdownPercent > 10
                        ? 'bg-yellow-600'
                        : 'bg-green-600'
                    }`}
                    style={{
                      width: `${Math.min(stats.maxDrawdownPercent, 100)}%`,
                    }}
                  ></div>
                </div>
                <span className="text-slate-200 font-semibold w-16 text-right">
                  {stats.maxDrawdownPercent.toFixed(1)}%
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between p-3 bg-slate-900 rounded">
              <span className="text-slate-300">胜率</span>
              <div className="flex items-center gap-2">
                <div className="w-48 bg-slate-700 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      stats.winRate > 60
                        ? 'bg-green-600'
                        : stats.winRate > 40
                        ? 'bg-yellow-600'
                        : 'bg-red-600'
                    }`}
                    style={{
                      width: `${stats.winRate}%`,
                    }}
                  ></div>
                </div>
                <span className="text-slate-200 font-semibold w-16 text-right">
                  {stats.winRate.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
