'use client';

import { useMemo, useState } from 'react';
import { useTradingStore } from '@/lib/store';
import { Navigation } from '@/components/Navigation';
import { DataSyncPanel } from '@/components/DataSyncPanel';
import { ApiKeyForm } from '@/components/ApiKeyForm';
import { AnalyticsEngine } from '@/lib/analytics';

export default function PerformancePage() {
  const trades = useTradingStore((state) => state.trades);
  const apiCredentials = useTradingStore((state) => state.apiCredentials);
  const [viewType, setViewType] = useState<'symbol' | 'daily'>('symbol');

  const symbolPerformance = useMemo(() => {
    if (trades.length === 0) return [];
    const engine = new AnalyticsEngine(trades);
    return engine.getSymbolPerformance().sort((a, b) => b.totalPnl - a.totalPnl);
  }, [trades]);

  const dailyPerformance = useMemo(() => {
    if (trades.length === 0) return [];
    const engine = new AnalyticsEngine(trades);
    return engine.getDailyPnL().sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [trades]);

  if (!apiCredentials) {
    return (
      <div className="min-h-screen bg-slate-950">
        <Navigation />
        <main className="max-w-7xl mx-auto px-4 py-6">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            <div className="lg:col-span-1">
              <ApiKeyForm />
            </div>
            <div className="lg:col-span-3 text-center py-12 text-slate-400">
              请先输入API凭证
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950">
      <Navigation />

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-1">
            <DataSyncPanel />
          </div>

          <div className="lg:col-span-3 space-y-4">
            {/* 标题 */}
            <div>
              <h1 className="text-2xl font-bold text-slate-100">📈 绩效分析</h1>
              <p className="text-slate-400 text-sm mt-1">多维度交易绩效对标</p>
            </div>

            {/* 切换视图 */}
            <div className="flex gap-2 bg-slate-800 rounded-lg p-2 border border-slate-700 w-fit">
              {(['symbol', 'daily'] as const).map((type) => (
                <button
                  key={type}
                  onClick={() => setViewType(type)}
                  className={`px-4 py-2 rounded text-sm font-medium transition-colors ${
                    viewType === type
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {type === 'symbol' ? '按交易对' : '按日期'}
                </button>
              ))}
            </div>

            {/* 按交易对 */}
            {viewType === 'symbol' && (
              <div className="bg-slate-800 rounded-lg border border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-900 border-b border-slate-700">
                      <tr>
                        <th className="px-4 py-3 text-left text-slate-300 font-semibold">交易对</th>
                        <th className="px-4 py-3 text-center text-slate-300 font-semibold">成交数</th>
                        <th className="px-4 py-3 text-right text-slate-300 font-semibold">总盈亏</th>
                        <th className="px-4 py-3 text-right text-slate-300 font-semibold">胜率</th>
                        <th className="px-4 py-3 text-right text-slate-300 font-semibold">平均/笔</th>
                      </tr>
                    </thead>
                    <tbody>
                      {symbolPerformance.map((perf, idx) => (
                        <tr key={idx} className="border-b border-slate-700 hover:bg-slate-700 transition">
                          <td className="px-4 py-3 font-semibold text-slate-200">{perf.symbol}</td>
                          <td className="px-4 py-3 text-center text-slate-300">{perf.trades}</td>
                          <td className={`px-4 py-3 text-right font-semibold ${
                            perf.totalPnl >= 0 ? 'text-green-400' : 'text-red-400'
                          }`}>
                            {perf.totalPnl >= 0 ? '+' : ''}{perf.totalPnl.toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-300">
                            {perf.winRate.toFixed(1)}%
                          </td>
                          <td className={`px-4 py-3 text-right font-semibold ${
                            perf.avgPnlPerTrade >= 0 ? 'text-green-400' : 'text-red-400'
                          }`}>
                            {perf.avgPnlPerTrade >= 0 ? '+' : ''}{perf.avgPnlPerTrade.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 按日期 */}
            {viewType === 'daily' && (
              <div className="grid grid-cols-1 gap-3">
                {dailyPerformance.map((daily, idx) => {
                  const isProfitable = daily.pnl >= 0;
                  return (
                    <div
                      key={idx}
                      className="bg-slate-800 rounded-lg p-4 border border-slate-700 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-semibold text-slate-100">{daily.date}</div>
                        <div className="text-sm text-slate-400">{daily.trades} 条成交</div>
                      </div>
                      <div className="text-right">
                        <div
                          className={`text-2xl font-bold ${
                            isProfitable ? 'text-green-400' : 'text-red-400'
                          }`}
                        >
                          {isProfitable ? '+' : ''}{daily.pnl.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
