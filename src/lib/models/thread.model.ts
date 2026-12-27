/**
 * @file thread.model.ts
 * @brief The `threads` collection: threads, replies and quotes.
 */

import mongoose from "mongoose";

import { defineModel } from "./define";

/** @brief Fields of a thread. A reply is a thread with a `parentId`. */
const threadSchema = new mongoose.Schema({
  /** Empty only when there are images */
  text: {
    type: String,
    default: "",
  },
  /** Up to four. The size reserves space while the photo loads */
  images: [
    {
      _id: false,
      url: { type: String, required: true },
      width: { type: Number, required: true },
      height: { type: Number, required: true },
    },
  ],
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  /** Set when it was posted in a community */
  community: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Community",
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  /** Set once the text was changed */
  editedAt: Date,
  /** At most one per person */
  likes: [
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
  /** At most one per person. The date places it in the Following feed */
  reposts: [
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
  /** Who saved it. Private: only ever shown to that person */
  saves: [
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
  /** Topics in the text, normalized and without the "#" */
  topics: [String],
  /**
   * Set on quotes. Stays when the quoted thread is deleted, so the card can
   * say so: populating it then gives null instead of undefined
   */
  quoteOf: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Thread",
  },
  /** The username as it was written, because people can rename themselves */
  mentions: [
    {
      _id: false,
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
      username: { type: String, required: true },
    },
  ],
  /** The thread this replies to. A string, unlike the other references */
  parentId: {
    type: String,
  },
  /** Direct replies, oldest first */
  children: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Thread",
    },
  ],
});

// Home feed, and collecting the replies of a thread
threadSchema.index({ parentId: 1, createdAt: -1 });
// Following feed, a person's replies and their activity
threadSchema.index({ author: 1, createdAt: -1 });

// Thread search and popular topics, which look at the newest threads first
threadSchema.index({ createdAt: -1 });
// Topic pages
threadSchema.index({ topics: 1, createdAt: -1 });
// The Saved page
threadSchema.index({ "saves.user": 1 });
// Following feed and a person's Reposts tab
threadSchema.index({ "reposts.user": 1 });
// A person's Tagged tab and their activity
threadSchema.index({ "mentions.user": 1, createdAt: -1 });
// "Quoted your thread" in activity
threadSchema.index({ quoteOf: 1 }, { sparse: true });

/** @brief Model for the `threads` collection. */
const Thread = defineModel("Thread", threadSchema);

export default Thread;
