/**
 * @file server.ts
 * @brief Replaces @clerk/nextjs/server in the test copy of the app.
 *
 * The session is whatever the test put in its cookies.
 */

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";

/** @brief Reads the session from the cookies. */
async function session() {
  const store = await cookies();
  return {
    userId: store.get("e2e-user")?.value ?? null,
    orgId: store.get("e2e-org")?.value ?? null,
    orgRole: store.get("e2e-org-role")?.value ?? null,
  };
}

/** @brief Sends visitors to sign in. */
async function protect() {
  const current = await session();
  if (!current.userId) redirect("/sign-in");
  return current;
}

/** @brief The session, with `auth.protect()` like in Clerk. */
export const auth = Object.assign(session, { protect });

/**
 * @brief Describes the signed-in person the way Clerk does for a new account.
 */
export async function currentUser() {
  const { userId } = await session();
  return (
    userId && {
      id: userId,
      username: null,
      firstName: "New",
      imageUrl: "https://img.clerk.com/e2e.png",
    }
  );
}

/**
 * @brief Loads an organization from the stand-in.
 *
 * @param id Clerk organization id.
 * @throws Error when the test never created it.
 */
async function readOrganization(id: string) {
  const response = await fetch(
    `${process.env.E2E_SERVICES_URL}/organizations/${id}`,
    { cache: "no-store" }
  );
  if (!response.ok) throw new Error("Organization not found");
  return response.json();
}

/** @brief The parts of Clerk's API that the app uses. */
export const clerkClient = async () => ({
  organizations: {
    getOrganization: ({ organizationId }: { organizationId: string }) =>
      readOrganization(organizationId),
    // Whoever created the organization runs it
    getOrganizationMembershipList: async ({
      organizationId,
      userId: only,
    }: {
      organizationId: string;
      userId?: string[];
    }) => {
      const { memberIds, createdBy } = await readOrganization(organizationId);
      return {
        data: memberIds
          .filter((userId: string) => !only || only.includes(userId))
          .map((userId: string) => ({
            publicUserData: { userId },
            role: userId === createdBy ? "org:admin" : "org:member",
          })),
      };
    },
    createOrganizationMembership: async ({
      organizationId,
      userId,
    }: {
      organizationId: string;
      userId: string;
    }) => {
      const organization = await readOrganization(organizationId);
      const { memberIds, maxMembers = 100 } = organization;
      if (memberIds.length >= maxMembers) {
        throw Object.assign(new Error("Forbidden"), {
          errors: [
            {
              code: "organization_membership_quota_exceeded",
              longMessage: "This organization is full.",
            },
          ],
        });
      }
      await fetch(
        `${process.env.E2E_SERVICES_URL}/organizations/${organizationId}`,
        {
          method: "PUT",
          body: JSON.stringify({
            ...organization,
            memberIds: [...memberIds, userId],
          }),
        }
      );
    },
  },
});

/** @brief Lets every request through. */
export const clerkMiddleware = () => () => NextResponse.next();
