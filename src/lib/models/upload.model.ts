/**
 * @file upload.model.ts
 * @brief The `uploads` collection: who uploaded which photo.
 */

import mongoose from "mongoose";

import { defineModel } from "./define";

/**
 * @brief One row per thread photo in UploadThing storage.
 *
 * Written by the signed upload callback, so it is the proof of who uploaded a
 * file.
 */
const uploadSchema = new mongoose.Schema({
  /** UploadThing file key */
  key: {
    type: String,
    required: true,
    unique: true,
  },
  url: {
    type: String,
    required: true,
  },
  /** Clerk user id */
  owner: {
    type: String,
    required: true,
  },
  /** Null until the photo is posted */
  thread: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Thread",
    default: null,
    index: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

/** @brief Model for the `uploads` collection. */
const Upload = defineModel("Upload", uploadSchema);

export default Upload;
