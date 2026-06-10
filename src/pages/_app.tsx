import "@/styles/globals.css";
import type { AppProps } from "next/app";
import { useEffect } from "react";
import { useTradingStore } from "@/lib/store";

export default function App({ Component, pageProps }: AppProps) {
  useEffect(() => {
    // 初始化：加载已保存的标签和缓存交易
    useTradingStore.getState().loadTagsFromStorage();
    useTradingStore.getState().loadTradesFromCache();
  }, []);

  return <Component {...pageProps} />;
}
