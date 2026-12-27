/**
 * @file route.ts
 * @brief GET /api/activity/unread: the number on the Activity link.
 */

import { countUnread } from "@/lib/data/user";
import { getViewerId } from "@/lib/session";

/**
 * @brief Counts what is new since the person last opened the activity page.
 *
 * @returns JSON with `count`. It is 0 for people who have no activity page yet.
 */
export async function GET() {
  const viewerId = await getViewerId();
  return Response.json({ count: viewerId ? await countUnread(viewerId) : 0 });
}
