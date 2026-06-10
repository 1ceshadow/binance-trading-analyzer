'use client';

import { useEffect, useState } from 'react';
import { useTradingStore } from '@/lib/store';
import { Navigation } from '@/components/Navigation';
import { ApiKeyForm } from '@/components/ApiKeyForm';
import { DataSyncPanel } from '@/components/DataSyncPanel';
import { ExportPanel } from '@/components/ExportPanel';
import { KPIBar } from '@/components/KPIBar';
import { EquityCurve, DailyPnLChart, SymbolPerformanceChart } from '@/components/Charts';
import Link from 'next/link';

export default function Home() {
  const apiCredentials = useTradingStore((state) => state.apiCredentials);
  const getStoredCredentials = useTradingStore((state) => state.getStoredCredentials);
  const setApiCredentials = useTradingStore((state) => state.setApiCredentials);
  const error = useTradingStore((state) => state.error);
  const trades = useTradingStore((state) => state.trades);
  const [showCharts, setShowCharts] = useState(false);

  useEffect(() => {
    const stored = getStoredCredentials();
    if (stored) {
      setApiCredentials(stored.apiKey, stored.apiSecret);
    }
  }, []);

  const hasData = trades.length > 0;

  return (
    <div className="min-h-screen bg-slate-950">
      <Navigation />

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {error && (
          <div className="bg-red-900 border border-red-700 text-red-100 px-4 py-3 rounded-lg flex items-center gap-2">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 左侧：数据同步和导出 */}
          <div className="lg:col-span-1 space-y-4">
            {!apiCredentials ? (
              <div className="bg-blue-900/20 border border-blue-700 rounded-lg p-6 text-center">
                <div className="text-4xl mb-3">🔑</div>
                <h2 className="text-lg font-semibold text-blue-100 mb-2">开始使用</h2>
                <p className="text-sm text-blue-200 mb-4">请先前往设置页面输入 API 凭证</p>
                <Link
                  href="/settings"
                  className="inline-block bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded font-medium transition"
                >
                  ⚙️ 前往设置
                </Link>
              </div>
            ) : (
              <>
                <DataSyncPanel />
                <ExportPanel />
              </>
            )}
          </div>

          {/* 右侧：主内容 */}
          <div className="lg:col-span-2 space-y-6">
            {/* 页面标题 */}
            <div>
              <h1 className="text-3xl font-bold text-slate-100">📊 交易仪表板</h1>
              <p className="text-slate-400 mt-2">
                {hasData
                  ? `已同步 ${trades.length} 条交易记录`
                  : '请先输入 API 凭证并同步数据'}
              </p>
            </div>

            {/* 核心指标 */}
            {hasData && <KPIBar />}

            {/* 快速导航 */}
            {hasData && (
              <div className="grid grid-cols-4 gap-3">
                <Link
                  href="/positions"
                  className="bg-slate-800 rounded-lg p-4 border border-slate-700 hover:border-blue-600 transition group"
                >
                  <div className="text-2xl mb-2">💼</div>
                  <div className="font-semibold text-slate-100 group-hover:text-blue-300 text-sm">历史仓位</div>
                  <div className="text-xs text-slate-500 mt-1">已平仓分析</div>
                </Link>
                <Link
                  href="/trades"
                  className="bg-slate-800 rounded-lg p-4 border border-slate-700 hover:border-blue-600 transition group"
                >
                  <div className="text-2xl mb-2">📝</div>
                  <div className="font-semibold text-slate-100 group-hover:text-blue-300 text-sm">成交记录</div>
                  <div className="text-xs text-slate-500 mt-1">详细明细表</div>
                </Link>
                <Link
                  href="/performance"
                  className="bg-slate-800 rounded-lg p-4 border border-slate-700 hover:border-blue-600 transition group"
                >
                  <div className="text-2xl mb-2">📈</div>
                  <div className="font-semibold text-slate-100 group-hover:text-blue-300 text-sm">绩效分析</div>
                  <div className="text-xs text-slate-500 mt-1">多维对标</div>
                </Link>
                <Link
                  href="/analytics"
                  className="bg-slate-800 rounded-lg p-4 border border-slate-700 hover:border-blue-600 transition group"
                >
                  <div className="text-2xl mb-2">🔍</div>
                  <div className="font-semibold text-slate-100 group-hover:text-blue-300 text-sm">深度分析</div>
                  <div className="text-xs text-slate-500 mt-1">热力图分析</div>
                </Link>
              </div>
            )}

            {/* 图表展开按钮 */}
            {hasData && (
              <button
                onClick={() => setShowCharts(!showCharts)}
                className="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg py-3 font-medium transition-colors"
              >
                {showCharts ? '▼ 隐藏图表' : '▶ 显示详细图表'}
              </button>
            )}

            {/* 图表区域 */}
            {hasData && showCharts && (
              <div className="space-y-6">
                <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
                  <EquityCurve />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
                    <DailyPnLChart />
                  </div>
                  <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
                    <SymbolPerformanceChart />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
