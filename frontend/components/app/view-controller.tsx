'use client';

import { useRef, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useRoomContext } from '@livekit/components-react';
import { useSession } from '@/components/app/session-provider';
import { OrderContext } from '@/components/app/session-provider';
import { SessionView } from '@/components/app/session-view';
import { WelcomeView } from '@/components/app/welcome-view';
import { useContext } from 'react';

const MotionWelcomeView = motion.create(WelcomeView);
const MotionSessionView = motion.create(SessionView);

const VIEW_MOTION_PROPS = {
  variants: {
    visible: { opacity: 1 },
    hidden: { opacity: 0 },
  },
  initial: 'hidden',
  animate: 'visible',
  exit: 'hidden',
  transition: {
    duration: 0.5,
    ease: 'linear',
  },
};

export function ViewController() {
  const room = useRoomContext();
  const { order, setOrder } = useContext(OrderContext); // NEW
  const isSessionActiveRef = useRef(false);
  const { appConfig, isSessionActive, startSession } = useSession();

  isSessionActiveRef.current = isSessionActive;

  /* ------------------------------------------------------
     LISTEN FOR ORDER UPDATES FROM BACKEND
  ------------------------------------------------------ */
  useEffect(() => {
    if (!room) return;

    const handleData = (msg) => {
      try {
        const data = JSON.parse(new TextDecoder().decode(msg.data));

        if (msg.topic === 'order_update') {
          setOrder((prev) => ({ ...prev, ...data }));
          console.log("Frontend received order update:", data);
        }
      } catch (err) {
        console.error("Failed to parse data message:", err);
      }
    };

    room.on('dataReceived', handleData);

    return () => room.off('dataReceived', handleData);
  }, [room, setOrder]);

  /* ------------------------------------------------------
     DISCONNECT ROOM AFTER SESSION ANIMATION ENDS
  ------------------------------------------------------ */
  const handleAnimationComplete = () => {
    if (!isSessionActiveRef.current && room.state !== 'disconnected') {
      room.disconnect();
    }
  };

  /* ------------------------------------------------------
     UI RENDERING
  ------------------------------------------------------ */
  return (
    <AnimatePresence mode="wait">
      {/* Welcome screen */}
      {!isSessionActive && (
        <MotionWelcomeView
          key="welcome"
          {...VIEW_MOTION_PROPS}
          startButtonText={appConfig.startButtonText}
          onStartCall={startSession}
        />
      )}

      {/* Session screen */}
      {isSessionActive && (
        <MotionSessionView
          key="session-view"
          {...VIEW_MOTION_PROPS}
          appConfig={appConfig}
          onAnimationComplete={handleAnimationComplete}
        />
      )}
    </AnimatePresence>
  );
}

