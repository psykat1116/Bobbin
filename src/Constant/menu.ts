/**
 * @file menu.ts
 * @brief Navigation links and tab definitions.
 */

import {
  AtSign,
  Bookmark,
  Heart,
  House,
  type LucideIcon,
  MessageCircle,
  Repeat2,
  Search,
  SquarePen,
  User,
  UserPlus,
  Users,
} from "lucide-react";

/** @brief One entry of the main navigation. */
export type NavLink = {
  icon: LucideIcon;
  /**
   * Path the link opens. "/profile" is replaced by the viewer's own profile.
   */
  route: string;
  label: string;
  /** Leaves the link out of the phone tab bar, which has room for five. */
  desktopOnly?: boolean;
};

/** @brief One tab on a profile or community page. */
export type TabItem = {
  /** Identifies the tab. Counts and panels are looked up by it. */
  value: string;
  label: string;
  icon: LucideIcon;
};

/** @brief The main navigation, in display order. */
export const navLinks: NavLink[] = [
  { icon: House, route: "/", label: "Home" },
  { icon: Search, route: "/search", label: "Search" },
  { icon: SquarePen, route: "/create", label: "Create" },
  { icon: Heart, route: "/activity", label: "Activity" },
  { icon: Users, route: "/communities", label: "Communities", desktopOnly: true },
  { icon: Bookmark, route: "/saved", label: "Saved", desktopOnly: true },
  { icon: User, route: "/profile", label: "Profile" },
];

/** @brief Tabs on a person's profile. */
export const profileTabs: TabItem[] = [
  { value: "threads", label: "Threads", icon: MessageCircle },
  { value: "replies", label: "Replies", icon: Users },
  { value: "reposts", label: "Reposts", icon: Repeat2 },
  { value: "tagged", label: "Tagged", icon: AtSign },
];

/** @brief Tabs on a community page. "Requests" is only shown to its admins. */
export const communityTabs: TabItem[] = [
  { value: "threads", label: "Threads", icon: MessageCircle },
  { value: "members", label: "Members", icon: Users },
  { value: "requests", label: "Requests", icon: UserPlus },
];
