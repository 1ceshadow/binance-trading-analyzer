'use client';

import { useMemo, useState } from 'react';
import { useTradingStore } from '@/lib/store';
import { PositionAnalyzer, type ClosedPosition } from '@/lib/positionAnalyzer';
import { format } from 'date-fns';

function PositionCard({ position, onExpand }: { position: ClosedPosition; onExpand: () => void }) {
  const isProfit = position.pnl >= 0;

  return (
    <div
      onClick={onExpand}
      className="bg-slate-800 border border-slate-700 hover:border-blue-600 rounded-lg p-4 cursor-pointer transition-all group"
    >
      {/* 头部：交易对 + 方向 + 盈亏 */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <span className="font-bold text-slate-100 text-lg">{position.symbol}</span>
          <span
            className={`text-xs font-bold px-2 py-1 rounded ${
              position.side === 'long'
                ? 'bg-green-900 text-green-200'
                : 'bg-red-900 text-red-200'
            }`}
          >
            {position.side === 'long' ? '做多' : '做空'}
          </span>
        </div>
        <div className="text-right">
          <div className={`text-xl font-bold ${isProfit ? 'text-green-400' : 'text-red-400'}`}>
            {isProfit ? '+' : ''}{position.pnl.toFixed(2)} USDT
          </div>
          <div className={`text-sm ${isProfit ? 'text-green-400' : 'text-red-400'}`}>
            {position.pnlPercent.toFixed(2)}%
          </div>
        </div>
      </div>

      {/* 中间：进出价格 */}
      <div className="flex justify-between gap-4 mb-3 text-sm">
        <div>
          <div className="text-slate-500 text-xs">进场价</div>
          <div className="text-slate-200 font-semibold">{position.entryPrice.toFixed(2)}</div>
        </div>
        <div className="text-slate-500 flex items-center">→</div>
        <div>
          <div className="text-slate-500 text-xs">出场价</div>
          <div className="text-slate-200 font-semibold">{position.exitPrice.toFixed(2)}</div>
        </div>
        <div className="flex-1 text-right">
          <div className="text-slate-500 text-xs">数量</div>
          <div className="text-slate-200 font-semibold">{position.quantity.toFixed(4)}</div>
        </div>
      </div>

      {/* 底部：时间 + 手续费 */}
      <div className="flex justify-between items-center text-xs border-t border-slate-700 pt-3">
        <div className="text-slate-500">
          {format(new Date(position.openTime), 'MMM dd HH:mm')} ~{' '}
          {format(new Date(position.closeTime), 'HH:mm')}
        </div>
        <div className="flex gap-4 text-slate-400">
          <span>{position.durationMinutes} min</span>
          <span>Fee: {position.totalFees.toFixed(4)}</span>
        </div>
      </div>

      {/* Hover 提示 */}
      <div className="mt-2 text-xs text-slate-500 group-hover:text-blue-400 transition-colors">
        点击查看详情 →
      </div>
    </div>
  );
}

export function PositionHistory() {
  const trades = useTradingStore((state) => state.trades);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filterSymbol, setFilterSymbol] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'long' | 'short'>('all');

  const positions = useMemo(() => {
    if (trades.length === 0) return [];
    const analyzer = new PositionAnalyzer(trades);
    return analyzer
      .getClosedPositions()
      .filter((p) => !filterSymbol || p.symbol.includes(filterSymbol))
      .filter((p) => {
        if (filterType === 'long') return p.side === 'long';
        if (filterType === 'short') return p.side === 'short';
        return true;
      });
  }, [trades, filterSymbol, filterType]);

  const stats = useMemo(() => {
    if (trades.length === 0) return null;
    const analyzer = new PositionAnalyzer(trades);
    return analyzer.getPositionStats();
  }, [trades]);

  if (trades.length === 0) {
    return (
      <div className="bg-slate-900 rounded-lg p-8 text-center">
        <p className="text-slate-400">没有交易数据，请先同步</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 统计概览 */}
      {stats && (
        <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-slate-900 rounded px-4 py-3">
              <div className="text-xs text-slate-500 mb-1">总仓位数</div>
              <div className="text-2xl font-bold text-slate-200">{stats.totalPositions}</div>
            </div>
            <div className="bg-slate-900 rounded px-4 py-3">
              <div className="text-xs text-slate-500 mb-1">盈利仓位</div>
              <div className="text-2xl font-bold text-green-400">{stats.profitablePositions}</div>
            </div>
            <div className="bg-slate-900 rounded px-4 py-3">
              <div className="text-xs text-slate-500 mb-1">亏损仓位</div>
              <div className="text-2xl font-bold text-red-400">{stats.losingPositions}</div>
            </div>
            <div className="bg-slate-900 rounded px-4 py-3">
              <div className="text-xs text-slate-500 mb-1">胜率</div>
              <div className="text-2xl font-bold text-blue-400">{stats.winRate.toFixed(1)}%</div>
            </div>
          </div>
        </div>
      )}

      {/* 过滤条 */}
      <div className="bg-slate-800 rounded-lg p-4 flex gap-4 items-center">
        <input
          type="text"
          placeholder="搜索交易对..."
          value={filterSymbol}
          onChange={(e) => setFilterSymbol(e.target.value)}
          className="flex-1 bg-slate-700 border border-slate-600 rounded px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <div className="flex gap-2">
          {(['all', 'long', 'short'] as const).map((type) => (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className={`px-4 py-2 rounded text-sm font-medium transition-colors ${
                filterType === type
                  ? type === 'long'
                    ? 'bg-green-600 text-white'
                    : type === 'short'
                    ? 'bg-red-600 text-white'
                    : 'bg-blue-600 text-white'
                  : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
              }`}
            >
              {type === 'all' ? '全部' : type === 'long' ? '做多' : '做空'}
            </button>
          ))}
        </div>
      </div>

      {/* 仓位卡片网格 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {positions.length === 0 ? (
          <div className="col-span-full text-center py-8 text-slate-400">无匹配结果</div>
        ) : (
          positions.map((position) => (
            <PositionCard
              key={position.id}
              position={position}
              onExpand={() => setExpandedId(expandedId === position.id ? null : position.id)}
            />
          ))
        )}
      </div>

      {/* 展开详情弹窗 */}
      {expandedId && positions.find((p) => p.id === expandedId) && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 max-w-2xl w-full mx-4">
            {(() => {
              const pos = positions.find((p) => p.id === expandedId)!;
              return (
                <div className="space-y-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <h2 className="text-2xl font-bold text-slate-100">{pos.symbol}</h2>
                      <p className="text-slate-400 text-sm">
                        {format(new Date(pos.openTime), 'yyyy-MM-dd HH:mm:ss')} ~{' '}
                        {format(new Date(pos.closeTime), 'yyyy-MM-dd HH:mm:ss')}
                      </p>
                    </div>
                    <button
                      onClick={() => setExpandedId(null)}
                      className="text-slate-400 hover:text-slate-200 text-2xl"
                    >
                      ×
                    </button>
                  </div>

                  <div className="bg-slate-900 rounded-lg p-4 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <div className="text-slate-500 text-sm">方向</div>
                        <div className={`text-lg font-bold ${pos.side === 'long' ? 'text-green-400' : 'text-red-400'}`}>
                          {pos.side === 'long' ? '做多' : '做空'}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 text-sm">总数量</div>
                        <div className="text-lg font-bold text-slate-200">{pos.quantity.toFixed(4)}</div>
                      </div>
                      <div>
                        <div className="text-slate-500 text-sm">平均入场价</div>
                        <div className="text-lg font-bold text-slate-200">{pos.entryPrice.toFixed(2)}</div>
                      </div>
                      <div>
                        <div className="text-slate-500 text-sm">平均出场价</div>
                        <div className="text-lg font-bold text-slate-200">{pos.exitPrice.toFixed(2)}</div>
                      </div>
                      <div>
                        <div className="text-slate-500 text-sm">持仓时间</div>
                        <div className="text-lg font-bold text-slate-200">
                          {Math.floor(pos.durationMinutes / 60)}h {pos.durationMinutes % 60}m
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 text-sm">总手续费</div>
                        <div className="text-lg font-bold text-slate-200">{pos.totalFees.toFixed(4)}</div>
                      </div>
                    </div>

                    {/* 入场详情 */}
                    <div className="border-t border-slate-700 pt-4">
                      <h4 className="text-sm font-semibold text-slate-300 mb-2">📈 入场交易 ({pos.entryTrades.length})</h4>
                      <div className="space-y-2 max-h-40 overflow-y-auto">
                        {pos.entryTrades.map((trade, idx) => (
                          <div key={idx} className="bg-slate-800 p-2 rounded text-xs text-slate-400">
                            {format(new Date(trade.timestamp), 'HH:mm:ss')} | {trade.amount.toFixed(4)} @ {trade.price.toFixed(2)} = {trade.cost.toFixed(2)} USDT
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 出场详情 */}
                    <div className="border-t border-slate-700 pt-4">
                      <h4 className="text-sm font-semibold text-slate-300 mb-2">📉 出场交易 ({pos.exitTrades.length})</h4>
                      <div className="space-y-2 max-h-40 overflow-y-auto">
                        {pos.exitTrades.map((trade, idx) => (
                          <div key={idx} className="bg-slate-800 p-2 rounded text-xs text-slate-400">
                            {format(new Date(trade.timestamp), 'HH:mm:ss')} | {trade.amount.toFixed(4)} @ {trade.price.toFixed(2)} = {trade.cost.toFixed(2)} USDT
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-900 rounded-lg p-4 text-center">
                    <div className="text-slate-500 text-sm mb-1">已实现盈亏</div>
                    <div className={`text-4xl font-bold ${pos.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {pos.pnl >= 0 ? '+' : ''}{pos.pnl.toFixed(2)} USDT
                    </div>
                    <div className={`text-lg mt-2 ${pos.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {pos.pnlPercent.toFixed(2)}%
                    </div>
                  </div>

                  <button
                    onClick={() => setExpandedId(null)}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded font-medium transition-colors"
                  >
                    关闭
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
