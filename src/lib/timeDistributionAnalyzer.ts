import type { ClosedPosition } from './positionAnalyzer';

export interface DailyWinRate {
  date: string; // YYYY-MM-DD
  trades: number;
  wins: number;
  losses: number;
  winRate: number;
  totalPnl: number;
}

export interface HourlyStats {
  hour: number; // 0-23
  trades: number;
  wins: number;
  losses: number;
  winRate: number;
  totalPnl: number;
}

export class TimeDistributionAnalyzer {
  private positions: ClosedPosition[];

  constructor(positions: ClosedPosition[]) {
    this.positions = positions;
  }

  getDailyWinRates(): DailyWinRate[] {
    const dailyMap = new Map<string, { trades: number; wins: number; losses: number; pnl: number }>();

    this.positions.forEach(pos => {
      const date = new Date(pos.closeTime);
      const dateStr = date.toISOString().split('T')[0]; // YYYY-MM-DD

      if (!dailyMap.has(dateStr)) {
        dailyMap.set(dateStr, { trades: 0, wins: 0, losses: 0, pnl: 0 });
      }

      const stats = dailyMap.get(dateStr)!;
      stats.trades++;
      stats.pnl += pos.pnl;

      if (pos.pnl > 0) {
        stats.wins++;
      } else if (pos.pnl < 0) {
        stats.losses++;
      }
    });

    const result: DailyWinRate[] = [];
    dailyMap.forEach((stats, date) => {
      result.push({
        date,
        trades: stats.trades,
        wins: stats.wins,
        losses: stats.losses,
        totalPnl: stats.pnl,
        winRate: stats.trades > 0 ? (stats.wins / stats.trades) * 100 : 0,
      });
    });

    return result.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }

  getHourlyStats(): HourlyStats[] {
    const hourlyMap = new Map<number, { trades: number; wins: number; losses: number; pnl: number }>();

    // Initialize all hours
    for (let i = 0; i < 24; i++) {
      hourlyMap.set(i, { trades: 0, wins: 0, losses: 0, pnl: 0 });
    }

    this.positions.forEach(pos => {
      const date = new Date(pos.closeTime);
      const hour = date.getUTCHours();

      const stats = hourlyMap.get(hour)!;
      stats.trades++;
      stats.pnl += pos.pnl;

      if (pos.pnl > 0) {
        stats.wins++;
      } else if (pos.pnl < 0) {
        stats.losses++;
      }
    });

    const result: HourlyStats[] = [];
    hourlyMap.forEach((stats, hour) => {
      result.push({
        hour,
        trades: stats.trades,
        wins: stats.wins,
        losses: stats.losses,
        totalPnl: stats.pnl,
        winRate: stats.trades > 0 ? (stats.wins / stats.trades) * 100 : 0,
      });
    });

    return result.sort((a, b) => a.hour - b.hour);
  }

  getWeeklyWinRates() {
    const weeklyMap = new Map<number, { trades: number; wins: number; losses: number; pnl: number }>();

    // Initialize all weekdays (0 = Sunday, 1 = Monday, ..., 6 = Saturday)
    for (let i = 0; i < 7; i++) {
      weeklyMap.set(i, { trades: 0, wins: 0, losses: 0, pnl: 0 });
    }

    this.positions.forEach(pos => {
      const date = new Date(pos.closeTime);
      const dayOfWeek = date.getUTCDay();

      const stats = weeklyMap.get(dayOfWeek)!;
      stats.trades++;
      stats.pnl += pos.pnl;

      if (pos.pnl > 0) {
        stats.wins++;
      } else if (pos.pnl < 0) {
        stats.losses++;
      }
    });

    const dayNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const result: Array<{ day: string; dayNum: number; trades: number; wins: number; losses: number; pnl: number; winRate: number }> = [];
    weeklyMap.forEach((stats, day) => {
      result.push({
        day: dayNames[day],
        dayNum: day,
        ...stats,
        winRate: stats.trades > 0 ? (stats.wins / stats.trades) * 100 : 0,
      });
    });

    return result;
  }

  // 获取最佳交易时间段
  getBestTradingHours(): HourlyStats[] {
    return this.getHourlyStats()
      .filter(h => h.trades > 0)
      .sort((a, b) => b.winRate - a.winRate)
      .slice(0, 5);
  }

  // 获取最佳交易日期
  getBestTradingDays(): DailyWinRate[] {
    return this.getDailyWinRates()
      .filter(d => d.trades > 0)
      .sort((a, b) => b.winRate - a.winRate)
      .slice(0, 10);
  }
}
