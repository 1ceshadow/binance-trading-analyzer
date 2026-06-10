import type { NextApiRequest, NextApiResponse } from 'next';
import { BinanceClient } from '@/lib/binanceClient';

export const config = {
  api: {
    responseLimit: false, // 移除响应大小限制
  },
};

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { apiKey, apiSecret, daysBack } = req.body;

  if (!apiKey || !apiSecret) {
    return res.status(400).json({ error: 'API Key and Secret are required' });
  }

  if (typeof apiKey !== 'string' || typeof apiSecret !== 'string') {
    return res.status(400).json({ error: 'Invalid API Key or Secret format' });
  }

  if (apiKey.trim().length === 0 || apiSecret.trim().length === 0) {
    return res.status(400).json({ error: 'API Key and Secret cannot be empty' });
  }

  // 设置流式响应头
  res.setHeader('Content-Type', 'application/x-ndjson');
  res.setHeader('Transfer-Encoding', 'chunked');
  res.setHeader('Cache-Control', 'no-cache');

  try {
    console.log('Creating Binance client...');
    const proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || 'http://127.0.0.1:10808';
    const client = new BinanceClient(apiKey.trim(), apiSecret.trim(), proxyUrl);

    console.log(`Fetching trades (daysBack: ${daysBack || 'all'})...`);

    // 使用流式API - 每个交易对返回一条 NDJSON 记录
    await client.fetchAllUsdmTradesStream(
      {
        daysBack: daysBack ? parseInt(daysBack) : undefined,
        onProgress: (message) => {
          console.log(`[Progress] ${message}`);
          // 转发为心跳事件，保持连接活跃 + 前端实时显示
          res.write(
            JSON.stringify({ type: 'progress', message }) + '\n'
          );
        },
      },
      (trades, symbolIndex, totalSymbols) => {
        // 每次返回一个交易对的结果
        const chunk = JSON.stringify({
          type: 'chunk',
          symbol: trades[0]?.symbol || `symbol_${symbolIndex}`,
          count: trades.length,
          trades: trades,
          progress: {
            current: symbolIndex,
            total: totalSymbols,
            percentage: Math.round((symbolIndex / totalSymbols) * 100),
          },
        });
        res.write(chunk + '\n');
      }
    );

    // 发送完成标志
    res.write(JSON.stringify({
      type: 'complete',
      message: 'All trades fetched successfully',
    }) + '\n');

    res.end();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('API Error:', message);

    // 错误也通过 NDJSON 格式返回
    res.write(
      JSON.stringify({
        type: 'error',
        message: message,
      }) + '\n'
    );
    res.end();
  }
}
