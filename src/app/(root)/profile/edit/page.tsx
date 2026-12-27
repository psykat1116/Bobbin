/**
 * @file page.tsx
 * @brief /profile/edit: change your own profile.
 */

import type { Metadata } from "next";

import AccountProfile from "@/Components/forms/AccountProfile";
import PageHeader from "@/Components/shared/PageHeader";
import Panel from "@/Components/shared/Panel";
import { requireOnboardedUser } from "@/lib/session";

/** @brief Page title. */
export const metadata: Metadata = { title: "Edit profile" };

/** @brief Shows the profile form with the current values. */
const EditProfilePage = async () => {
  const { userInfo } = await requireOnboardedUser();
  return (
    <>
      <PageHeader title="Edit profile" />
      <Panel className="p-4 sm:p-6">
        <AccountProfile
          user={{
            username: userInfo.username,
            name: userInfo.name,
            bio: userInfo.bio ?? "",
            image: userInfo.image ?? "",
          }}
          btnTitle="Save"
          returnTo={`/profile/${userInfo.id}`}
        />
      </Panel>
    </>
  );
};

export default EditProfilePage;
