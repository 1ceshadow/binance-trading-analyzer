'use client';

import { useMemo, useEffect, useRef, useState } from 'react';
import { useTradingStore } from '@/lib/store';
import { AnalyticsEngine } from '@/lib/analytics';
import * as echarts from 'echarts';

type ChartScale = 'linear' | 'log';
type TimePeriod = 'day' | 'week' | 'month';

export function EquityCurve() {
  const trades = useTradingStore((state) => state.trades);
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);
  const [scale, setScale] = useState<ChartScale>('linear');
  const [period, setPeriod] = useState<TimePeriod>('day');

  // 获取日度数据
  const dailyData = useMemo(() => {
    if (trades.length === 0) return null;
    const engine = new AnalyticsEngine(trades);
    return engine.getEquityCurve();
  }, [trades]);

  // 按时间粒度聚合数据
  const chartData = useMemo(() => {
    if (!dailyData) return null;

    if (period === 'day') {
      return dailyData;
    } else if (period === 'week') {
      // 按周聚合
      const weeklyMap = new Map<string, number>();
      for (const item of dailyData) {
        const date = new Date(item.date);
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay()); // 周一
        const weekKey = weekStart.toISOString().split('T')[0];
        weeklyMap.set(weekKey, item.equity); // 取周末最后一天的数据
      }
      return Array.from(weeklyMap.entries()).map(([date, equity]) => ({
        date,
        equity,
      }));
    } else {
      // 按月聚合
      const monthlyMap = new Map<string, number>();
      for (const item of dailyData) {
        const date = new Date(item.date);
        const monthKey = item.date.substring(0, 7); // YYYY-MM
        monthlyMap.set(monthKey, item.equity); // 取月末最后一天的数据
      }
      return Array.from(monthlyMap.entries()).map(([date, equity]) => ({
        date: `${date}-01`, // 转换回日期格式
        equity,
      }));
    }
  }, [dailyData, period]);

  useEffect(() => {
    if (!chartRef.current || !chartData) return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current);
    }

    const dates = chartData.map((d) => d.date.substring(0, 10));
    const equities = chartData.map((d) => d.equity);
    const minEquity = Math.min(...equities);
    const maxEquity = Math.max(...equities);
    const drawdownLine = equities.map((_, idx) => maxEquity);

    // 使用 nextTick 确保不在主进程中调用 setOption
    const timer = setTimeout(() => {
      if (!chartInstance.current) return;

      const option = {
        title: {
          text: '资金曲线',
          textStyle: { color: '#e2e8f0' },
        },
        tooltip: {
          trigger: 'axis',
          backgroundColor: 'rgba(15, 23, 42, 0.9)',
          borderColor: '#475569',
          textStyle: { color: '#e2e8f0' },
        },
        xAxis: {
          type: 'category',
          data: dates,
          boundaryGap: false,
          axisLine: { lineStyle: { color: '#475569' } },
          axisLabel: { color: '#94a3b8', interval: Math.floor(dates.length / 10) || 0 },
        },
        yAxis: {
          type: scale === 'log' ? 'log' : 'value',
          axisLine: { lineStyle: { color: '#475569' } },
          axisLabel: { color: '#94a3b8' },
          splitLine: { lineStyle: { color: '#334155' } },
        },
        series: [
          {
            data: drawdownLine,
            type: 'line',
            smooth: false,
            lineStyle: { color: 'rgba(239, 68, 68, 0.3)', type: 'dashed' },
            symbol: 'none',
            showSymbol: false,
          },
          {
            data: equities,
            type: 'line',
            smooth: true,
            itemStyle: { color: '#3b82f6' },
            areaStyle: { color: 'rgba(59, 130, 246, 0.1)' },
            symbol: 'none',
            showSymbol: false,
            lineStyle: { width: 2 },
          },
        ],
      };

      chartInstance.current?.setOption(option);
    }, 0);

    return () => {
      clearTimeout(timer);
      if (chartInstance.current) {
        chartInstance.current.dispose();
        chartInstance.current = null;
      }
    };
  }, [chartData, scale]);

  if (!chartData) {
    return (
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 text-center text-slate-400">
        <p>没有数据</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
      {/* 控制条 */}
      <div className="flex flex-wrap gap-4 mb-4 items-center justify-between">
        <h3 className="text-lg font-semibold text-white">资金曲线</h3>

        {/* 时间粒度切换 */}
        <div className="flex gap-2">
          {(['day', 'week', 'month'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`text-xs px-3 py-1.5 rounded border transition-all ${
                period === p
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-slate-700 border-slate-600 text-slate-300 hover:border-slate-500'
              }`}
            >
              {p === 'day' ? '日' : p === 'week' ? '周' : '月'}
            </button>
          ))}
        </div>

        {/* 坐标系切换 */}
        <div className="flex gap-2">
          {(['linear', 'log'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setScale(s)}
              className={`text-xs px-3 py-1.5 rounded border transition-all ${
                scale === s
                  ? 'bg-green-600 border-green-500 text-white'
                  : 'bg-slate-700 border-slate-600 text-slate-300 hover:border-slate-500'
              }`}
            >
              {s === 'linear' ? '线性' : '对数'}
            </button>
          ))}
        </div>
      </div>

      {/* 图表 */}
      <div ref={chartRef} style={{ width: '100%', height: '400px' }} />

      {/* 统计信息 */}
      {chartData && (
        <div className="mt-4 grid grid-cols-3 gap-4 text-sm">
          <div className="p-2 bg-slate-700 rounded">
            <p className="text-slate-400 text-xs">起始资金</p>
            <p className="text-white font-semibold">
              {chartData[0]?.equity.toFixed(2)}
            </p>
          </div>
          <div className="p-2 bg-slate-700 rounded">
            <p className="text-slate-400 text-xs">当前资金</p>
            <p className="text-white font-semibold">
              {chartData[chartData.length - 1]?.equity.toFixed(2)}
            </p>
          </div>
          <div className="p-2 bg-slate-700 rounded">
            <p className="text-slate-400 text-xs">总收益</p>
            <p
              className={`font-semibold ${
                (chartData[chartData.length - 1]?.equity || 0) - (chartData[0]?.equity || 0) >=
                0
                  ? 'text-green-400'
                  : 'text-red-400'
              }`}
            >
              +{(
                (chartData[chartData.length - 1]?.equity || 0) - (chartData[0]?.equity || 0)
              ).toFixed(2)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export function DailyPnLChart() {
  const trades = useTradingStore((state) => state.trades);
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  const chartData = useMemo(() => {
    if (trades.length === 0) return null;
    const engine = new AnalyticsEngine(trades);
    return engine.getDailyPnL();
  }, [trades]);

  useEffect(() => {
    if (!chartRef.current || !chartData) return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current);
    }

    const dates = chartData.map((d) => d.date);
    const pnls = chartData.map((d) => d.pnl);

    const timer = setTimeout(() => {
      if (!chartInstance.current) return;

      chartInstance.current.setOption({
        title: {
          text: '每日盈亏',
          textStyle: { color: '#e2e8f0' }
        },
        tooltip: { trigger: 'axis' },
        xAxis: {
          type: 'category',
          data: dates,
          boundaryGap: false,
          axisLine: { lineStyle: { color: '#475569' } },
          axisLabel: { color: '#94a3b8' }
        },
        yAxis: {
          type: 'value',
          axisLine: { lineStyle: { color: '#475569' } },
          axisLabel: { color: '#94a3b8' },
          splitLine: { lineStyle: { color: '#334155' } }
        },
        series: [
          {
            data: pnls.map((pnl, idx) => ({
              value: pnl,
              itemStyle: {
                color: pnl >= 0 ? '#22c55e' : '#ef4444'
              }
            })),
            type: 'bar',
          },
        ],
      });
    }, 0);

    return () => {
      clearTimeout(timer);
      if (chartInstance.current) {
        chartInstance.current.dispose();
        chartInstance.current = null;
      }
    };
  }, [chartData]);

  if (!chartData) {
    return (
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 text-center text-slate-400">
        <p>没有数据</p>
      </div>
    );
  }

  return <div ref={chartRef} style={{ width: '100%', height: '300px' }} />;
}

export function SymbolPerformanceChart() {
  const trades = useTradingStore((state) => state.trades);
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  const chartData = useMemo(() => {
    if (trades.length === 0) return null;
    const engine = new AnalyticsEngine(trades);
    return engine.getSymbolPerformance().slice(0, 10);
  }, [trades]);

  useEffect(() => {
    if (!chartRef.current || !chartData) return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current);
    }

    const symbols = chartData.map((s) => s.symbol);
    const pnls = chartData.map((s) => s.totalPnl);

    const timer = setTimeout(() => {
      if (!chartInstance.current) return;

      chartInstance.current.setOption({
        title: {
          text: 'Top 10 交易对',
          textStyle: { color: '#e2e8f0' }
        },
        tooltip: { trigger: 'axis' },
        xAxis: {
          type: 'category',
          data: symbols,
          axisLine: { lineStyle: { color: '#475569' } },
          axisLabel: { color: '#94a3b8' }
        },
        yAxis: {
          type: 'value',
          axisLine: { lineStyle: { color: '#475569' } },
          axisLabel: { color: '#94a3b8' },
          splitLine: { lineStyle: { color: '#334155' } }
        },
        series: [
          {
            data: pnls.map((pnl) => ({
              value: pnl,
              itemStyle: {
                color: pnl >= 0 ? '#22c55e' : '#ef4444'
              }
            })),
            type: 'bar',
          },
        ],
      });
    }, 0);

    return () => {
      clearTimeout(timer);
      if (chartInstance.current) {
        chartInstance.current.dispose();
        chartInstance.current = null;
      }
    };
  }, [chartData]);

  if (!chartData) {
    return (
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 text-center text-slate-400">
        <p>没有数据</p>
      </div>
    );
  }

  return <div ref={chartRef} style={{ width: '100%', height: '300px' }} />;
}