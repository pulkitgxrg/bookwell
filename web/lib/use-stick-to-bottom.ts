import { type UIEvent, useLayoutEffect, useRef } from "react";

const NEAR_BOTTOM_PX = 120;

export function useStickToBottom(count: number, force = false) {
  const ref = useRef<HTMLDivElement>(null);
  const isNearBottom = useRef(true);

  useLayoutEffect(() => {
    const element = ref.current;
    if (element && (isNearBottom.current || force)) {
      element.scrollTop = element.scrollHeight;
    }
  }, [count, force]);

  const onScroll = ({ currentTarget: el }: UIEvent<HTMLElement>) => {
    isNearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
  };
  
  return { ref, onScroll };
}
