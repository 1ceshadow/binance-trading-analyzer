'use client';

import { useMemo } from 'react';
import { useTradingStore } from '@/lib/store';
import { PositionAnalyzer } from '@/lib/positionAnalyzer';
import { TimeDistributionAnalyzer } from '@/lib/timeDistributionAnalyzer';
import { Navigation } from '@/components/Navigation';
import { DataSyncPanel } from '@/components/DataSyncPanel';
import { ApiKeyForm } from '@/components/ApiKeyForm';

export default function TimeDistributionPage() {
  const trades = useTradingStore((state) => state.trades);
  const apiCredentials = useTradingStore((state) => state.apiCredentials);

  const analysis = useMemo(() => {
    if (trades.length === 0) return null;
    const positionAnalyzer = new PositionAnalyzer(trades);
    const positions = positionAnalyzer.getClosedPositions();
    const timeAnalyzer = new TimeDistributionAnalyzer(positions);
    return {
      dailyWinRates: timeAnalyzer.getDailyWinRates(),
      hourlyStats: timeAnalyzer.getHourlyStats(),
      weeklyStats: timeAnalyzer.getWeeklyWinRates(),
      bestHours: timeAnalyzer.getBestTradingHours(),
      bestDays: timeAnalyzer.getBestTradingDays(),
    };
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

  if (!analysis) {
    return (
      <div className="min-h-screen bg-slate-950">
        <Navigation />
        <main className="max-w-7xl mx-auto px-4 py-6">
          <div className="text-center py-12 text-slate-400">
            没有数据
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
              <h1 className="text-2xl font-bold text-slate-100">⏰ 时间分析</h1>
              <p className="text-slate-400 text-sm mt-1">找到你的最佳交易时段</p>
            </div>

            {/* 每周交易分布 */}
            <div className="bg-slate-900 rounded-lg border border-slate-700 p-6">
              <h3 className="text-lg font-semibold text-white mb-4">📅 每周交易胜率</h3>
              <div className="grid grid-cols-7 gap-2">
                {analysis.weeklyStats.map(day => (
                  <div key={day.dayNum} className="text-center">
                    <div className="text-xs font-semibold text-slate-400 mb-2">{day.day}</div>
                    <div className={`p-3 rounded-lg border ${
                      day.trades === 0
                        ? 'bg-slate-800 border-slate-700 text-slate-500'
                        : day.winRate >= 50
                        ? 'bg-green-900/30 border-green-700 text-green-300'
                        : 'bg-red-900/30 border-red-700 text-red-300'
                    }`}>
                      <div className="text-sm font-bold">{day.winRate.toFixed(0)}%</div>
                      <div className="text-xs text-slate-400">{day.trades} 笔</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 每小时交易分布 */}
            <div className="bg-slate-900 rounded-lg border border-slate-700 p-6">
              <h3 className="text-lg font-semibold text-white mb-4">🕐 每小时胜率热力图</h3>
              <div className="space-y-2">
                {analysis.hourlyStats.map(hour => (
                  <div key={hour.hour} className="flex items-center gap-3">
                    <div className="w-12 text-xs font-semibold text-slate-400 text-right">
                      {String(hour.hour).padStart(2, '0')}:00
                    </div>
                    <div className="flex-1 h-6 bg-slate-800 rounded overflow-hidden relative">
                      {hour.trades > 0 && (
                        <div
                          className={`h-full transition-all ${
                            hour.winRate >= 50
                              ? 'bg-green-600'
                              : 'bg-red-600'
                          }`}
                          style={{ width: `${hour.winRate}%` }}
                        />
                      )}
                      <div className="absolute inset-0 flex items-center justify-between px-2 text-xs font-semibold text-white pointer-events-none">
                        <span>{hour.winRate.toFixed(0)}%</span>
                        {hour.trades > 0 && <span className="text-slate-300">{hour.trades} 笔</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 最佳交易时段 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* 最佳小时 */}
              <div className="bg-slate-900 rounded-lg border border-green-700 p-6">
                <h3 className="text-lg font-semibold text-green-400 mb-4">✨ 最佳交易小时</h3>
                <div className="space-y-2">
                  {analysis.bestHours.map((hour, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 bg-green-900/10 rounded border border-green-700">
                      <div>
                        <div className="text-sm font-semibold text-green-300">
                          {String(hour.hour).padStart(2, '0')}:00 - {String(hour.hour + 1).padStart(2, '0')}:00
                        </div>
                        <div className="text-xs text-slate-400">
                          {hour.wins} 胜 / {hour.trades} 交易
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-bold text-green-400">{hour.winRate.toFixed(1)}%</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 每日统计 */}
              <div className="bg-slate-900 rounded-lg border border-slate-700 p-6">
                <h3 className="text-lg font-semibold text-white mb-4">📊 交易活动分布</h3>
                <div className="space-y-2">
                  {(() => {
                    const totalTrades = analysis.dailyWinRates.reduce((sum, d) => sum + d.trades, 0);
                    const avgWinRate = (analysis.dailyWinRates.reduce((sum, d) => sum + d.winRate * d.trades, 0) / totalTrades).toFixed(1);
                    const totalPnl = analysis.dailyWinRates.reduce((sum, d) => sum + d.totalPnl, 0);

                    return (
                      <>
                        <div className="flex justify-between items-center p-3 bg-slate-800 rounded border border-slate-700">
                          <span className="text-slate-400">总交易天数</span>
                          <span className="font-bold text-white">{analysis.dailyWinRates.filter(d => d.trades > 0).length} 天</span>
                        </div>
                        <div className="flex justify-between items-center p-3 bg-slate-800 rounded border border-slate-700">
                          <span className="text-slate-400">平均每日胜率</span>
                          <span className="font-bold text-white">{avgWinRate}%</span>
                        </div>
                        <div className="flex justify-between items-center p-3 bg-slate-800 rounded border border-slate-700">
                          <span className="text-slate-400">总盈亏</span>
                          <span className={`font-bold ${totalPnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                            {totalPnl >= 0 ? '+' : ''}{totalPnl.toFixed(2)} USDT
                          </span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* 按日期的详细表格 */}
            <div className="bg-slate-900 rounded-lg border border-slate-700 overflow-hidden">
              <div className="p-4 border-b border-slate-700">
                <h3 className="text-lg font-semibold text-white">📋 每日详细数据</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-800 border-b border-slate-700">
                      <th className="px-4 py-3 text-left text-slate-300 font-semibold">日期</th>
                      <th className="px-4 py-3 text-right text-slate-300 font-semibold">交易笔数</th>
                      <th className="px-4 py-3 text-right text-slate-300 font-semibold">胜利</th>
                      <th className="px-4 py-3 text-right text-slate-300 font-semibold">亏损</th>
                      <th className="px-4 py-3 text-right text-slate-300 font-semibold">胜率</th>
                      <th className="px-4 py-3 text-right text-slate-300 font-semibold">盈亏</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.dailyWinRates
                      .filter(d => d.trades > 0)
                      .slice(0, 20)
                      .map(day => (
                        <tr key={day.date} className="border-b border-slate-800 hover:bg-slate-800/50">
                          <td className="px-4 py-3 text-slate-300">{day.date}</td>
                          <td className="px-4 py-3 text-right text-white font-semibold">{day.trades}</td>
                          <td className="px-4 py-3 text-right text-green-400">{day.wins}</td>
                          <td className="px-4 py-3 text-right text-red-400">{day.losses}</td>
                          <td className="px-4 py-3 text-right">
                            <span className={day.winRate >= 50 ? 'text-green-400 font-semibold' : 'text-red-400 font-semibold'}>
                              {day.winRate.toFixed(1)}%
                            </span>
                          </td>
                          <td className={`px-4 py-3 text-right font-semibold ${
                            day.totalPnl >= 0 ? 'text-green-400' : 'text-red-400'
                          }`}>
                            {day.totalPnl >= 0 ? '+' : ''}{day.totalPnl.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
