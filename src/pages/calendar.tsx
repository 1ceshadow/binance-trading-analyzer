'use client';

import { useEffect, useState } from 'react';
import { useTradingStore } from '@/lib/store';
import { Navigation } from '@/components/Navigation';
import { CalendarHeatmap } from '@/components/CalendarHeatmap';
import Link from 'next/link';

export default function CalendarPage() {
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
          <h1 className="text-3xl font-bold text-slate-100">📅 收益热力图</h1>
          <p className="text-slate-400 mt-2">
            {hasData
              ? '按日期展示每日盈亏情况，绿色表示盈利，红色表示亏损'
              : '请先配置 API 凭证并同步数据'}
          </p>
        </div>

        {!hasData ? (
          <div className="bg-blue-900/20 border border-blue-700 rounded-lg p-8 text-center">
            <div className="text-4xl mb-3">📊</div>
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
            <CalendarHeatmap />

            {/* 统计信息 */}
            <div className="grid grid-cols-3 gap-6">
              <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
                <p className="text-slate-400 text-sm mb-2">总交易天数</p>
                <p className="text-3xl font-bold text-white">
                  {new Set(trades.map((t) => new Date(t.timestamp).toISOString().split('T')[0])).size}
                </p>
              </div>

              <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
                <p className="text-slate-400 text-sm mb-2">盈利天数</p>
                <p className="text-3xl font-bold text-green-400">
                  {(() => {
                    const dailyMap = new Map<string, number>();
                    trades.forEach((trade) => {
                      const date = new Date(trade.timestamp).toISOString().split('T')[0];
                      dailyMap.set(date, (dailyMap.get(date) || 0) + (trade.realizedPnl || 0));
                    });
                    return Array.from(dailyMap.values()).filter((pnl) => pnl > 0).length;
                  })()}
                </p>
              </div>

              <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
                <p className="text-slate-400 text-sm mb-2">亏损天数</p>
                <p className="text-3xl font-bold text-red-400">
                  {(() => {
                    const dailyMap = new Map<string, number>();
                    trades.forEach((trade) => {
                      const date = new Date(trade.timestamp).toISOString().split('T')[0];
                      dailyMap.set(date, (dailyMap.get(date) || 0) + (trade.realizedPnl || 0));
                    });
                    return Array.from(dailyMap.values()).filter((pnl) => pnl < 0).length;
                  })()}
                </p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
