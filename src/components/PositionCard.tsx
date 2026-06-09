'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import type { ClosedPosition } from '@/lib/positionAnalyzer';

export function PositionCard({ position }: { position: ClosedPosition }) {
  const [expanded, setExpanded] = useState(false);
  const pnlPercent = position.pnlPercent;
  const isProfitable = position.pnl > 0;

  return (
    <div
      className="bg-slate-800 border border-slate-700 rounded-lg overflow-hidden hover:border-slate-600 transition-all cursor-pointer"
      onClick={() => setExpanded(!expanded)}
    >
      {/* 卡片头 - Binance风格 */}
      <div className="p-4 space-y-4">
        <div className="flex items-start justify-between">
          {/* 左侧：交易对和基本信息 */}
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <span className="text-2xl font-bold text-slate-100">{position.symbol}</span>
              <span
                className={`px-3 py-1 rounded text-sm font-bold ${
                  position.side === 'long'
                    ? 'bg-green-900 text-green-200'
                    : 'bg-red-900 text-red-200'
                }`}
              >
                {position.side === 'long' ? '做多' : '做空'}
              </span>
            </div>
            <div className="text-sm text-slate-400">
              {format(new Date(position.openTime), 'MMM dd, yyyy HH:mm', { locale: zhCN })} →{' '}
              {format(new Date(position.closeTime), 'HH:mm', { locale: zhCN })}
            </div>
          </div>

          {/* 右侧：盈亏 */}
          <div className="text-right">
            <div
              className={`text-3xl font-bold ${
                isProfitable ? 'text-green-400' : 'text-red-400'
              }`}
            >
              {isProfitable ? '+' : ''}{position.pnl.toFixed(2)}
            </div>
            <div
              className={`text-sm font-semibold ${
                isProfitable ? 'text-green-400' : 'text-red-400'
              }`}
            >
              {isProfitable ? '+' : ''}{pnlPercent.toFixed(2)}%
            </div>
          </div>
        </div>

        {/* 中间行：关键指标 */}
        <div className="grid grid-cols-4 gap-4 pt-2 border-t border-slate-700">
          <div>
            <div className="text-xs text-slate-500">入场价</div>
            <div className="text-sm font-semibold text-slate-200">{position.entryPrice.toFixed(2)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">出场价</div>
            <div className="text-sm font-semibold text-slate-200">{position.exitPrice.toFixed(2)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">数量</div>
            <div className="text-sm font-semibold text-slate-200">{position.quantity.toFixed(4)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">持仓时间</div>
            <div className="text-sm font-semibold text-slate-200">
              {Math.floor(position.durationMinutes / 60)}h {position.durationMinutes % 60}m
            </div>
          </div>
        </div>
      </div>

      {/* 展开详情 */}
      {expanded && (
        <div className="border-t border-slate-700 bg-slate-900 p-4 space-y-4">
          {/* 详细指标 */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-slate-800 rounded p-3">
              <div className="text-xs text-slate-500">总成本</div>
              <div className="text-lg font-bold text-slate-200 mt-1">
                {(position.entryPrice * position.quantity).toFixed(2)}
              </div>
            </div>
            <div className="bg-slate-800 rounded p-3">
              <div className="text-xs text-slate-500">手续费</div>
              <div className="text-lg font-bold text-slate-200 mt-1">
                {position.totalFees.toFixed(4)}
              </div>
            </div>
            <div className="bg-slate-800 rounded p-3">
              <div className="text-xs text-slate-500">入场交易数</div>
              <div className="text-lg font-bold text-green-400 mt-1">
                {position.entryTrades.length}
              </div>
            </div>
            <div className="bg-slate-800 rounded p-3">
              <div className="text-xs text-slate-500">出场交易数</div>
              <div className="text-lg font-bold text-red-400 mt-1">
                {position.exitTrades.length}
              </div>
            </div>
          </div>

          {/* 入场细节 */}
          <div>
            <h4 className="text-sm font-semibold text-slate-300 mb-2">
              📈 入场交易 ({position.entryTrades.length})
            </h4>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {position.entryTrades.map((trade, idx) => (
                <div key={idx} className="text-xs text-slate-400 bg-slate-800 p-2 rounded">
                  {format(new Date(trade.timestamp), 'HH:mm:ss')} | {trade.amount.toFixed(4)} @ {trade.price.toFixed(2)} = {trade.cost.toFixed(2)} USDT
                </div>
              ))}
            </div>
          </div>

          {/* 出场细节 */}
          <div>
            <h4 className="text-sm font-semibold text-slate-300 mb-2">
              📉 出场交易 ({position.exitTrades.length})
            </h4>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {position.exitTrades.map((trade, idx) => (
                <div key={idx} className="text-xs text-slate-400 bg-slate-800 p-2 rounded">
                  {format(new Date(trade.timestamp), 'HH:mm:ss')} | {trade.amount.toFixed(4)} @ {trade.price.toFixed(2)} = {trade.cost.toFixed(2)} USDT
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
