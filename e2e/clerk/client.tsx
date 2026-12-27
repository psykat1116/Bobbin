/**
 * @file client.tsx
 * @brief Replaces @clerk/nextjs in the test copy of the app.
 *
 * The session is whatever the test put in its cookies.
 */

"use client";
import {
  cloneElement,
  useEffect,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from "react";

/** @brief Reads a cookie, or null when it isn't set. */
const readCookie = (name: string) =>
  document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.slice(name.length + 1) ?? null;

/** @brief Reads a cookie in a component. Null on the server. */
const useCookie = (name: string) =>
  useSyncExternalStore(
    () => () => {},
    () => readCookie(name),
    () => null
  );

/**
 * @brief Marks the page once it is ready for input, for the tests to wait on.
 */
export const ClerkProvider = ({ children }: { children: ReactNode }) => {
  // Tells the tests that the page is ready for input
  useEffect(() => {
    document.documentElement.dataset.ready = "true";
  }, []);
  return children;
};

/** @brief Who is signed in. */
export const useAuth = () => ({ userId: useCookie("e2e-user") });

/** @brief The organization selected in the switcher. */
export const useOrganization = () => {
  const id = useCookie("e2e-org");
  const name = useCookie("e2e-org-name");
  return {
    organization: id ? { id, name: decodeURIComponent(name ?? id) } : null,
  };
};

/**
 * @brief Shows its children only to people who are signed in, or only to those
 *   who aren't.
 */
export const Show = ({
  when,
  children,
}: {
  when: "signed-in" | "signed-out";
  children: ReactNode;
}) => {
  const { userId } = useAuth();
  return (when === "signed-in") === !!userId ? children : null;
};

/** @brief Makes its child sign the person out. */
export const SignOutButton = ({
  redirectUrl,
  children,
}: {
  redirectUrl: string;
  children: ReactElement<{ onClick?: () => void }>;
}) =>
  cloneElement(children, {
    onClick: () => {
      document.cookie = "e2e-user=; path=/; max-age=0";
      window.location.assign(redirectUrl);
    },
  });

/** @brief Shows the selected organization. It can't be changed here. */
export const OrganizationSwitcher = () => {
  const { organization } = useOrganization();
  return (
    <span className="w-14 truncate text-sm">
      {organization?.name ?? "Personal account"}
    </span>
  );
};

/** @brief Takes the place of Clerk's sign-in form. */
export const SignIn = () => <h1>Sign in stand-in</h1>;
/** @brief Takes the place of Clerk's sign-up form. */
export const SignUp = () => <h1>Sign up stand-in</h1>;
