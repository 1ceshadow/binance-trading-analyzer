'use client';

import { useMemo, useState } from 'react';
import { useTradingStore } from '@/lib/store';
import { format } from 'date-fns';

export function TradeList() {
  const trades = useTradingStore((state) => state.trades);
  const [sortField, setSortField] = useState<'time' | 'pnl' | 'symbol'>('time');
  const [sortAsc, setSortAsc] = useState(false);
  const [filterSymbol, setFilterSymbol] = useState('');

  const sortedAndFiltered = useMemo(() => {
    let filtered = trades.filter((t) => !filterSymbol || t.symbol.includes(filterSymbol));

    return filtered.sort((a, b) => {
      let aVal: any = 0;
      let bVal: any = 0;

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
  }, [trades, sortField, sortAsc, filterSymbol]);

  const paginatedTrades = useMemo(() => {
    return sortedAndFiltered.slice(0, 50);
  }, [sortedAndFiltered]);

  if (trades.length === 0) {
    return (
      <div className="bg-white shadow rounded-lg p-6 text-center text-gray-500">
        <p>没有交易数据</p>
      </div>
    );
  }

  return (
    <div className="bg-white shadow rounded-lg">
      <div className="p-6 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">交易明细</h2>
        <input
          type="text"
          placeholder="筛选交易对 (如: BTCUSDT)"
          value={filterSymbol}
          onChange={(e) => setFilterSymbol(e.target.value)}
          className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-blue-500"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="px-6 py-3 text-left font-semibold text-gray-700">时间</th>
              <th className="px-6 py-3 text-left font-semibold text-gray-700">交易对</th>
              <th className="px-6 py-3 text-left font-semibold text-gray-700">方向</th>
              <th className="px-6 py-3 text-right font-semibold text-gray-700">价格</th>
              <th className="px-6 py-3 text-right font-semibold text-gray-700">数量</th>
              <th
                className="px-6 py-3 text-right font-semibold text-gray-700 cursor-pointer hover:bg-gray-100"
                onClick={() => {
                  setSortField('pnl');
                  setSortAsc(!sortAsc);
                }}
              >
                盈亏 {sortField === 'pnl' && (sortAsc ? '↑' : '↓')}
              </th>
              <th className="px-6 py-3 text-right font-semibold text-gray-700">费用</th>
            </tr>
          </thead>
          <tbody>
            {paginatedTrades.map((trade, idx) => (
              <tr key={`${trade.orderId}-${idx}`} className="border-b border-gray-200 hover:bg-gray-50">
                <td className="px-6 py-3 text-gray-700">
                  {format(new Date(trade.timestamp), 'MM-dd HH:mm:ss')}
                </td>
                <td className="px-6 py-3 text-gray-700 font-medium">{trade.symbol}</td>
                <td className="px-6 py-3">
                  <span
                    className={`px-2 py-1 rounded text-white text-xs font-semibold ${
                      trade.side === 'buy' ? 'bg-green-600' : 'bg-red-600'
                    }`}
                  >
                    {trade.side === 'buy' ? '做多' : '做空'}
                  </span>
                </td>
                <td className="px-6 py-3 text-right text-gray-700">{trade.price.toFixed(2)}</td>
                <td className="px-6 py-3 text-right text-gray-700">{trade.amount.toFixed(4)}</td>
                <td
                  className={`px-6 py-3 text-right font-semibold ${
                    (trade.realizedPnl || 0) >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {((trade.realizedPnl || 0) >= 0 ? '+' : '')}{(trade.realizedPnl || 0).toFixed(2)}
                </td>
                <td className="px-6 py-3 text-right text-gray-700">{trade.commission.toFixed(4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 text-sm text-gray-600">
        显示前 50 条交易 (共 {sortedAndFiltered.length} 条)
      </div>
    </div>
  );
}
