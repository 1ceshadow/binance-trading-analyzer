import "@/styles/globals.css";
import type { AppProps } from "next/app";
import { useEffect } from "react";
import { useTradingStore } from "@/lib/store";

export default function App({ Component, pageProps }: AppProps) {
  useEffect(() => {
    useTradingStore.getState().loadTagsFromStorage();
  }, []);

  return <Component {...pageProps} />;
}
