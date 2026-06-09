'use client';

import { useMemo } from 'react';
import { useTradingStore } from '@/lib/store';
import { PositionAnalyzer } from '@/lib/positionAnalyzer';
import { DataExporter } from '@/lib/dataExporter';
import { AnalyticsEngine } from '@/lib/analytics';

export function ExportPanel() {
  const { trades, tradeTags } = useTradingStore();

  const analysis = useMemo(() => {
    if (trades.length === 0) return null;
    const positionAnalyzer = new PositionAnalyzer(trades);
    const positions = positionAnalyzer.getClosedPositions();
    const engine = new AnalyticsEngine(trades);
    return { positions, engine };
  }, [trades]);

  const handleExportTrades = () => {
    const dateStr = new Date().toISOString().split('T')[0];
    DataExporter.exportTradesToCSV(trades, `trades_${dateStr}.csv`);
  };

  const handleExportPositions = () => {
    if (!analysis) return;
    const dateStr = new Date().toISOString().split('T')[0];
    DataExporter.exportPositionsToCSV(analysis.positions, `positions_${dateStr}.csv`);
  };

  const handleExportDaily = () => {
    if (!analysis) return;
    const dailyStats = analysis.engine.getDailyPnL();
    const dateStr = new Date().toISOString().split('T')[0];
    DataExporter.exportDailyStatsToCSV(
      dailyStats.map(d => ({
        ...d,
        pnl: d.pnl || 0,
        wins: Object.values(d).filter(v => typeof v === 'number' && v > 0).length,
        losses: Object.values(d).filter(v => typeof v === 'number' && v < 0).length,
      })),
      `daily_stats_${dateStr}.csv`
    );
  };

  const handleExportJSON = () => {
    if (!analysis) return;
    const dateStr = new Date().toISOString().split('T')[0];
    DataExporter.exportToJSON(
      {
        trades,
        positions: analysis.positions,
        tags: tradeTags,
      },
      `trading_data_${dateStr}.json`
    );
  };

  const handleExportSummary = () => {
    if (!analysis) return;
    const dateStr = new Date().toISOString().split('T')[0];

    // 计算KPI
    const winCount = trades.filter(t => (t.realizedPnl || 0) > 0).length;
    const lossCount = trades.filter(t => (t.realizedPnl || 0) < 0).length;
    const totalPnl = trades.reduce((sum, t) => sum + (t.realizedPnl || 0), 0);
    const winRate = (winCount / trades.length) * 100;
    const avgWin = winCount > 0 ? trades.filter(t => (t.realizedPnl || 0) > 0).reduce((sum, t) => sum + (t.realizedPnl || 0), 0) / winCount : 0;
    const avgLoss = lossCount > 0 ? Math.abs(trades.filter(t => (t.realizedPnl || 0) < 0).reduce((sum, t) => sum + (t.realizedPnl || 0), 0) / lossCount) : 0;
    const profitFactor = avgLoss > 0 ? (avgWin * winCount) / (avgLoss * lossCount) : 0;

    DataExporter.exportSummaryReport(
      {
        totalTrades: trades.length,
        totalPnl,
        winRate,
        winCount,
        lossCount,
        maxDrawdown: 0, // TODO: 计算最大回撤
        avgWin,
        avgLoss,
        profitFactor,
        sharpeRatio: 0, // TODO: 计算夏普比率
      },
      `summary_report_${dateStr}.csv`
    );
  };

  return (
    <div className="bg-slate-900 rounded-lg border border-slate-700 p-6">
      <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
        <span>💾 数据导出</span>
      </h3>

      <div className="space-y-3">
        <button
          onClick={handleExportTrades}
          disabled={trades.length === 0}
          className="w-full flex items-center justify-between p-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed rounded border border-slate-700 text-slate-200 transition-colors"
        >
          <div className="text-left">
            <div className="font-semibold text-sm">导出成交记录</div>
            <div className="text-xs text-slate-400">CSV 格式</div>
          </div>
          <span className="text-xl">📊</span>
        </button>

        <button
          onClick={handleExportPositions}
          disabled={!analysis}
          className="w-full flex items-center justify-between p-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed rounded border border-slate-700 text-slate-200 transition-colors"
        >
          <div className="text-left">
            <div className="font-semibold text-sm">导出仓位数据</div>
            <div className="text-xs text-slate-400">CSV 格式</div>
          </div>
          <span className="text-xl">💼</span>
        </button>

        <button
          onClick={handleExportDaily}
          disabled={!analysis}
          className="w-full flex items-center justify-between p-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed rounded border border-slate-700 text-slate-200 transition-colors"
        >
          <div className="text-left">
            <div className="font-semibold text-sm">导出每日统计</div>
            <div className="text-xs text-slate-400">CSV 格式</div>
          </div>
          <span className="text-xl">📈</span>
        </button>

        <button
          onClick={handleExportSummary}
          disabled={!analysis}
          className="w-full flex items-center justify-between p-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed rounded border border-slate-700 text-slate-200 transition-colors"
        >
          <div className="text-left">
            <div className="font-semibold text-sm">导出汇总报告</div>
            <div className="text-xs text-slate-400">CSV 格式</div>
          </div>
          <span className="text-xl">📋</span>
        </button>

        <button
          onClick={handleExportJSON}
          disabled={!analysis}
          className="w-full flex items-center justify-between p-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed rounded border border-slate-700 text-slate-200 transition-colors"
        >
          <div className="text-left">
            <div className="font-semibold text-sm">导出完整数据</div>
            <div className="text-xs text-slate-400">JSON 备份格式</div>
          </div>
          <span className="text-xl">💾</span>
        </button>

        <div className="text-xs text-slate-400 mt-4 p-3 bg-slate-800 rounded border border-slate-700">
          💡 <strong>提示：</strong>
          <ul className="list-disc list-inside mt-2 space-y-1">
            <li>所有导出文件包含时间戳便于整理</li>
            <li>CSV 格式可直接在 Excel 中打开</li>
            <li>JSON 备份包含所有原始数据和标签</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
