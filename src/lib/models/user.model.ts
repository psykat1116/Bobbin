/**
 * @file user.model.ts
 * @brief The `users` collection: profiles.
 */

import mongoose from "mongoose";

import { defineModel } from "./define";

/**
 * @brief Fields of a profile. It is created when someone finishes onboarding.
 */
const userSchema = new mongoose.Schema({
  /** Clerk user id, used in URLs and sessions */
  id: {
    type: String,
    required: true,
    unique: true,
  },
  /** Always lower case */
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
  /** The person's own threads, without replies */
  threads: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Thread",
    },
  ],
  /** Until this is true, the person can only read */
  onboarded: {
    type: Boolean,
    default: false,
  },
  /** The people this person follows. Followers are not stored */
  following: [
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
  /** When they last opened the activity page. Anything later is unread */
  activitySeenAt: Date,
  /** Communities the person belongs to */
  communities: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Community",
    },
  ],
});

// Followers are looked up in reverse through this
userSchema.index({ "following.user": 1 });

/** @brief Model for the `users` collection. */
const User = defineModel("User", userSchema);

export default User;