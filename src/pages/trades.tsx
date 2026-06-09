'use client';

import { useMemo, useState, useEffect } from 'react';
import { useTradingStore } from '@/lib/store';
import { Navigation } from '@/components/Navigation';
import { DataSyncPanel } from '@/components/DataSyncPanel';
import { ApiKeyForm } from '@/components/ApiKeyForm';
import { TagEditor } from '@/components/TagEditor';
import { format } from 'date-fns';

export default function TradesPage() {
  const trades = useTradingStore((state) => state.trades);
  const apiCredentials = useTradingStore((state) => state.apiCredentials);
  const tradeTags = useTradingStore((state) => state.tradeTags);
  const loadTagsFromStorage = useTradingStore((state) => state.loadTagsFromStorage);
  const [sortField, setSortField] = useState<'time' | 'pnl' | 'symbol'>('time');
  const [sortAsc, setSortAsc] = useState(false);
  const [filterSymbol, setFilterSymbol] = useState('');
  const [filterSide, setFilterSide] = useState<'all' | 'buy' | 'sell'>('all');
  const [selectedTradeId, setSelectedTradeId] = useState<string | null>(null);

  useEffect(() => {
    loadTagsFromStorage();
  }, [loadTagsFromStorage]);

  const filtered = useMemo(() => {
    return trades
      .filter((t) => !filterSymbol || t.symbol.includes(filterSymbol))
      .filter((t) => filterSide === 'all' || t.side === filterSide)
      .sort((a, b) => {
        let aVal: any, bVal: any;
        switch (sortField) {
          case 'time':
            aVal = a.timestamp;
            bVal = b.timestamp;
            break;
          case 'pnl':
            aVal = a.realizedPnl || 0;
            bVal = b.realizedPnl || 0;
            break;
          case 'symbol':
            aVal = a.symbol;
            bVal = b.symbol;
            break;
        }
        if (aVal < bVal) return sortAsc ? -1 : 1;
        if (aVal > bVal) return sortAsc ? 1 : -1;
        return 0;
      });
  }, [trades, sortField, sortAsc, filterSymbol, filterSide]);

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
              <h1 className="text-2xl font-bold text-slate-100">📝 成交记录</h1>
              <p className="text-slate-400 text-sm mt-1">共 {trades.length} 条成交记录</p>
            </div>

            {/* 过滤和排序 */}
            <div className="bg-slate-800 rounded-lg p-4 border border-slate-700 space-y-4">
              <div className="flex gap-4">
                <input
                  type="text"
                  placeholder="筛选交易对..."
                  value={filterSymbol}
                  onChange={(e) => setFilterSymbol(e.target.value)}
                  className="flex-1 bg-slate-700 border border-slate-600 rounded px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <div className="flex gap-2">
                  {(['all', 'buy', 'sell'] as const).map((type) => (
                    <button
                      key={type}
                      onClick={() => setFilterSide(type)}
                      className={`px-4 py-2 rounded text-sm font-medium transition-colors ${
                        filterSide === type
                          ? type === 'buy'
                            ? 'bg-green-600 text-white'
                            : type === 'sell'
                            ? 'bg-red-600 text-white'
                            : 'bg-blue-600 text-white'
                          : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                      }`}
                    >
                      {type === 'all' ? '全部' : type === 'buy' ? '买入' : '卖出'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="text-xs text-slate-400">
                显示 {filtered.length} / {trades.length} 条记录
              </div>
            </div>

            {/* 表格 */}
            <div className="bg-slate-800 rounded-lg border border-slate-700 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-900 border-b border-slate-700">
                    <tr>
                      <th className="px-4 py-3 text-left text-slate-300 font-semibold cursor-pointer hover:bg-slate-800"
                        onClick={() => {
                          setSortField('time');
                          setSortAsc(!sortAsc);
                        }}>
                        时间 {sortField === 'time' && (sortAsc ? '↑' : '↓')}
                      </th>
                      <th className="px-4 py-3 text-left text-slate-300 font-semibold cursor-pointer hover:bg-slate-800"
                        onClick={() => {
                          setSortField('symbol');
                          setSortAsc(!sortAsc);
                        }}>
                        交易对 {sortField === 'symbol' && (sortAsc ? '↑' : '↓')}
                      </th>
                      <th className="px-4 py-3 text-center text-slate-300 font-semibold">方向</th>
                      <th className="px-4 py-3 text-right text-slate-300 font-semibold">价格</th>
                      <th className="px-4 py-3 text-right text-slate-300 font-semibold">数量</th>
                      <th className="px-4 py-3 text-right text-slate-300 font-semibold cursor-pointer hover:bg-slate-800"
                        onClick={() => {
                          setSortField('pnl');
                          setSortAsc(!sortAsc);
                        }}>
                        盈亏 {sortField === 'pnl' && (sortAsc ? '↑' : '↓')}
                      </th>
                      <th className="px-4 py-3 text-right text-slate-300 font-semibold">手续费</th>
                      <th className="px-4 py-3 text-left text-slate-300 font-semibold">标签</th>
                      <th className="px-4 py-3 text-center text-slate-300 font-semibold">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((trade, idx) => {
                      const tradeTag = tradeTags.get(trade.id);
                      return (
                        <tr key={`${trade.orderId}-${idx}`} className="border-b border-slate-700 hover:bg-slate-700 transition">
                          <td className="px-4 py-3 text-slate-300">{format(new Date(trade.timestamp), 'MM-dd HH:mm:ss')}</td>
                          <td className="px-4 py-3 font-semibold text-slate-200">{trade.symbol}</td>
                          <td className="px-4 py-3 text-center">
                            <span className={`px-2 py-1 rounded text-xs font-bold ${
                              trade.side === 'buy' ? 'bg-green-900 text-green-200' : 'bg-red-900 text-red-200'
                            }`}>
                              {trade.side === 'buy' ? '买' : '卖'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right text-slate-300">{trade.price.toFixed(2)}</td>
                          <td className="px-4 py-3 text-right text-slate-300">{trade.amount.toFixed(4)}</td>
                          <td className={`px-4 py-3 text-right font-semibold ${
                            (trade.realizedPnl || 0) >= 0 ? 'text-green-400' : 'text-red-400'
                          }`}>
                            {((trade.realizedPnl || 0) >= 0 ? '+' : '')}{(trade.realizedPnl || 0).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-400">{trade.commission.toFixed(4)}</td>
                          <td className="px-4 py-3 text-left">
                            {tradeTag && tradeTag.tags.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {tradeTag.tags.map(tag => (
                                  <span key={tag} className="text-xs px-2 py-1 bg-blue-900/50 text-blue-200 rounded">
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <button
                              onClick={() => setSelectedTradeId(trade.id)}
                              className="text-blue-400 hover:text-blue-300 text-sm font-medium"
                            >
                              编辑
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </main>

      {selectedTradeId && (
        <TagEditor
          tradeId={selectedTradeId}
          onClose={() => setSelectedTradeId(null)}
        />
      )}
    </div>
  );
}
