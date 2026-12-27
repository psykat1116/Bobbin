/**
 * @file ShareButton.tsx
 * @brief The share button below a thread.
 */

"use client";
import { useState } from "react";
import { Check, Send } from "lucide-react";

/**
 * @brief Opens the device's share sheet, or copies the link where there is
 *   none.
 *
 * @param props `path` is the page to share, for example "/thread/123".
 */
const ShareButton = ({ path, className }: { path: string; className: string }) => {
  const [copied, setCopied] = useState(false);

  /** @brief Shares the link. Stays silent if the person changes their mind. */
  const share = async () => {
    const url = `${window.location.origin}${path}`;
    try {
      if (navigator.share) {
        await navigator.share({ url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The person dismissed the share sheet or blocked the clipboard
    }
  };

  const Icon = copied ? Check : Send;
  return (
    <button type="button" onClick={share} aria-label="Share" className={className}>
      <Icon aria-hidden className="size-5" />
      <span role="status" className="text-sm">
        {copied && "Link copied"}
      </span>
    </button>
  );
};

export default ShareButton;
