import type { BinanceUserTrade } from './binanceClient';
import type { ClosedPosition } from './positionAnalyzer';
import type { TradeTag } from './store';

export class DataExporter {
  // 导出交易到CSV
  static exportTradesToCSV(trades: BinanceUserTrade[], filename = 'trades.csv'): void {
    const headers = ['时间', '交易对', '方向', '价格', '数量', '成本', '手续费', '盈亏', '订单ID'];
    const rows = trades.map(trade => [
      new Date(trade.timestamp).toLocaleString('zh-CN'),
      trade.symbol,
      trade.side === 'buy' ? '买入' : '卖出',
      trade.price.toFixed(2),
      trade.amount.toFixed(4),
      (trade.cost || 0).toFixed(2),
      trade.commission.toFixed(4),
      (trade.realizedPnl || 0).toFixed(2),
      trade.orderId,
    ]);

    this.downloadCSV(headers, rows, filename);
  }

  // 导出仓位到CSV
  static exportPositionsToCSV(positions: ClosedPosition[], filename = 'positions.csv'): void {
    const headers = ['交易对', '方向', '进场时间', '出场时间', '进场价', '出场价', '数量', '持仓时间(分)', '盈亏', '盈亏率%', '手续费'];
    const rows = positions.map(pos => [
      pos.symbol,
      pos.side === 'long' ? '做多' : '做空',
      new Date(pos.openTime).toLocaleString('zh-CN'),
      new Date(pos.closeTime).toLocaleString('zh-CN'),
      pos.entryPrice.toFixed(2),
      pos.exitPrice.toFixed(2),
      pos.quantity.toFixed(4),
      pos.durationMinutes.toString(),
      pos.pnl.toFixed(2),
      pos.pnlPercent.toFixed(2),
      pos.totalFees.toFixed(4),
    ]);

    this.downloadCSV(headers, rows, filename);
  }

  // 导出按日期统计到CSV
  static exportDailyStatsToCSV(
    dailyStats: Array<{ date: string; trades: number; pnl: number; wins: number; losses: number }>,
    filename = 'daily_stats.csv'
  ): void {
    const headers = ['日期', '交易笔数', '胜利', '亏损', '胜率%', '盈亏'];
    const rows = dailyStats.map(day => [
      day.date,
      day.trades.toString(),
      day.wins.toString(),
      day.losses.toString(),
      ((day.wins / day.trades) * 100).toFixed(1),
      day.pnl.toFixed(2),
    ]);

    this.downloadCSV(headers, rows, filename);
  }

  // 通用CSV下载方法
  private static downloadCSV(headers: string[], rows: (string | number)[][], filename: string): void {
    // 添加BOM以正确处理中文
    const BOM = '﻿';
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(',')),
    ].join('\n');

    const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);

    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // 导出为JSON (便于备份和重新导入)
  static exportToJSON(data: {
    trades: BinanceUserTrade[];
    positions?: ClosedPosition[];
    tags?: Map<string, TradeTag>;
  }, filename = 'trading_data.json'): void {
    const jsonData = {
      exportDate: new Date().toISOString(),
      trades: data.trades,
      positions: data.positions,
      tags: data.tags ? Object.fromEntries(data.tags) : {},
    };

    const blob = new Blob([JSON.stringify(jsonData, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);

    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // 导出交易摘要报告
  static exportSummaryReport(data: {
    totalTrades: number;
    totalPnl: number;
    winRate: number;
    winCount: number;
    lossCount: number;
    maxDrawdown: number;
    avgWin: number;
    avgLoss: number;
    profitFactor: number;
    sharpeRatio: number;
  }, filename = 'summary_report.csv'): void {
    const headers = ['指标', '数值'];
    const rows = [
      ['总交易数', data.totalTrades.toString()],
      ['总盈亏', data.totalPnl.toFixed(2)],
      ['胜率%', data.winRate.toFixed(2)],
      ['胜利笔数', data.winCount.toString()],
      ['亏损笔数', data.lossCount.toString()],
      ['平均赢利', data.avgWin.toFixed(2)],
      ['平均亏损', data.avgLoss.toFixed(2)],
      ['盈利因子', data.profitFactor.toFixed(2)],
      ['最大回撤', data.maxDrawdown.toFixed(2)],
      ['夏普比率', data.sharpeRatio.toFixed(2)],
    ];

    this.downloadCSV(headers, rows, filename);
  }
}
