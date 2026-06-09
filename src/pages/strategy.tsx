'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTradingStore } from '@/lib/store';
import { Navigation } from '@/components/Navigation';
import { DataSyncPanel } from '@/components/DataSyncPanel';
import { TradeDetailModal } from '@/components/TradeDetailModal';
import type { BinanceUserTrade } from '@/lib/binanceClient';

export default function StrategyPage() {
  const { trades, tradeTags, loadTagsFromStorage, apiCredentials } = useTradingStore();
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedTrade, setSelectedTrade] = useState<BinanceUserTrade | null>(null);

  useEffect(() => {
    loadTagsFromStorage();
  }, [loadTagsFromStorage]);

  // 获取所有标签
  const allTags = useMemo(() => {
    const tags = new Set<string>();
    tradeTags.forEach(tag => {
      tag.tags.forEach(t => tags.add(t));
    });
    return Array.from(tags).sort();
  }, [tradeTags]);

  // 计算每个标签的统计数据
  const tagStats = useMemo(() => {
    const stats: Record<string, {
      count: number;
      pnl: number;
      wins: number;
      losses: number;
      trades: typeof trades;
    }> = {};

    allTags.forEach(tag => {
      stats[tag] = {
        count: 0,
        pnl: 0,
        wins: 0,
        losses: 0,
        trades: []
      };
    });

    // 统计带标签的交易
    tradeTags.forEach(tradeTag => {
      const trade = trades.find(t => t.id === tradeTag.tradeId);
      if (!trade) return;

      tradeTag.tags.forEach(tag => {
        stats[tag].count++;
        stats[tag].pnl += trade.realizedPnl || 0;
        if ((trade.realizedPnl || 0) > 0) {
          stats[tag].wins++;
        } else if ((trade.realizedPnl || 0) < 0) {
          stats[tag].losses++;
        }
        stats[tag].trades.push(trade);
      });
    });

    return stats;
  }, [allTags, tradeTags, trades]);

  // 按选中的标签过滤交易
  const filteredTrades = useMemo(() => {
    if (!selectedTag) return [];

    return tagStats[selectedTag]?.trades || [];
  }, [selectedTag, tagStats]);

  if (!apiCredentials) {
    return (
      <div className="flex h-screen bg-slate-950">
        <Navigation />
        <div className="flex-1 overflow-hidden">
          <DataSyncPanel />
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="flex h-screen bg-slate-950">
        <Navigation />
        <div className="flex-1 overflow-hidden flex flex-col">
          <DataSyncPanel />
          <div className="flex-1 overflow-auto p-6">
            <div className="max-w-7xl mx-auto">
            <h1 className="text-2xl font-bold text-white mb-6">🎯 策略分析</h1>

            {allTags.length === 0 ? (
              <div className="text-center py-12 bg-slate-900 rounded-lg border border-slate-700">
                <p className="text-slate-400">还没有标记任何交易。去"成交记录"页面为交易添加标签。</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* 左侧：标签列表 */}
                <div className="lg:col-span-1">
                  <div className="bg-slate-900 rounded-lg border border-slate-700 p-6">
                    <h2 className="text-lg font-semibold text-white mb-4">所有标签</h2>
                    <div className="space-y-2">
                      {allTags.map(tag => {
                        const stats = tagStats[tag];
                        const winRate = stats.count > 0 ? ((stats.wins / stats.count) * 100).toFixed(1) : '0';
                        const isSelected = selectedTag === tag;

                        return (
                          <button
                            key={tag}
                            onClick={() => setSelectedTag(isSelected ? null : tag)}
                            className={`w-full text-left p-3 rounded border transition-all ${
                              isSelected
                                ? 'bg-blue-900/50 border-blue-600 text-blue-100'
                                : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-600 hover:bg-slate-800/80'
                            }`}
                          >
                            <div className="font-medium mb-1">{tag}</div>
                            <div className="text-xs text-slate-400 space-y-0.5">
                              <div>交易: {stats.count} 笔</div>
                              <div className={stats.pnl >= 0 ? 'text-green-400' : 'text-red-400'}>
                                盈亏: {stats.pnl.toFixed(2)} USDT
                              </div>
                              <div>胜率: {winRate}% ({stats.wins}/{stats.count})</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 右侧：统计数据和交易列表 */}
                <div className="lg:col-span-2 space-y-6">
                  {selectedTag && (
                    <>
                      {/* 统计卡片 */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="bg-slate-900 rounded-lg border border-slate-700 p-4">
                          <div className="text-sm text-slate-400 mb-1">交易笔数</div>
                          <div className="text-2xl font-bold text-white">{tagStats[selectedTag].count}</div>
                        </div>

                        <div className={`bg-slate-900 rounded-lg border p-4 ${
                          tagStats[selectedTag].pnl >= 0 ? 'border-green-700' : 'border-red-700'
                        }`}>
                          <div className="text-sm text-slate-400 mb-1">总盈亏</div>
                          <div className={`text-2xl font-bold ${
                            tagStats[selectedTag].pnl >= 0 ? 'text-green-400' : 'text-red-400'
                          }`}>
                            {tagStats[selectedTag].pnl.toFixed(2)}
                          </div>
                        </div>

                        <div className="bg-slate-900 rounded-lg border border-slate-700 p-4">
                          <div className="text-sm text-slate-400 mb-1">胜率</div>
                          <div className="text-2xl font-bold text-white">
                            {tagStats[selectedTag].count > 0
                              ? ((tagStats[selectedTag].wins / tagStats[selectedTag].count) * 100).toFixed(1)
                              : '0'}
                            %
                          </div>
                        </div>

                        <div className="bg-slate-900 rounded-lg border border-slate-700 p-4">
                          <div className="text-sm text-slate-400 mb-1">平均盈亏</div>
                          <div className="text-2xl font-bold text-white">
                            {tagStats[selectedTag].count > 0
                              ? (tagStats[selectedTag].pnl / tagStats[selectedTag].count).toFixed(2)
                              : '0'}
                          </div>
                        </div>
                      </div>

                      {/* 交易列表 */}
                      <div className="bg-slate-900 rounded-lg border border-slate-700 overflow-hidden">
                        <div className="p-4 border-b border-slate-700">
                          <h3 className="text-lg font-semibold text-white">
                            该标签的交易 ({filteredTrades.length})
                          </h3>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="bg-slate-800 border-b border-slate-700">
                                <th className="px-4 py-3 text-left text-slate-300 font-semibold">时间</th>
                                <th className="px-4 py-3 text-left text-slate-300 font-semibold">交易对</th>
                                <th className="px-4 py-3 text-left text-slate-300 font-semibold">方向</th>
                                <th className="px-4 py-3 text-right text-slate-300 font-semibold">价格</th>
                                <th className="px-4 py-3 text-right text-slate-300 font-semibold">数量</th>
                                <th className="px-4 py-3 text-right text-slate-300 font-semibold">盈亏</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredTrades.map(trade => (
                                <tr
                                  key={trade.id}
                                  className="border-b border-slate-800 hover:bg-slate-800/50 cursor-pointer transition"
                                  onClick={() => setSelectedTrade(trade)}
                                >
                                  <td className="px-4 py-3 text-slate-300">
                                    {new Date(trade.timestamp).toLocaleString('zh-CN')}
                                  </td>
                                  <td className="px-4 py-3 text-white font-medium">{trade.symbol}</td>
                                  <td className="px-4 py-3">
                                    <span className={`px-2 py-1 rounded text-xs font-semibold ${
                                      trade.side === 'buy'
                                        ? 'bg-green-900/30 text-green-400'
                                        : 'bg-red-900/30 text-red-400'
                                    }`}>
                                      {trade.side === 'buy' ? '买' : '卖'}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3 text-right text-slate-300">{trade.price.toFixed(2)}</td>
                                  <td className="px-4 py-3 text-right text-slate-300">{trade.amount.toFixed(4)}</td>
                                  <td className="px-4 py-3 text-right">
                                    <span className={
                                      (trade.realizedPnl || 0) >= 0 ? 'text-green-400' : 'text-red-400'
                                    }>
                                      {((trade.realizedPnl || 0) >= 0 ? '+' : '')}{(trade.realizedPnl || 0).toFixed(2)}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </>
                  )}

                  {!selectedTag && (
                    <div className="text-center py-12 bg-slate-800 rounded-lg border border-slate-700">
                      <p className="text-slate-400">选择一个标签查看详细信息</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      </div>

      {selectedTrade && (
        <TradeDetailModal
          trade={selectedTrade}
          onClose={() => setSelectedTrade(null)}
        />
      )}
    </>
  );
}
