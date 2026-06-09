'use client';

import { useMemo } from 'react';
import { useTradingStore } from '@/lib/store';
import { PositionAnalyzer } from '@/lib/positionAnalyzer';
import { StopLossAnalyzer } from '@/lib/stopLossAnalyzer';
import { Navigation } from '@/components/Navigation';
import { DataSyncPanel } from '@/components/DataSyncPanel';
import { ApiKeyForm } from '@/components/ApiKeyForm';

export default function RiskPage() {
  const trades = useTradingStore((state) => state.trades);
  const apiCredentials = useTradingStore((state) => state.apiCredentials);

  const analysis = useMemo(() => {
    if (trades.length === 0) return null;
    const positionAnalyzer = new PositionAnalyzer(trades);
    const positions = positionAnalyzer.getClosedPositions();
    const stopLossAnalyzer = new StopLossAnalyzer(positions);
    return {
      positions,
      analysis: stopLossAnalyzer.analyze(),
      consecutiveLosses: stopLossAnalyzer.getConsecutiveLosses(),
      maxConsecutiveLosses: stopLossAnalyzer.getMaxConsecutiveLosses(),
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

  const { analysis: data, consecutiveLosses, maxConsecutiveLosses } = analysis;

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
              <h1 className="text-2xl font-bold text-slate-100">⚠️ 风险管理</h1>
              <p className="text-slate-400 text-sm mt-1">止损止盈分析</p>
            </div>

            {/* 核心指标 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-slate-900 rounded-lg border border-slate-700 p-4">
                <div className="text-sm text-slate-400 mb-1">总仓位数</div>
                <div className="text-2xl font-bold text-white">{data.totalPositions}</div>
              </div>

              <div className="bg-slate-900 rounded-lg border border-slate-700 p-4">
                <div className="text-sm text-slate-400 mb-1">最大连续亏损</div>
                <div className="text-2xl font-bold text-red-400">{maxConsecutiveLosses}</div>
                <div className="text-xs text-slate-500 mt-1">笔</div>
              </div>

              <div className="bg-slate-900 rounded-lg border border-green-700 p-4">
                <div className="text-sm text-slate-400 mb-1">止盈次数</div>
                <div className="text-2xl font-bold text-green-400">{data.takeProfitCount}</div>
                <div className="text-xs text-slate-500 mt-1">{data.takeProfitPercent.toFixed(1)}%</div>
              </div>

              <div className="bg-slate-900 rounded-lg border border-red-700 p-4">
                <div className="text-sm text-slate-400 mb-1">止损次数</div>
                <div className="text-2xl font-bold text-red-400">{data.stoppedOutCount}</div>
                <div className="text-xs text-slate-500 mt-1">{data.stoppedOutPercent.toFixed(1)}%</div>
              </div>
            </div>

            {/* 详细分析 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* 止盈分析 */}
              <div className="bg-slate-900 rounded-lg border border-slate-700 p-6">
                <h3 className="text-lg font-semibold text-white mb-4">📈 止盈分析</h3>
                <div className="space-y-3">
                  <div>
                    <div className="text-xs text-slate-400 mb-1">止盈次数</div>
                    <div className="text-2xl font-bold text-green-400">
                      {data.takeProfitCount}
                      <span className="text-xs text-slate-400 ml-2">/ {data.totalPositions}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400 mb-1">平均止盈收益</div>
                    <div className="text-xl font-semibold text-green-400">
                      +{data.avgTakeProfitGain.toFixed(2)} USDT
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400 mb-1">单笔最大止盈</div>
                    <div className="text-xl font-semibold text-green-400">
                      +{data.largestTakeProfit.toFixed(2)} USDT
                    </div>
                  </div>
                </div>
              </div>

              {/* 止损分析 */}
              <div className="bg-slate-900 rounded-lg border border-slate-700 p-6">
                <h3 className="text-lg font-semibold text-white mb-4">📉 止损分析</h3>
                <div className="space-y-3">
                  <div>
                    <div className="text-xs text-slate-400 mb-1">止损次数</div>
                    <div className="text-2xl font-bold text-red-400">
                      {data.stoppedOutCount}
                      <span className="text-xs text-slate-400 ml-2">/ {data.totalPositions}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400 mb-1">平均止损亏损</div>
                    <div className="text-xl font-semibold text-red-400">
                      -{data.avgStopOutLoss.toFixed(2)} USDT
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400 mb-1">单笔最大止损</div>
                    <div className="text-xl font-semibold text-red-400">
                      -{data.largestStopOut.toFixed(2)} USDT
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 连续亏损记录 */}
            {consecutiveLosses.length > 0 && (
              <div className="bg-slate-900 rounded-lg border border-slate-700 p-6">
                <h3 className="text-lg font-semibold text-white mb-4">⚠️ 连续亏损记录</h3>
                <div className="space-y-2">
                  {consecutiveLosses.slice(0, 5).map((streak, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 bg-red-900/10 rounded border border-red-700">
                      <div>
                        <div className="text-sm font-semibold text-red-400">
                          连续亏损 {streak.count} 笔
                        </div>
                        <div className="text-xs text-slate-400">
                          位置: {streak.startIndex + 1} - {streak.endIndex + 1}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-semibold text-red-400">
                          -{streak.totalLoss.toFixed(2)} USDT
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 风险提示 */}
            <div className="bg-amber-900/20 border border-amber-700 rounded-lg p-4">
              <h4 className="text-sm font-semibold text-amber-200 mb-2">💡 风险提示</h4>
              <ul className="text-xs text-amber-200/80 space-y-1">
                <li>• 最大连续亏损: {maxConsecutiveLosses} 笔 - 检查是否需要改进风险管理策略</li>
                <li>• 止盈率: {data.takeProfitPercent.toFixed(1)}% - 目标保持高于 50%</li>
                <li>• 平均止损 / 止盈比: {(data.avgStopOutLoss / (data.avgTakeProfitGain || 1)).toFixed(2)}:1 - 理想比例应 &lt; 1:2</li>
              </ul>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
