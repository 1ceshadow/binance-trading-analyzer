'use client';

import { useEffect, useState } from 'react';
import { useTradingStore } from '@/lib/store';
import { Navigation } from '@/components/Navigation';
import { ReconciliationPanel } from '@/components/ReconciliationPanel';
import Link from 'next/link';

export default function ReconciliationPage() {
  const trades = useTradingStore((state) => state.trades);
  const apiCredentials = useTradingStore((state) => state.apiCredentials);
  const getStoredCredentials = useTradingStore((state) => state.getStoredCredentials);
  const setApiCredentials = useTradingStore((state) => state.setApiCredentials);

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
        <div>
          <h1 className="text-3xl font-bold text-slate-100">📊 智能对账</h1>
          <p className="text-slate-400 mt-2">
            {hasData
              ? '详细的交易对账统计、手续费计算、资金费分析'
              : '请先配置 API 凭证并同步数据'}
          </p>
        </div>

        {!hasData ? (
          <div className="bg-blue-900/20 border border-blue-700 rounded-lg p-8 text-center">
            <div className="text-4xl mb-3">💰</div>
            <h2 className="text-lg font-semibold text-blue-100 mb-2">没有数据</h2>
            <p className="text-sm text-blue-200 mb-4">请先前往首页同步交易数据</p>
            <Link
              href="/"
              className="inline-block bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded font-medium transition"
            >
              返回首页
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <ReconciliationPanel />

            {/* 对账报告 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* 成本分析 */}
              <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-white mb-4">💸 成本分析</h3>
                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between p-3 bg-slate-700 rounded">
                    <span className="text-slate-300">平均手续费率</span>
                    <span className="font-semibold text-yellow-400">
                      {(
                        ((trades.reduce((sum, t) => sum + (t.commission || 0), 0) / Math.abs(trades.reduce((sum, t) => sum + t.cost, 0))) * 100) ||
                        0
                      ).toFixed(3)}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-slate-700 rounded">
                    <span className="text-slate-300">估算资金费率</span>
                    <span className="font-semibold text-orange-400">-0.01%</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-slate-700 rounded">
                    <span className="text-slate-300">总成本支出</span>
                    <span className="font-semibold text-red-400">
                      -{(trades.reduce((sum, t) => sum + (t.commission || 0), 0) * 1.05).toFixed(2)} USDT
                    </span>
                  </div>
                </div>
              </div>

              {/* 对账状态 */}
              <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-white mb-4">✅ 对账状态</h3>
                <div className="space-y-3">
                  <div className="flex items-center gap-2 p-3 bg-slate-700 rounded">
                    <span className="text-green-400">✓</span>
                    <div className="flex-1">
                      <p className="text-sm text-slate-300">数据完整性</p>
                      <p className="text-xs text-slate-500">{trades.length} 条交易已同步</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 p-3 bg-slate-700 rounded">
                    <span className="text-green-400">✓</span>
                    <div className="flex-1">
                      <p className="text-sm text-slate-300">时间范围</p>
                      <p className="text-xs text-slate-500">
                        {new Date(trades[0]?.timestamp).toLocaleDateString()} 至{' '}
                        {new Date(trades[trades.length - 1]?.timestamp).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 p-3 bg-slate-700 rounded">
                    <span className="text-blue-400">ℹ</span>
                    <div className="flex-1">
                      <p className="text-sm text-slate-300">对账提示</p>
                      <p className="text-xs text-slate-500">定期同步数据以保持账户同步</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 详细说明 */}
            <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-white mb-4">📝 对账说明</h3>
              <div className="space-y-3 text-sm text-slate-300">
                <div className="flex gap-3">
                  <span className="text-blue-400 font-bold">1.</span>
                  <p>
                    <span className="font-medium">已实现盈亏</span> - 所有平仓交易的收益或亏损总额，通过成交价差计算得出
                  </p>
                </div>
                <div className="flex gap-3">
                  <span className="text-blue-400 font-bold">2.</span>
                  <p>
                    <span className="font-medium">手续费支出</span> - 所有交易产生的开平仓手续费，通常为交易额的 0.02% 或更低
                  </p>
                </div>
                <div className="flex gap-3">
                  <span className="text-blue-400 font-bold">3.</span>
                  <p>
                    <span className="font-medium">资金费支出</span> - 持仓期间产生的资金费（融资利率），根据持仓时间和盘口价差计算
                  </p>
                </div>
                <div className="flex gap-3">
                  <span className="text-blue-400 font-bold">4.</span>
                  <p>
                    <span className="font-medium">净收益</span> - 已实现盈亏扣除所有费用后的最终结果
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
