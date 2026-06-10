import type { BinanceUserTrade } from './binanceClient';

export interface SyncSlice {
  startTime: number;
  endTime: number;
  label: string;
}

export class DataSyncStrategy {
  // Binance API 建议：单次查询不超过 7 天为最佳实践
  private static readonly SLICE_DAYS = 7;
  private static readonly MAX_RECORDS_PER_REQUEST = 1000;

  /**
   * 生成时间分片
   * @param daysBack 往回查询的天数（undefined = 全部）
   * @returns 时间分片数组
   */
  static generateSlices(daysBack?: number): SyncSlice[] {
    const now = Date.now();
    const slices: SyncSlice[] = [];

    if (!daysBack) {
      // 全部数据：假设从 2 年前开始（Binance 期货从那时起）
      daysBack = 730; // 约 2 年
    }

    // 从最早的时间开始，按 7 天一片分割
    const totalDays = Math.ceil(daysBack);
    const numSlices = Math.ceil(totalDays / this.SLICE_DAYS);

    for (let i = numSlices - 1; i >= 0; i--) {
      const endDaysBack = i * this.SLICE_DAYS;
      const startDaysBack = (i + 1) * this.SLICE_DAYS;

      const endTime = now - (endDaysBack * 24 * 60 * 60 * 1000);
      let startTime = now - (startDaysBack * 24 * 60 * 60 * 1000);

      // 最后一片可能不足 7 天
      if (i === numSlices - 1) {
        startTime = now - (totalDays * 24 * 60 * 60 * 1000);
      }

      const startDate = new Date(startTime).toLocaleDateString();
      const endDate = new Date(endTime).toLocaleDateString();

      slices.push({
        startTime: Math.floor(startTime),
        endTime: Math.floor(endTime),
        label: `${startDate} ~ ${endDate}`,
      });
    }

    return slices;
  }

  /**
   * 获取分片描述
   */
  static describeSlices(slices: SyncSlice[]): string {
    return `${slices.length} 个时间分片`;
  }
}
