'use client';

import { Navigation } from '@/components/Navigation';
import { useTradingStore } from '@/lib/store';
import { KPIBar } from '@/components/KPIBar';
import { EquityCurve, DailyPnLChart, SymbolPerformanceChart } from '@/components/Charts';

export default function AnalysisPage() {
  const trades = useTradingStore((state) => state.trades);

  if (trades.length === 0) {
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

  return (
    <div className="min-h-screen bg-slate-950">
      <Navigation />
      <main className="max-w-7xl mx-auto px-4 py-8 space-y-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-100 mb-2">🔍 交易分析</h1>
          <p className="text-slate-400">深度分析你的交易数据</p>
        </div>

        {/* KPI 指标 */}
        <div>
          <h2 className="text-xl font-bold text-slate-100 mb-4">核心指标</h2>
          <KPIBar />
        </div>

        {/* 图表 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
            <EquityCurve />
          </div>
          <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
            <SymbolPerformanceChart />
          </div>
        </div>

        <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
          <DailyPnLChart />
        </div>
      </main>
    </div>
  );
}
