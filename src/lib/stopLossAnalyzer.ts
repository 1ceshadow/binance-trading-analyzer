import type { ClosedPosition } from './positionAnalyzer';

export interface StopLossAnalysis {
  totalPositions: number;
  stoppedOutCount: number;
  stoppedOutPercent: number;
  takeProfitCount: number;
  takeProfitPercent: number;
  normalExitCount: number;
  normalExitPercent: number;
  avgStopOutLoss: number;
  avgTakeProfitGain: number;
  largestStopOut: number;
  largestTakeProfit: number;
}

export class StopLossAnalyzer {
  private positions: ClosedPosition[];

  constructor(positions: ClosedPosition[]) {
    this.positions = positions;
  }

  analyze(): StopLossAnalysis {
    if (this.positions.length === 0) {
      return {
        totalPositions: 0,
        stoppedOutCount: 0,
        stoppedOutPercent: 0,
        takeProfitCount: 0,
        takeProfitPercent: 0,
        normalExitCount: 0,
        normalExitPercent: 0,
        avgStopOutLoss: 0,
        avgTakeProfitGain: 0,
        largestStopOut: 0,
        largestTakeProfit: 0,
      };
    }

    let stoppedOutCount = 0;
    let takeProfitCount = 0;
    let normalExitCount = 0;
    let totalStopOutLoss = 0;
    let totalTakeProfitGain = 0;
    let largestStopOut = 0;
    let largestTakeProfit = 0;

    this.positions.forEach(position => {
      const exitPrice = position.exitPrice;
      const entryPrice = position.entryPrice;
      const priceMove = exitPrice - entryPrice;
      const pnlPercent = position.pnlPercent;

      // 判断是否是止损/止盈 (这是基于策略的启发式判断)
      // 假设: pnlPercent > 1% 为止盈, < -0.5% 为止损
      if (pnlPercent > 1) {
        takeProfitCount++;
        totalTakeProfitGain += position.pnl;
        largestTakeProfit = Math.max(largestTakeProfit, position.pnl);
      } else if (pnlPercent < -0.5) {
        stoppedOutCount++;
        totalStopOutLoss += Math.abs(position.pnl);
        largestStopOut = Math.max(largestStopOut, Math.abs(position.pnl));
      } else {
        normalExitCount++;
      }
    });

    const total = this.positions.length;

    return {
      totalPositions: total,
      stoppedOutCount,
      stoppedOutPercent: (stoppedOutCount / total) * 100,
      takeProfitCount,
      takeProfitPercent: (takeProfitCount / total) * 100,
      normalExitCount,
      normalExitPercent: (normalExitCount / total) * 100,
      avgStopOutLoss: stoppedOutCount > 0 ? totalStopOutLoss / stoppedOutCount : 0,
      avgTakeProfitGain: takeProfitCount > 0 ? totalTakeProfitGain / takeProfitCount : 0,
      largestStopOut,
      largestTakeProfit,
    };
  }

  // 获取连续亏损的统计
  getConsecutiveLosses() {
    const losses: { count: number; startIndex: number; endIndex: number; totalLoss: number }[] = [];
    let currentStreak = 0;
    let streakStartIdx = -1;
    let streakLoss = 0;

    this.positions.forEach((position, idx) => {
      if ((position.pnl || 0) < 0) {
        if (currentStreak === 0) {
          streakStartIdx = idx;
        }
        currentStreak++;
        streakLoss += Math.abs(position.pnl || 0);
      } else {
        if (currentStreak > 0) {
          losses.push({
            count: currentStreak,
            startIndex: streakStartIdx,
            endIndex: idx - 1,
            totalLoss: streakLoss,
          });
        }
        currentStreak = 0;
        streakLoss = 0;
      }
    });

    if (currentStreak > 0) {
      losses.push({
        count: currentStreak,
        startIndex: streakStartIdx,
        endIndex: this.positions.length - 1,
        totalLoss: streakLoss,
      });
    }

    return losses.sort((a, b) => b.count - a.count);
  }

  getMaxConsecutiveLosses(): number {
    const losses = this.getConsecutiveLosses();
    return losses.length > 0 ? losses[0].count : 0;
  }
}
