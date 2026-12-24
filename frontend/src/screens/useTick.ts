import { useEffect, useRef, useState, type RefObject } from "react";

const tickers = new Set<() => void>();
let raf = 0;
let lastTick = 0;
function tick(now: number) {
  raf = requestAnimationFrame(tick);
  if (now - lastTick < 30) return;
  lastTick = now;
  tickers.forEach((f) => f());
}

export function useTick(fn: () => void) {
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => {
    const f = () => latest.current();
    f();
    tickers.add(f);
    if (tickers.size === 1) raf = requestAnimationFrame(tick);
    return () => {
      tickers.delete(f);
      if (!tickers.size) cancelAnimationFrame(raf);
    };
  }, []);
}

export function useFrame() {
  const [, setTick] = useState(0);
  useTick(() => setTick((t) => t + 1));
}

const onScreen = new WeakSet<Element>();
let watcher: IntersectionObserver | undefined;

export function useVisibleTick(root: RefObject<Element>, fn: () => void) {
  useEffect(() => {
    watcher ??= new IntersectionObserver((entries) => entries.forEach((e) => (e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target))));
    const el = root.current!;
    watcher.observe(el);
    return () => watcher!.unobserve(el);
  }, []);
  useTick(() => {
    if (root.current && onScreen.has(root.current)) fn();
  });
}
