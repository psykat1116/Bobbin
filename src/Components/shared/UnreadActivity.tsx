/**
 * @file UnreadActivity.tsx
 * @brief Keeps track of how much activity the person hasn't seen.
 */

"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useAuth } from "@clerk/nextjs";
import { usePathname } from "next/navigation";

import { markActivitySeen } from "@/lib/actions/user.actions";

/** @brief How often an open page asks for the number. */
const INTERVAL_MS = 60_000;

/** @brief Passes the number, and a way to update it, to the navigation. */
const UnreadContext = createContext({ count: 0, refresh: async () => {} });

/** @brief Reads the number of unread activities. */
export const useUnreadCount = () => useContext(UnreadContext).count;

/**
 * @brief Loads the number for everything inside.
 *
 * Asks again after every navigation, when the person returns to the tab, and
 * once a minute while the tab is visible.
 */
export const UnreadProvider = ({ children }: { children: React.ReactNode }) => {
  const { userId } = useAuth();
  const pathname = usePathname();
  const [count, setCount] = useState(0);
  const lastRequest = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++lastRequest.current;
    try {
      const response = await fetch("/api/activity/unread");
      if (!response.ok) return;
      const { count } = await response.json();
      // An older answer may arrive after a newer one
      if (request === lastRequest.current) setCount(count);
    } catch {
      // Offline: the last number stays
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    const refreshIfVisible = () => {
      if (!document.hidden) refresh();
    };
    refreshIfVisible();
    const timer = setInterval(refreshIfVisible, INTERVAL_MS);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [userId, pathname, refresh]);

  return (
    <UnreadContext value={{ count: userId ? count : 0, refresh }}>
      {children}
    </UnreadContext>
  );
};

/**
 * @brief Marks activity as read once the activity page is on screen.
 *
 * @param props `until` is when the page was opened, as an ISO date.
 */
export const MarkActivitySeen = ({ until }: { until: string }) => {
  const { refresh } = useContext(UnreadContext);
  useEffect(() => {
    markActivitySeen(until)
      .then(refresh)
      // It stays unread, and the next visit tries again
      .catch(() => {});
  }, [until, refresh]);
  return null;
};
