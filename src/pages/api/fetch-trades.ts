import type { NextApiRequest, NextApiResponse } from 'next';
import { BinanceClient } from '@/lib/binanceClient';

interface SuccessResponse {
  trades: any[];
}

interface ErrorResponse {
  error: string;
  details?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<SuccessResponse | ErrorResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { apiKey, apiSecret, daysBack } = req.body;

  if (!apiKey || !apiSecret) {
    return res.status(400).json({ error: 'API Key and Secret are required' });
  }

  // Validate API credentials format
  if (typeof apiKey !== 'string' || typeof apiSecret !== 'string') {
    return res.status(400).json({ error: 'Invalid API Key or Secret format' });
  }

  if (apiKey.trim().length === 0 || apiSecret.trim().length === 0) {
    return res.status(400).json({ error: 'API Key and Secret cannot be empty' });
  }

  // 设置 API 路由超时 (300 秒 - 支持完整和大量数据同步)
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(
      () => reject(new Error('Request timeout after 300 seconds')),
      300000
    )
  );

  try {
    console.log('Creating Binance client...');
    const proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || 'http://127.0.0.1:10808';
    const client = new BinanceClient(apiKey.trim(), apiSecret.trim(), proxyUrl);

    console.log(`Fetching trades (daysBack: ${daysBack || 'all'})...`);
    // 使用 Promise.race 来实现超时控制
    const trades = await Promise.race([
      client.fetchAllUsdmTrades({
        daysBack: daysBack ? parseInt(daysBack) : undefined,
        onProgress: (message) => console.log(`[Progress] ${message}`),
      }),
      timeoutPromise as Promise<any>,
    ]);

    console.log(`Successfully fetched ${trades.length} trades`);
    return res.status(200).json({ trades });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('API Error:', message);

    // Check for common Binance API errors
    if (message.includes('Invalid API-key')) {
      return res.status(401).json({
        error: 'Invalid API Key',
        details: 'Please check your API Key is correct',
      });
    }

    if (message.includes('Signature for this request is invalid')) {
      return res.status(401).json({
        error: 'Invalid API Secret',
        details: 'Please check your API Secret is correct',
      });
    }

    if (message.includes('403')) {
      return res.status(403).json({
        error: 'Permission denied',
        details:
          'Your API key may not have the required permissions. Please ensure you have enabled Futures trading.',
      });
    }

    if (message.includes('Connection refused') || message.includes('ECONNREFUSED')) {
      return res.status(503).json({
        error: 'Cannot connect to Binance',
        details: 'Please check your internet connection and try again',
      });
    }

    if (message.includes('timeout') || message.includes('Timeout')) {
      return res.status(504).json({
        error: 'Request timeout',
        details: 'The request took too long. Please try again with fewer trades or better network.',
      });
    }

    return res.status(500).json({
      error: 'Failed to fetch trades',
      details: message,
    });
  }
}
