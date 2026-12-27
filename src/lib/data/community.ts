/**
 * @file community.ts
 * @brief Reads communities and keeps them in step with Clerk.
 *
 * Clerk owns organizations and membership. The database has a copy, so that
 * pages are fast and threads can refer to it.
 */

import "server-only";
import { after } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";

import { QueryFilter } from "mongoose";
import Community from "../models/community.model";
import Thread from "../models/thread.model";
import User from "../models/user.model";
import { connectToDB } from "../mongoose";
import { cardFields, deleteThreadTree } from "./thread";
import { deletePhotos } from "./upload";
import { escapeRegex } from "../utils";

/** @brief Clerk's role for people who run an organization. */
const ADMIN_ROLE = "org:admin";
/** @brief Clerk's role for everyone else. */
const MEMBER_ROLE = "org:member";

/** @brief A Clerk organization, reduced to what is stored. */
interface CommunitySource {
  /** Clerk organization id */
  id: string;
  name: string;
  slug?: string | null;
  image?: string;
  /** Clerk user id */
  createdBy?: string;
}

/**
 * @brief Creates the copy of a Clerk organization, or brings it up to date.
 *
 * Safe to repeat, and to run twice at the same moment.
 *
 * @param source The organization as Clerk describes it.
 * @returns The community document.
 */
export async function saveCommunity({
  id,
  name,
  slug,
  image,
  createdBy,
}: CommunitySource) {
  await connectToDB();
  const creator = createdBy
    ? await User.findOne({ id: createdBy }, { _id: 1 })
    : null;
  const save = () =>
    Community.findOneAndUpdate(
      { id },
      {
        $set: {
          name,
          // Clerk organizations don't have to have a slug
          username: slug || id,
          ...(image && { image }),
          ...(creator && { createdBy: creator._id }),
        },
      },
      { upsert: true, returnDocument: "after" }
    );
  return save().catch((error) => {
    // The webhook and a page created it at the same moment
    if (error.code === 11000 && error.keyPattern?.id) return save();
    throw error;
  });
}

/**
 * @brief Adds people to the copy of a community and closes their join
 *   requests.
 *
 * @param community The community document.
 * @param clerkIds Clerk ids. Anyone without a profile yet is skipped.
 */
async function addMembers(community: any, clerkIds: string[]) {
  const users = await User.find({ id: { $in: clerkIds } }, { _id: 1 });
  const userIds = users.map((user) => user._id);
  await Community.updateOne(
    { _id: community._id },
    {
      $addToSet: { members: { $each: userIds } },
      // Whoever got in, by any route, isn't waiting anymore
      $pull: { requests: { user: { $in: userIds } } },
    }
  );
  await User.updateMany(
    { _id: { $in: userIds } },
    { $addToSet: { communities: community._id } }
  );
}

/**
 * @brief Finds the community for a Clerk organization, and copies it from
 *   Clerk if needed.
 *
 * That happens when the webhook never arrived, or `memberId` isn't listed as a
 * member.
 *
 * @param orgId Clerk organization id.
 * @param memberId Mongo _id of someone who should be listed.
 * @returns The community document. When Clerk can't be reached or doesn't know
 *   the organization, the existing copy, or null without one.
 */
export async function ensureCommunity(orgId: string, memberId?: string) {
  await connectToDB();
  const existing = await Community.findOne({ id: orgId });
  const isListed =
    !memberId || existing?.members.some((id: any) => String(id) === memberId);
  if (existing && isListed) return existing;

  try {
    const { organizations } = await clerkClient();
    const [org, memberships] = await Promise.all([
      organizations.getOrganization({ organizationId: orgId }),
      organizations.getOrganizationMembershipList({
        organizationId: orgId,
        limit: 100,
      }),
    ]);
    const community = await saveCommunity({
      id: org.id,
      name: org.name,
      slug: org.slug,
      image: org.imageUrl,
      createdBy: org.createdBy,
    });
    await addMembers(
      community,
      memberships.data.flatMap(({ publicUserData }) =>
        publicUserData?.userId ? [publicUserData.userId] : []
      )
    );
    return community;
  } catch (error) {
    console.error(`Couldn't copy organization ${orgId} from Clerk:`, error);
    return existing;
  }
}

/**
 * @brief Checks whether the signed-in person runs a community. Clerk decides.
 *
 * @param orgId Clerk organization id.
 * @returns False as well when Clerk can't be reached.
 */
export async function isCommunityAdmin(orgId: string) {
  const { userId, orgId: activeOrgId, orgRole } = await auth();
  if (!userId) return false;
  if (orgId === activeOrgId) return orgRole === ADMIN_ROLE;
  // The session only knows the role in the selected organization
  try {
    const { organizations } = await clerkClient();
    const { data } = await organizations.getOrganizationMembershipList({
      organizationId: orgId,
      userId: [userId],
    });
    return data.some(
      (membership) =>
        membership.publicUserData?.userId === userId &&
        membership.role === ADMIN_ROLE
    );
  } catch (error) {
    console.error(`Couldn't read the role in ${orgId} from Clerk:`, error);
    return false;
  }
}

/**
 * @brief Lets someone into the organization in Clerk, then into the copy here.
 *
 * @param community The community document.
 * @param clerkId Clerk id of the person.
 * @throws Clerk's error when it refuses, for example because the organization
 *   is full.
 */
export async function admitMember(community: any, clerkId: string) {
  const { organizations } = await clerkClient();
  try {
    await organizations.createOrganizationMembership({
      organizationId: community.id,
      userId: clerkId,
      role: MEMBER_ROLE,
    });
  } catch (error: any) {
    // Someone else let them in a moment earlier
    if (error.errors?.[0]?.code !== "already_a_member_in_organization") {
      throw error;
    }
  }
  await addMembers(community, [clerkId]);
}

/**
 * @brief Loads a community with its creator, members and join requests.
 *
 * @param id Clerk organization id.
 * @returns The community document, or null when it doesn't exist.
 */
export async function fetchCommunityDetails(id: string) {
  try {
    await connectToDB();

    const communityDetails = await Community.findOne({ id }).populate([
      "createdBy",
      {
        path: "members",
        model: User,
        select: "name username image _id id",
      },
      {
        path: "requests.user",
        model: User,
        select: "name username image _id id",
      },
    ]);

    return communityDetails;
  } catch (error) {
    // Handle any errors
    console.error("Error fetching community details:", error);
    throw error;
  }
}

/**
 * @brief Loads a community with its threads.
 *
 * @param id Mongo _id, not the Clerk id.
 * @returns The community document with `threads` ready for ThreadCard, or
 *   null.
 */
export async function fetchCommunityPosts(id: string) {
  try {
    await connectToDB();

    const communityPosts = await Community.findById(id).populate({
      path: "threads",
      model: Thread,
      populate: cardFields,
    });

    return communityPosts;
  } catch (error) {
    // Handle any errors
    console.error("Error fetching community posts:", error);
    throw error;
  }
}

/**
 * @brief Searches communities, newest first.
 *
 * @param options `searchString` matches any part of a name or username.
 *   `pageNumber` starts at 1.
 * @returns The communities on the page with their members, and whether there
 *   are more.
 */
export async function fetchCommunities({
  searchString = "",
  pageNumber = 1,
  pageSize = 20,
}: {
  searchString?: string;
  pageNumber?: number;
  pageSize?: number;
}) {
  try {
    await connectToDB();

    // Calculate the number of communities to skip based on the page number and page size.
    const skipAmount = (pageNumber - 1) * pageSize;

    // Create a case-insensitive regular expression for the provided search string.
    const regex = new RegExp(escapeRegex(searchString.trim()), "i");

    // Create an initial query object to filter communities.
    const query: QueryFilter<typeof Community> = {};

    // If the search string is not empty, add the $or operator to match either username or name fields.
    if (searchString.trim() !== "") {
      query.$or = [
        { username: { $regex: regex } },
        { name: { $regex: regex } },
      ];
    }

    // Create a query to fetch the communities based on the search and sort criteria.
    const communitiesQuery = Community.find(query)
      // An _id starts with the time it was created
      .sort({ _id: -1 })
      .skip(skipAmount)
      .limit(pageSize)
      .populate("members");

    // Count the total number of communities that match the search criteria (without pagination).
    const totalCommunitiesCount = await Community.countDocuments(query);

    const communities = await communitiesQuery.exec();

    // Check if there are more communities beyond the current page.
    const isNext = totalCommunitiesCount > skipAmount + communities.length;

    return { communities, isNext };
  } catch (error) {
    console.error("Error fetching communities:", error);
    throw error;
  }
}

/**
 * @brief Handles Clerk's report that someone joined an organization.
 *
 * @param orgId Clerk organization id.
 * @param clerkId Clerk id of the new member.
 */
export async function addMemberToCommunity(orgId: string, clerkId: string) {
  // Clerk doesn't promise that organization.created arrives first
  const community = await ensureCommunity(orgId);
  if (community) await addMembers(community, [clerkId]);
}

/**
 * @brief Handles Clerk's report that someone left an organization, or was
 *   removed.
 *
 * Their threads in the community stay.
 *
 * @param userId Clerk user id.
 * @param communityId Clerk organization id.
 */
export async function removeUserFromCommunity(
  userId: string,
  communityId: string
) {
  try {
    await connectToDB();

    const userIdObject = await User.findOne({ id: userId }, { _id: 1 });
    const communityIdObject = await Community.findOne(
      { id: communityId },
      { _id: 1 }
    );

    // Never copied here, so there is nothing to undo
    if (!userIdObject || !communityIdObject) return { success: true };

    // Remove the user's _id from the members array in the community
    await Community.updateOne(
      { _id: communityIdObject._id },
      { $pull: { members: userIdObject._id } }
    );

    // Remove the community's _id from the communities array in the user
    await User.updateOne(
      { _id: userIdObject._id },
      { $pull: { communities: communityIdObject._id } }
    );

    return { success: true };
  } catch (error) {
    // Handle any errors
    console.error("Error removing user from community:", error);
    throw error;
  }
}

/**
 * @brief Handles Clerk's report that an organization was deleted.
 *
 * Deletes the community with all its threads, replies and photos.
 *
 * @param communityId Clerk organization id.
 * @returns The deleted community, or null when there was none.
 */
export async function deleteCommunity(communityId: string) {
  try {
    await connectToDB();

    // Find the community by its ID and delete it
    const deletedCommunity = await Community.findOneAndDelete({
      id: communityId,
    });

    // Never copied here, or deleted by an earlier delivery
    if (!deletedCommunity) return null;

    // Delete the community's threads, their replies and their photos
    const threads = await Thread.find(
      { community: deletedCommunity._id },
      { _id: 1 }
    );
    const deletedIds = await deleteThreadTree(threads.map(({ _id }) => _id));
    after(() => deletePhotos(deletedIds));

    // Find all users who are part of the community
    const communityUsers = await User.find({
      communities: deletedCommunity._id,
    });

    // Remove the community from the 'communities' array for each user
    const updateUserPromises = communityUsers.map((user) => {
      user.communities.pull(deletedCommunity._id);
      return user.save();
    });

    await Promise.all(updateUserPromises);

    return deletedCommunity;
  } catch (error) {
    console.error("Error deleting community: ", error);
    throw error;
  }
}