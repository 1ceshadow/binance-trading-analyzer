'use client';

import { useMemo, useState } from 'react';
import { useTradingStore } from '@/lib/store';
import { format } from 'date-fns';
import type { BinanceUserTrade } from '@/lib/binanceClient';

export function TradeTimeline() {
  const trades = useTradingStore((state) => state.trades);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filterSymbol, setFilterSymbol] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'win' | 'loss'>('all');

  const filtered = useMemo(() => {
    return trades
      .filter((t) => !filterSymbol || t.symbol.includes(filterSymbol))
      .filter((t) => {
        if (filterType === 'win') return (t.realizedPnl || 0) > 0;
        if (filterType === 'loss') return (t.realizedPnl || 0) < 0;
        return true;
      })
      .slice()
      .reverse();
  }, [trades, filterSymbol, filterType]);

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, BinanceUserTrade[]>();
    filtered.forEach((trade) => {
      const date = format(new Date(trade.timestamp), 'yyyy-MM-dd');
      if (!groups.has(date)) {
        groups.set(date, []);
      }
      groups.get(date)!.push(trade);
    });
    return Array.from(groups.entries());
  }, [filtered]);

  if (trades.length === 0) {
    return (
      <div className="bg-slate-900 rounded-lg p-8 text-center">
        <p className="text-slate-400">没有交易数据，请先同步</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 过滤条 */}
      <div className="bg-slate-800 rounded-lg p-4 flex gap-4 items-center">
        <input
          type="text"
          placeholder="筛选交易对 (如: BTCUSDT)"
          value={filterSymbol}
          onChange={(e) => setFilterSymbol(e.target.value)}
          className="flex-1 bg-slate-700 border border-slate-600 rounded px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <div className="flex gap-2">
          {(['all', 'win', 'loss'] as const).map((type) => (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className={`px-4 py-2 rounded text-sm font-medium transition-colors ${
                filterType === type
                  ? type === 'win'
                    ? 'bg-green-600 text-white'
                    : type === 'loss'
                    ? 'bg-red-600 text-white'
                    : 'bg-blue-600 text-white'
                  : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
              }`}
            >
              {type === 'all' ? '全部' : type === 'win' ? '盈利' : '亏损'}
            </button>
          ))}
        </div>
      </div>

      {/* 时间轴 */}
      <div className="space-y-8">
        {groupedByDate.length === 0 ? (
          <div className="text-center py-8 text-slate-400">无匹配结果</div>
        ) : (
          groupedByDate.map(([date, dayTrades]) => {
            const dayPnl = dayTrades.reduce((sum, t) => sum + (t.realizedPnl || 0), 0);
            const dayWins = dayTrades.filter((t) => (t.realizedPnl || 0) > 0).length;

            return (
              <div key={date} className="relative">
                {/* 日期分隔符 */}
                <div className="flex items-center gap-4 mb-4">
                  <div className="text-sm font-semibold text-slate-300 bg-slate-900 px-3 py-1 rounded">
                    {format(new Date(date), 'MMM dd, yyyy')}
                  </div>
                  <div className="flex-1 h-px bg-slate-700"></div>
                  <div
                    className={`text-sm font-bold px-3 py-1 rounded ${
                      dayPnl >= 0
                        ? 'bg-green-900 text-green-200'
                        : 'bg-red-900 text-red-200'
                    }`}
                  >
                    {dayPnl >= 0 ? '+' : ''}{dayPnl.toFixed(2)} ({dayWins}/{dayTrades.length})
                  </div>
                </div>

                {/* 该日的交易列表 */}
                <div className="space-y-2 pl-4 border-l-2 border-slate-600">
                  {dayTrades.map((trade, idx) => {
                    const pnl = trade.realizedPnl || 0;
                    const isExpanded = expandedId === `${date}-${idx}`;

                    return (
                      <div
                        key={`${date}-${idx}`}
                        className="bg-slate-800 rounded-lg border border-slate-700 hover:border-slate-600 transition-all cursor-pointer"
                        onClick={() =>
                          setExpandedId(
                            isExpanded ? null : `${date}-${idx}`
                          )
                        }
                      >
                        {/* 交易卡片头 */}
                        <div className="p-4 flex items-center justify-between">
                          <div className="flex-1 flex items-center gap-4">
                            {/* 时间 */}
                            <div className="text-xs text-slate-500 w-16">
                              {format(new Date(trade.timestamp), 'HH:mm:ss')}
                            </div>

                            {/* 交易对和方向 */}
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-100">
                                {trade.symbol}
                              </span>
                              <span
                                className={`text-xs font-bold px-2 py-1 rounded ${
                                  trade.side === 'buy'
                                    ? 'bg-green-900 text-green-200'
                                    : 'bg-red-900 text-red-200'
                                }`}
                              >
                                {trade.side === 'buy' ? '做多' : '做空'}
                              </span>
                            </div>

                            {/* 价格 × 数量 */}
                            <div className="text-sm text-slate-400">
                              {trade.price.toFixed(2)} × {trade.amount.toFixed(4)}
                            </div>
                          </div>

                          {/* 盈亏（右侧突出） */}
                          <div className="text-right">
                            <div
                              className={`text-lg font-bold ${
                                pnl >= 0
                                  ? 'text-green-400'
                                  : 'text-red-400'
                              }`}
                            >
                              {pnl >= 0 ? '+' : ''}{pnl.toFixed(2)}
                            </div>
                            <div className="text-xs text-slate-500">
                              {(
                                (pnl / (trade.price * trade.amount)) *
                                100
                              ).toFixed(2)}%
                            </div>
                          </div>
                        </div>

                        {/* 展开详情 */}
                        {isExpanded && (
                          <div className="border-t border-slate-700 p-4 bg-slate-900 text-sm space-y-2">
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <span className="text-slate-500">成本：</span>
                                <span className="text-slate-200 ml-2">
                                  {trade.cost.toFixed(2)} USDT
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-500">手续费：</span>
                                <span className="text-slate-200 ml-2">
                                  {trade.commission.toFixed(4)} {trade.commissionAsset}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-500">订单ID：</span>
                                <span className="text-slate-400 ml-2 text-xs font-mono">
                                  {trade.orderId}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-500">交易ID：</span>
                                <span className="text-slate-400 ml-2 text-xs font-mono">
                                  {trade.id}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
