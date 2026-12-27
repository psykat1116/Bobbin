/**
 * @file route.ts
 * @brief POST /api/webhook/clerk: brings changes to Clerk organizations into
 *   the database.
 */

import { verifyWebhook } from "@clerk/nextjs/webhooks";

import { type NextRequest, NextResponse } from "next/server";
import {
  addMemberToCommunity,
  deleteCommunity,
  removeUserFromCommunity,
  saveCommunity,
} from '@/lib/data/community'

/**
 * @brief The Clerk events the app knows. Others are acknowledged and ignored.
 */
type EventType =
  | "organization.created"
  | "organizationInvitation.created"
  | "organizationMembership.created"
  | "organizationMembership.deleted"
  | "organization.updated"
  | "organization.deleted";

/** @brief A Clerk webhook event. */
type Event = {
  /** Shape depends on the event type; see the Clerk docs linked below */
  data: Record<string, any>;
  object: "event";
  type: EventType;
};

/**
 * @brief Handles one webhook event from Clerk.
 *
 * Clerk repeats an event after status 500, and may deliver events twice or out
 * of order. Every branch is safe to repeat.
 *
 * @param request The event, signed by Clerk.
 * @returns Status 201 when handled, 200 when ignored, 400 for a bad signature
 *   and 500 when handling failed.
 */
export const POST = async (request: NextRequest) => {
  // Activate the webhook in the Clerk Dashboard.
  // After adding the endpoint, you'll see the secret on the right side.
  let evnt: Event;

  try {
    evnt = (await verifyWebhook(request, {
      signingSecret: process.env.NEXT_CLERK_WEBHOOK_SECRET,
    })) as unknown as Event;
  } catch (err) {
    console.error("Clerk webhook verification failed:", err);
    return NextResponse.json({ message: "Invalid webhook" }, { status: 400 });
  }

  const eventType: EventType = evnt.type;

  // Listen organization creation event
  if (eventType === "organization.created") {
    // Resource: https://clerk.com/docs/reference/backend-api/tag/Organizations#operation/CreateOrganization
    // Show what evnt.data sends from above resource
    const { id, name, slug, logo_url, image_url, created_by } =
      evnt.data;

    try {
      await saveCommunity({
        id,
        name,
        slug,
        image: logo_url || image_url,
        createdBy: created_by,
      });

      return NextResponse.json({ message: "Community created" }, { status: 201 });
    } catch (err) {
      console.log(err);
      return NextResponse.json(
        { message: "Internal Server Error" },
        { status: 500 }
      );
    }
  }

  // Listen organization invitation creation event.
  // Just to show. You can avoid this or tell people that we can create a new mongoose action and
  // add pending invites in the database.
  if (eventType === "organizationInvitation.created") {
    try {
      // Resource: https://clerk.com/docs/reference/backend-api/tag/Organization-Invitations#operation/CreateOrganizationInvitation
      console.log("Invitation created", evnt.data);

      return NextResponse.json(
        { message: "Invitation created" },
        { status: 201 }
      );
    } catch (err) {
      console.log(err);

      return NextResponse.json(
        { message: "Internal Server Error" },
        { status: 500 }
      );
    }
  }

  // Listen organization membership (member invite & accepted) creation
  if (eventType === "organizationMembership.created") {
    try {
      // Resource: https://clerk.com/docs/reference/backend-api/tag/Organization-Memberships#operation/CreateOrganizationMembership
      // Show what evnt.data sends from above resource
      const { organization, public_user_data } = evnt.data;
      console.log("created", evnt.data);

      await addMemberToCommunity(organization.id, public_user_data.user_id);

      return NextResponse.json(
        { message: "Invitation accepted" },
        { status: 201 }
      );
    } catch (err) {
      console.log(err);

      return NextResponse.json(
        { message: "Internal Server Error" },
        { status: 500 }
      );
    }
  }

  // Listen member deletion event
  if (eventType === "organizationMembership.deleted") {
    try {
      // Resource: https://clerk.com/docs/reference/backend-api/tag/Organization-Memberships#operation/DeleteOrganizationMembership
      // Show what evnt.data sends from above resource
      const { organization, public_user_data } = evnt.data;
      console.log("removed", evnt.data);

      await removeUserFromCommunity(public_user_data.user_id, organization.id);

      return NextResponse.json({ message: "Member removed" }, { status: 201 });
    } catch (err) {
      console.log(err);

      return NextResponse.json(
        { message: "Internal Server Error" },
        { status: 500 }
      );
    }
  }

  // Listen organization updation event
  if (eventType === "organization.updated") {
    try {
      // Resource: https://clerk.com/docs/reference/backend-api/tag/Organizations#operation/UpdateOrganization
      // Show what evnt.data sends from above resource
      const { id, logo_url, image_url, name, slug } = evnt.data;
      console.log("updated", evnt.data);

      await saveCommunity({ id, name, slug, image: logo_url || image_url });

      return NextResponse.json({ message: "Community updated" }, { status: 201 });
    } catch (err) {
      console.log(err);

      return NextResponse.json(
        { message: "Internal Server Error" },
        { status: 500 }
      );
    }
  }

  // Listen organization deletion event
  if (eventType === "organization.deleted") {
    try {
      // Resource: https://clerk.com/docs/reference/backend-api/tag/Organizations#operation/DeleteOrganization
      // Show what evnt.data sends from above resource
      const { id } = evnt.data;
      console.log("deleted", evnt.data);

      await deleteCommunity(id);

      return NextResponse.json(
        { message: "Organization deleted" },
        { status: 201 }
      );
    } catch (err) {
      console.log(err);

      return NextResponse.json(
        { message: "Internal Server Error" },
        { status: 500 }
      );
    }
  }

  // Acknowledge event types we do not handle so Clerk does not retry them
  return NextResponse.json({ message: "Event ignored" }, { status: 200 });
};
