/**
 * @file community.model.ts
 * @brief The `communities` collection: copies of Clerk organizations.
 */

import mongoose from "mongoose";

import { defineModel } from "./define";

/**
 * @brief Fields of a community. Clerk decides who is a member, and this copy
 *   is for display.
 */
const communitySchema = new mongoose.Schema({
  /** Clerk organization id, used in URLs */
  id: {
    type: String,
    required: true,
    unique: true,
  },
  /** The organization's slug, or its id when it has none */
  username: {
    type: String,
    required: true,
    unique: true,
  },
  name: {
    type: String,
    required: true,
  },
  image: String,
  bio: String,
  /** Missing when the creator has no profile here */
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },
  /** Threads posted in the community, without replies */
  threads: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Thread",
    },
  ],
  members: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  ],
  /** People waiting for an admin to let them in */
  requests: [
    {
      _id: false,
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
      createdAt: {
        type: Date,
        default: Date.now,
      },
    },
  ],
});

/** @brief Model for the `communities` collection. */
const Community = defineModel("Community", communitySchema);

export default Community;
