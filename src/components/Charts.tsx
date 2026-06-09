'use client';

import { useMemo, useEffect, useRef } from 'react';
import { useTradingStore } from '@/lib/store';
import { AnalyticsEngine } from '@/lib/analytics';
import * as echarts from 'echarts';

export function EquityCurve() {
  const trades = useTradingStore((state) => state.trades);
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  const chartData = useMemo(() => {
    if (trades.length === 0) return null;
    const engine = new AnalyticsEngine(trades);
    return engine.getEquityCurve();
  }, [trades]);

  useEffect(() => {
    if (!chartRef.current || !chartData) return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current);
    }

    const dates = chartData.map((d) => d.date.substring(0, 10));
    const equities = chartData.map((d) => d.equity);

    chartInstance.current.setOption({
      title: {
        text: '资金曲线',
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
          data: equities,
          type: 'line',
          smooth: true,
          itemStyle: { color: '#3b82f6' },
          areaStyle: { color: 'rgba(59, 130, 246, 0.1)' },
        },
      ],
    });

    // 清理函数：组件卸载时销毁图表
    return () => {
      if (chartInstance.current) {
        chartInstance.current.dispose();
        chartInstance.current = null;
      }
    };
  }, [chartData]);

  if (!chartData) {
    return (
      <div className="bg-white shadow rounded-lg p-6 text-center text-gray-500">
        <p>没有数据</p>
      </div>
    );
  }

  return <div ref={chartRef} style={{ width: '100%', height: '400px' }} />;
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
          data: pnls,
          type: 'bar',
          itemStyle: {
            color: (params: any) => (params.value >= 0 ? '#10b981' : '#ef4444'),
          },
        },
      ],
    });

    // 清理函数
    return () => {
      if (chartInstance.current) {
        chartInstance.current.dispose();
        chartInstance.current = null;
      }
    };
  }, [chartData]);

  if (!chartData) {
    return (
      <div className="bg-white shadow rounded-lg p-6 text-center text-gray-500">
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
    return engine.getSymbolPerformance().sort((a, b) => b.totalPnl - a.totalPnl).slice(0, 10);
  }, [trades]);

  useEffect(() => {
    if (!chartRef.current || !chartData) return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current);
    }

    const symbols = chartData.map((d) => d.symbol);
    const pnls = chartData.map((d) => d.totalPnl);

    chartInstance.current.setOption({
      title: {
        text: '交易对表现 (Top 10)',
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
          data: pnls,
          type: 'bar',
          itemStyle: {
            color: (params: any) => (params.value >= 0 ? '#10b981' : '#ef4444'),
          },
        },
      ],
    });

    // 清理函数
    return () => {
      if (chartInstance.current) {
        chartInstance.current.dispose();
        chartInstance.current = null;
      }
    };
  }, [chartData]);

  if (!chartData) {
    return (
      <div className="bg-white shadow rounded-lg p-6 text-center text-gray-500">
        <p>没有数据</p>
      </div>
    );
  }

  return <div ref={chartRef} style={{ width: '100%', height: '300px' }} />;
}
