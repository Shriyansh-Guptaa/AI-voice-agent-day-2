'use client';

import { useState, useEffect } from 'react';
import { RoomAudioRenderer, StartAudio } from '@livekit/components-react';
import type { AppConfig } from '@/app-config';
import { SessionProvider } from '@/components/app/session-provider';
import { ViewController } from '@/components/app/view-controller';
import { Toaster } from '@/components/livekit/toaster';

interface AppProps {
  appConfig: AppConfig;
}

const res = await fetch('/api/order-summary');

export function App({ appConfig }: AppProps) {
  const [orderSummary, setOrderSummary] = useState<any>(null);

  // Fetch the latest order summary after each call (polling every 2 sec)
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch('/order_summary.json'); // make sure backend serves this file
        if (res.ok) {
          const data = await res.json();
          if (data.length > 0) setOrderSummary(data[data.length - 1]);
        }
      } catch (err) {
        console.log('Failed to fetch order summary:', err);
      }
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <SessionProvider appConfig={appConfig}>
      <main className="grid h-svh grid-cols-1 place-content-center gap-4 p-4">
        <ViewController />
        <StartAudio label="Connect to Barista" />
        <RoomAudioRenderer />
        <Toaster />

        {orderSummary && (
          <div className="mt-4 p-4 border rounded bg-gray-50">
            <h2 className="font-bold text-lg">Your Last Order</h2>
            <p>Drink: {orderSummary.drinkType}</p>
            <p>Size: {orderSummary.size}</p>
            <p>Milk: {orderSummary.milk}</p>
            <p>Extras: {orderSummary.extras.join(', ') || 'None'}</p>
            <p>Name: {orderSummary.name}</p>
          </div>
        )}
      </main>
    </SessionProvider>
  );
}
