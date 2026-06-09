import type { BinanceUserTrade } from './binanceClient';

export interface TradeStats {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  totalProfit: number;
  totalLoss: number;
  totalPnl: number;
  averageWin: number;
  averageLoss: number;
  profitFactor: number;
  sharpeRatio: number;
  maxDrawdown: number;
  maxDrawdownPercent: number;
  consecutiveWins: number;
  consecutiveLosses: number;
  startDate: Date;
  endDate: Date;
}

export interface DailyPnL {
  date: string;
  pnl: number;
  trades: number;
}

export interface TradePerformance {
  symbol: string;
  trades: number;
  winRate: number;
  totalPnl: number;
  avgPnlPerTrade: number;
}

export class AnalyticsEngine {
  private trades: BinanceUserTrade[];

  constructor(trades: BinanceUserTrade[]) {
    this.trades = trades.sort((a, b) => a.timestamp - b.timestamp);
  }

  calculateStats(): TradeStats {
    if (this.trades.length === 0) {
      return this.getEmptyStats();
    }

    const pnlValues = this.trades.map((t) => t.realizedPnl || 0);
    const winningTrades = this.trades.filter((t) => (t.realizedPnl || 0) > 0);
    const losingTrades = this.trades.filter((t) => (t.realizedPnl || 0) < 0);

    const totalProfit = winningTrades.reduce((sum, t) => sum + (t.realizedPnl || 0), 0);
    const totalLoss = Math.abs(losingTrades.reduce((sum, t) => sum + (t.realizedPnl || 0), 0));

    const stats: TradeStats = {
      totalTrades: this.trades.length,
      winningTrades: winningTrades.length,
      losingTrades: losingTrades.length,
      winRate: (winningTrades.length / this.trades.length) * 100,
      totalProfit,
      totalLoss,
      totalPnl: pnlValues.reduce((a, b) => a + b, 0),
      averageWin: winningTrades.length > 0 ? totalProfit / winningTrades.length : 0,
      averageLoss: losingTrades.length > 0 ? totalLoss / losingTrades.length : 0,
      profitFactor: totalLoss > 0 ? totalProfit / totalLoss : totalProfit > 0 ? Infinity : 0,
      sharpeRatio: this.calculateSharpeRatio(pnlValues),
      maxDrawdown: this.calculateMaxDrawdown(pnlValues),
      maxDrawdownPercent: this.calculateMaxDrawdownPercent(pnlValues),
      consecutiveWins: this.calculateConsecutiveWins(pnlValues),
      consecutiveLosses: this.calculateConsecutiveLosses(pnlValues),
      startDate: new Date(this.trades[0].timestamp),
      endDate: new Date(this.trades[this.trades.length - 1].timestamp),
    };

    return stats;
  }

  getDailyPnL(): DailyPnL[] {
    const dailyMap = new Map<string, { pnl: number; trades: number }>();

    this.trades.forEach((trade) => {
      const date = new Date(trade.timestamp).toISOString().split('T')[0];
      const existing = dailyMap.get(date) || { pnl: 0, trades: 0 };
      dailyMap.set(date, {
        pnl: existing.pnl + (trade.realizedPnl || 0),
        trades: existing.trades + 1,
      });
    });

    return Array.from(dailyMap.entries()).map(([date, data]) => ({
      date,
      ...data,
    }));
  }

  getEquityCurve(): { date: string; equity: number }[] {
    let cumPnl = 0;
    return this.trades.map((trade) => {
      cumPnl += trade.realizedPnl || 0;
      return {
        date: new Date(trade.timestamp).toISOString(),
        equity: cumPnl,
      };
    });
  }

  getSymbolPerformance(): TradePerformance[] {
    const symbolMap = new Map<string, BinanceUserTrade[]>();

    this.trades.forEach((trade) => {
      const symbol = trade.symbol;
      if (!symbolMap.has(symbol)) {
        symbolMap.set(symbol, []);
      }
      symbolMap.get(symbol)!.push(trade);
    });

    return Array.from(symbolMap.entries()).map(([symbol, trades]) => {
      const winningTrades = trades.filter((t) => (t.realizedPnl || 0) > 0);
      const totalPnl = trades.reduce((sum, t) => sum + (t.realizedPnl || 0), 0);

      return {
        symbol,
        trades: trades.length,
        winRate: (winningTrades.length / trades.length) * 100,
        totalPnl,
        avgPnlPerTrade: totalPnl / trades.length,
      };
    });
  }

  private calculateSharpeRatio(returns: number[], riskFreeRate = 0.02): number {
    if (returns.length < 2) return 0;

    const mean = returns.reduce((a, b) => a + b) / returns.length;
    const variance = returns.reduce((sum, ret) => sum + Math.pow(ret - mean, 2), 0) / returns.length;
    const stdDev = Math.sqrt(variance);

    if (stdDev === 0) return 0;
    return (mean - riskFreeRate / 252) / stdDev * Math.sqrt(252);
  }

  private calculateMaxDrawdown(returns: number[]): number {
    let maxDrawdown = 0;
    let peak = 0;

    let cumulative = 0;
    returns.forEach((ret) => {
      cumulative += ret;
      if (cumulative > peak) {
        peak = cumulative;
      } else {
        const drawdown = peak - cumulative;
        if (drawdown > maxDrawdown) {
          maxDrawdown = drawdown;
        }
      }
    });

    return maxDrawdown;
  }

  private calculateMaxDrawdownPercent(returns: number[]): number {
    let maxDD = 0;
    let peak = 0;

    let cumulative = 0;
    returns.forEach((ret) => {
      cumulative += ret;
      if (cumulative > peak) {
        peak = cumulative;
      } else if (peak !== 0) {
        const dd = ((peak - cumulative) / Math.abs(peak)) * 100;
        if (dd > maxDD) {
          maxDD = dd;
        }
      }
    });

    return maxDD;
  }

  private calculateConsecutiveWins(returns: number[]): number {
    let max = 0;
    let current = 0;

    returns.forEach((ret) => {
      if (ret > 0) {
        current++;
        max = Math.max(max, current);
      } else {
        current = 0;
      }
    });

    return max;
  }

  private calculateConsecutiveLosses(returns: number[]): number {
    let max = 0;
    let current = 0;

    returns.forEach((ret) => {
      if (ret < 0) {
        current++;
        max = Math.max(max, current);
      } else {
        current = 0;
      }
    });

    return max;
  }

  private getEmptyStats(): TradeStats {
    return {
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      winRate: 0,
      totalProfit: 0,
      totalLoss: 0,
      totalPnl: 0,
      averageWin: 0,
      averageLoss: 0,
      profitFactor: 0,
      sharpeRatio: 0,
      maxDrawdown: 0,
      maxDrawdownPercent: 0,
      consecutiveWins: 0,
      consecutiveLosses: 0,
      startDate: new Date(),
      endDate: new Date(),
    };
  }
}
