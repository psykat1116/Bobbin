/**
 * @file clerkForm.tsx
 * @brief Makes Clerk's sign-in and sign-up forms match the app.
 */

/** @brief Look of the "Continue with…" buttons. */
const socialButton = {
  minHeight: "44px",
  borderRadius: "12px",
  // Clerk draws button borders as shadows, and its own rule wins otherwise
  boxShadow: "0 0 0 1px var(--color-border) !important",
};

/**
 * @brief Lets Clerk's form sit directly on the page instead of in its own
 *   card. Pass it to `appearance`.
 */
export const clerkForm = {
  elements: {
    rootBox: { width: "100%" },
    cardBox: {
      width: "100%",
      maxWidth: "none",
      border: "none",
      borderRadius: 0,
      boxShadow: "none",
    },
    card: {
      padding: "4px",
      background: "transparent",
      border: "none",
      boxShadow: "none",
    },
    header: { textAlign: "left", alignItems: "flex-start" },
    headerTitle: { fontSize: "1.875rem", lineHeight: 1.2 },
    headerSubtitle: { fontSize: "1rem" },
    socialButtonsBlockButton: socialButton,
    socialButtonsIconButton: socialButton,
    formFieldInput: { minHeight: "44px", borderRadius: "12px", fontSize: "1rem" },
    formButtonPrimary: {
      minHeight: "44px",
      borderRadius: "9999px",
      fontSize: "0.875rem",
      boxShadow: "none",
    },
    footer: { background: "transparent" },
  },
} as const;

/** @brief Look of one placeholder bar. */
const bar = "animate-pulse rounded-xl bg-elevated";

/** @brief Holds the form's place while Clerk loads. */
export const ClerkFormSkeleton = () => (
  <div role="status" className="space-y-6 p-1">
    <span className="sr-only">Loading the form</span>
    <div className={`h-9 w-3/5 ${bar}`} />
    <div className={`h-11 ${bar}`} />
    <div className={`h-11 ${bar}`} />
    <div className={`h-11 ${bar}`} />
  </div>
);
