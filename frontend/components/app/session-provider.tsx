'use client';

import { createContext, useContext, useMemo, useState } from 'react';
import { RoomContext } from '@livekit/components-react';
import { APP_CONFIG_DEFAULTS, type AppConfig } from '@/app-config';
import { useRoom } from '@/hooks/useRoom';

/* ---------------------- Session Context ---------------------- */

const SessionContext = createContext<{
  appConfig: AppConfig;
  isSessionActive: boolean;
  startSession: () => void;
  endSession: () => void;
}>({
  appConfig: APP_CONFIG_DEFAULTS,
  isSessionActive: false,
  startSession: () => {},
  endSession: () => {},
});

/* ---------------------- Order Context ---------------------- */

export const OrderContext = createContext<{
  order: {
    drinkType: string;
    size: string;
    milk: string;
    extras: string[];
    name: string;
  };
  setOrder: React.Dispatch<
    React.SetStateAction<{
      drinkType: string;
      size: string;
      milk: string;
      extras: string[];
      name: string;
    }>
  >;
}>({
  order: {
    drinkType: '',
    size: '',
    milk: '',
    extras: [],
    name: '',
  },
  setOrder: () => {},
});

/* ---------------------- Provider ---------------------- */

interface SessionProviderProps {
  appConfig: AppConfig;
  children: React.ReactNode;
}

export const SessionProvider = ({ appConfig, children }: SessionProviderProps) => {
  const { room, isSessionActive, startSession, endSession } = useRoom(appConfig);

  // -------- NEW: React state for order ----------
  const [order, setOrder] = useState({
    drinkType: '',
    size: '',
    milk: '',
    extras: [],
    name: '',
  });

  // Memo context
  const contextValue = useMemo(
    () => ({ appConfig, isSessionActive, startSession, endSession }),
    [appConfig, isSessionActive, startSession, endSession]
  );

  return (
    <RoomContext.Provider value={room}>
      <SessionContext.Provider value={contextValue}>
        <OrderContext.Provider value={{ order, setOrder }}>
          {children}
        </OrderContext.Provider>
      </SessionContext.Provider>
    </RoomContext.Provider>
  );
};

/* ---------------------- Hook ---------------------- */

export function useSession() {
  return useContext(SessionContext);
}

