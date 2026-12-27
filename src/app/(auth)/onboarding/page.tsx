/**
 * @file page.tsx
 * @brief /onboarding: creates the profile of a new account.
 */

import type { Metadata } from "next";
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

import AccountProfile from "@/Components/forms/AccountProfile";
import { fetchUser } from "@/lib/data/user";

/** @brief Page title. */
export const metadata: Metadata = { title: "Set up your profile" };

/**
 * @brief Shows the profile form, filled in with what Clerk knows.
 *
 * People who already have a profile go home.
 */
const OnboardingPage = async () => {
  await auth.protect();
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  const userInfo = await fetchUser(user.id);
  if (userInfo?.onboarded) redirect("/");

  return (
    <section>
      <h1 className="text-3xl font-bold tracking-tight">Set up your profile</h1>
      <p className="mt-1 text-muted">This is how others will see you. You can change it later.</p>
      <div className="mt-8">
        <AccountProfile
          user={{
            username: userInfo?.username ?? user.username ?? "",
            name: userInfo?.name ?? user.firstName ?? "",
            bio: userInfo?.bio ?? "",
            image: userInfo?.image ?? user.imageUrl,
          }}
          btnTitle="Continue"
          returnTo="/"
        />
      </div>
    </section>
  );
};

export default OnboardingPage;
