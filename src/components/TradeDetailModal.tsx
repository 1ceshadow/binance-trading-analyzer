'use client';

import { useTradingStore } from '@/lib/store';
import type { BinanceUserTrade } from '@/lib/binanceClient';

interface TradeDetailModalProps {
  trade: BinanceUserTrade;
  onClose: () => void;
}

export function TradeDetailModal({ trade, onClose }: TradeDetailModalProps) {
  const { getTradeTag } = useTradingStore();
  const tradeTag = getTradeTag(trade.id);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-slate-900 rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-slate-700 shadow-xl">
        <div className="flex justify-between items-start mb-4">
          <h3 className="text-xl font-semibold text-white">{trade.symbol}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl leading-none">
            ×
          </button>
        </div>

        <div className="space-y-6">
          {/* 基础信息 */}
          <div className="bg-slate-800 rounded-lg p-4 border border-slate-700">
            <h4 className="text-sm font-semibold text-slate-300 mb-3">交易信息</h4>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
              <div>
                <div className="text-slate-400">时间</div>
                <div className="text-white">{new Date(trade.timestamp).toLocaleString('zh-CN')}</div>
              </div>
              <div>
                <div className="text-slate-400">方向</div>
                <div className={`font-semibold ${trade.side === 'buy' ? 'text-green-400' : 'text-red-400'}`}>
                  {trade.side === 'buy' ? '买入' : '卖出'}
                </div>
              </div>
              <div>
                <div className="text-slate-400">价格</div>
                <div className="text-white">{trade.price.toFixed(2)}</div>
              </div>
              <div>
                <div className="text-slate-400">数量</div>
                <div className="text-white">{trade.amount.toFixed(4)}</div>
              </div>
              <div>
                <div className="text-slate-400">手续费</div>
                <div className="text-white">{trade.commission.toFixed(4)} {trade.commissionAsset}</div>
              </div>
              <div>
                <div className="text-slate-400">盈亏</div>
                <div className={`font-semibold ${(trade.realizedPnl || 0) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {((trade.realizedPnl || 0) >= 0 ? '+' : '')}{(trade.realizedPnl || 0).toFixed(2)}
                </div>
              </div>
            </div>
          </div>

          {/* 标签 */}
          {tradeTag && tradeTag.tags.length > 0 && (
            <div className="bg-slate-800 rounded-lg p-4 border border-slate-700">
              <h4 className="text-sm font-semibold text-slate-300 mb-3">标签</h4>
              <div className="flex flex-wrap gap-2">
                {tradeTag.tags.map(tag => (
                  <span key={tag} className="px-3 py-1 bg-blue-900/50 text-blue-200 rounded-full text-sm">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 笔记 */}
          {tradeTag && tradeTag.notes && (
            <div className="bg-slate-800 rounded-lg p-4 border border-slate-700">
              <h4 className="text-sm font-semibold text-slate-300 mb-3">交易笔记</h4>
              <p className="text-slate-300 whitespace-pre-wrap text-sm">{tradeTag.notes}</p>
              <div className="text-xs text-slate-500 mt-2">
                更新于: {new Date(tradeTag.timestamp).toLocaleString('zh-CN')}
              </div>
            </div>
          )}

          {!tradeTag && (
            <div className="text-center py-8 bg-slate-800 rounded-lg border border-slate-700 text-slate-400 text-sm">
              暂无标签或笔记。在成交记录页面点击"编辑"为此交易添加。
            </div>
          )}
        </div>

        <button
          onClick={onClose}
          className="mt-6 w-full bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded"
        >
          关闭
        </button>
      </div>
    </div>
  );
}
