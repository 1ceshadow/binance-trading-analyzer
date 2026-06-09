'use client';

import { useMemo } from 'react';
import { useTradingStore } from '@/lib/store';
import { Navigation } from '@/components/Navigation';
import { DataSyncPanel } from '@/components/DataSyncPanel';
import { ApiKeyForm } from '@/components/ApiKeyForm';
import { AnalyticsEngine } from '@/lib/analytics';

export default function AnalyticsPage() {
  const trades = useTradingStore((state) => state.trades);
  const apiCredentials = useTradingStore((state) => state.apiCredentials);

  const heatmapData = useMemo(() => {
    if (trades.length === 0) return [];
    const engine = new AnalyticsEngine(trades);
    return engine.getSymbolPerformance().sort((a, b) => b.totalPnl - a.totalPnl);
  }, [trades]);

  const pnlDistribution = useMemo(() => {
    if (trades.length === 0) return { profitable: 0, breakeven: 0, loss: 0 };
    const profitable = trades.filter((t) => (t.realizedPnl || 0) > 0).length;
    const breakeven = trades.filter((t) => (t.realizedPnl || 0) === 0).length;
    const loss = trades.filter((t) => (t.realizedPnl || 0) < 0).length;
    return { profitable, breakeven, loss };
  }, [trades]);

  const hourlyDistribution = useMemo(() => {
    if (trades.length === 0) return new Array(24).fill(0);
    const dist = new Array(24).fill(0);
    trades.forEach((trade) => {
      const hour = new Date(trade.timestamp).getHours();
      dist[hour]++;
    });
    return dist;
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

          <div className="lg:col-span-3 space-y-6">
            {/* 标题 */}
            <div>
              <h1 className="text-2xl font-bold text-slate-100">🔍 深度分析</h1>
              <p className="text-slate-400 text-sm mt-1">交易模式与趋势分析</p>
            </div>

            {/* 盈亏分布 */}
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
                <div className="text-sm text-slate-500 mb-2">盈利交易</div>
                <div className="text-4xl font-bold text-green-400">{pnlDistribution.profitable}</div>
                <div className="text-xs text-slate-400 mt-2">
                  {((pnlDistribution.profitable / trades.length) * 100).toFixed(1)}%
                </div>
              </div>
              <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
                <div className="text-sm text-slate-500 mb-2">平仓交易</div>
                <div className="text-4xl font-bold text-slate-300">{pnlDistribution.breakeven}</div>
                <div className="text-xs text-slate-400 mt-2">
                  {((pnlDistribution.breakeven / trades.length) * 100).toFixed(1)}%
                </div>
              </div>
              <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
                <div className="text-sm text-slate-500 mb-2">亏损交易</div>
                <div className="text-4xl font-bold text-red-400">{pnlDistribution.loss}</div>
                <div className="text-xs text-slate-400 mt-2">
                  {((pnlDistribution.loss / trades.length) * 100).toFixed(1)}%
                </div>
              </div>
            </div>

            {/* 交易对热力图 */}
            <div className="bg-slate-800 rounded-lg p-6 border border-slate-700 space-y-4">
              <h2 className="text-lg font-semibold text-slate-100">交易对盈亏热力图</h2>
              <div className="space-y-2">
                {heatmapData.slice(0, 15).map((perf, idx) => {
                  const max = heatmapData[0]?.totalPnl || 1;
                  const min = heatmapData[heatmapData.length - 1]?.totalPnl || 0;
                  const percent = ((perf.totalPnl - min) / (max - min)) * 100;
                  const isProfitable = perf.totalPnl > 0;

                  return (
                    <div key={idx} className="flex items-center gap-4">
                      <div className="w-20 text-sm font-semibold text-slate-300">{perf.symbol}</div>
                      <div className="flex-1 relative h-8 bg-slate-700 rounded overflow-hidden">
                        <div
                          className={`h-full ${
                            isProfitable ? 'bg-green-600' : 'bg-red-600'
                          }`}
                          style={{ width: `${Math.abs(percent)}%` }}
                        ></div>
                      </div>
                      <div className={`w-24 text-right font-bold ${
                        isProfitable ? 'text-green-400' : 'text-red-400'
                      }`}>
                        {isProfitable ? '+' : ''}{perf.totalPnl.toFixed(2)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 小时分布 */}
            <div className="bg-slate-800 rounded-lg p-6 border border-slate-700 space-y-4">
              <h2 className="text-lg font-semibold text-slate-100">交易时间分布 (按小时)</h2>
              <div className="flex items-end gap-1 h-48">
                {hourlyDistribution.map((count, hour) => {
                  const maxCount = Math.max(...hourlyDistribution);
                  const percent = (count / maxCount) * 100;
                  return (
                    <div
                      key={hour}
                      className="flex-1 bg-blue-600 rounded-t hover:bg-blue-500 transition group relative"
                      style={{ height: `${percent}%` }}
                      title={`${hour}:00 - ${count} 条交易`}
                    >
                      <div className="absolute -top-6 left-1/2 transform -translate-x-1/2 text-xs text-slate-300 opacity-0 group-hover:opacity-100 transition pointer-events-none">
                        {count}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between text-xs text-slate-400 mt-4">
                <span>0:00</span>
                <span>6:00</span>
                <span>12:00</span>
                <span>18:00</span>
                <span>23:00</span>
              </div>
            </div>

            {/* 统计摘要 */}
            <div className="grid grid-cols-2 gap-4 bg-slate-900 rounded-lg p-6 border border-slate-700">
              <div>
                <div className="text-slate-500 text-sm mb-2">最赚钱交易对</div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-slate-100">
                    {heatmapData[0]?.symbol}
                  </span>
                  <span className="text-lg font-semibold text-green-400">
                    +{heatmapData[0]?.totalPnl.toFixed(2)}
                  </span>
                </div>
              </div>
              <div>
                <div className="text-slate-500 text-sm mb-2">最亏交易对</div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-slate-100">
                    {heatmapData[heatmapData.length - 1]?.symbol}
                  </span>
                  <span className="text-lg font-semibold text-red-400">
                    {heatmapData[heatmapData.length - 1]?.totalPnl.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
