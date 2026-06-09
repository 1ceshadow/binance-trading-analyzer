import type { BinanceUserTrade } from './binanceClient';

export interface ClosedPosition {
  id: string;
  symbol: string;
  openTime: number;
  closeTime: number;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  side: 'long' | 'short';
  pnl: number;
  pnlPercent: number;
  totalFees: number;
  durationMinutes: number;
  trades: BinanceUserTrade[];
  entryTrades: BinanceUserTrade[];
  exitTrades: BinanceUserTrade[];
}

export class PositionAnalyzer {
  private trades: BinanceUserTrade[];

  constructor(trades: BinanceUserTrade[]) {
    this.trades = trades.sort((a, b) => a.timestamp - b.timestamp);
  }

  getClosedPositions(): ClosedPosition[] {
    // Group trades by: symbol + positionSide
    const positionGroups = new Map<string, BinanceUserTrade[]>();

    this.trades.forEach((trade) => {
      // positionSide should be 'LONG' or 'SHORT', fallback to buy/sell
      const positionSide = trade.positionSide || (trade.side === 'buy' ? 'LONG' : 'SHORT');
      const key = `${trade.symbol}:${positionSide}`;

      if (!positionGroups.has(key)) {
        positionGroups.set(key, []);
      }
      positionGroups.get(key)!.push(trade);
    });

    const positions: ClosedPosition[] = [];
    let positionId = 1;

    // For each position group, extract open/close cycles
    positionGroups.forEach((groupTrades, key) => {
      const sorted = groupTrades.sort((a, b) => a.timestamp - b.timestamp);
      const [symbol, positionSideStr] = key.split(':');
      const side = positionSideStr === 'LONG' ? 'long' : 'short';

      // Build position cycles: in LONG, buy trades open, sell trades close
      // In SHORT, sell trades open, buy trades close
      const openIsLong = side === 'long';
      let i = 0;

      while (i < sorted.length) {
        // Find opening trades (buy for LONG, sell for SHORT)
        const openTrades: BinanceUserTrade[] = [];
        let totalOpenQuantity = 0;
        let openStartIdx = i;

        while (i < sorted.length) {
          const trade = sorted[i];
          const isBuy = trade.side === 'buy';
          const isOpening = openIsLong ? isBuy : !isBuy;

          if (!isOpening && openTrades.length > 0) {
            // Switch to closing trades
            break;
          }

          if (isOpening) {
            openTrades.push(trade);
            totalOpenQuantity += trade.amount;
            i++;
          } else {
            break;
          }
        }

        if (openTrades.length === 0) {
          i++;
          continue;
        }

        // Find closing trades to match the open quantity
        const closeTrades: BinanceUserTrade[] = [];
        let totalCloseQuantity = 0;
        const closeStartIdx = i;

        while (i < sorted.length && totalCloseQuantity < totalOpenQuantity) {
          const trade = sorted[i];
          const isBuy = trade.side === 'buy';
          const isClosing = openIsLong ? !isBuy : isBuy;

          if (!isClosing) {
            break;
          }

          const quantityToTake = Math.min(
            trade.amount,
            totalOpenQuantity - totalCloseQuantity
          );

          // If this trade is only partially used, we'd need to split it
          // For now, we'll include the whole trade
          closeTrades.push(trade);
          totalCloseQuantity += trade.amount;
          i++;
        }

        // Check if position is closed
        if (closeTrades.length > 0 && totalCloseQuantity >= totalOpenQuantity) {
          // Calculate metrics
          const allTrades = [...openTrades, ...closeTrades];
          const totalPnl = allTrades.reduce((sum, t) => sum + (t.realizedPnl || 0), 0);
          const totalFees = allTrades.reduce((sum, t) => sum + t.commission, 0);
          const totalCost = openTrades.reduce((sum, t) => sum + t.cost, 0);
          const avgEntryPrice = totalCost / totalOpenQuantity;
          const exitPrice = closeTrades.length > 0
            ? closeTrades.reduce((sum, t) => sum + t.price * t.amount, 0) / totalCloseQuantity
            : 0;

          const pnlPercent = totalCost > 0 ? (totalPnl / totalCost) * 100 : 0;
          const durationMinutes = Math.floor(
            (closeTrades[closeTrades.length - 1].timestamp -
              openTrades[0].timestamp) /
              1000 /
              60
          );

          positions.push({
            id: `pos_${positionId++}`,
            symbol,
            openTime: openTrades[0].timestamp,
            closeTime: closeTrades[closeTrades.length - 1].timestamp,
            entryPrice: avgEntryPrice,
            exitPrice,
            quantity: totalOpenQuantity,
            side,
            pnl: totalPnl,
            pnlPercent,
            totalFees,
            durationMinutes,
            trades: allTrades,
            entryTrades: openTrades,
            exitTrades: closeTrades,
          });
        } else if (closeTrades.length === 0) {
          // Position not closed yet, skip
          i = closeStartIdx + 1;
        }
      }
    });

    return positions.sort((a, b) => b.closeTime - a.closeTime);
  }

  getPositionStats() {
    const positions = this.getClosedPositions();

    if (positions.length === 0) {
      return {
        totalPositions: 0,
        profitablePositions: 0,
        losingPositions: 0,
        winRate: 0,
        avgPnl: 0,
        totalPnl: 0,
        avgHoldTime: 0,
        totalFees: 0,
      };
    }

    const profitable = positions.filter((p) => p.pnl > 0);
    const losing = positions.filter((p) => p.pnl < 0);
    const totalPnl = positions.reduce((sum, p) => sum + p.pnl, 0);
    const totalFees = positions.reduce((sum, p) => sum + p.totalFees, 0);
    const avgHoldTime = positions.reduce((sum, p) => sum + p.durationMinutes, 0) / positions.length;

    return {
      totalPositions: positions.length,
      profitablePositions: profitable.length,
      losingPositions: losing.length,
      winRate: (profitable.length / positions.length) * 100,
      avgPnl: totalPnl / positions.length,
      totalPnl,
      avgHoldTime: Math.round(avgHoldTime),
      totalFees,
    };
  }
}
