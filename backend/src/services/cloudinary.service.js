import { v2 as cloudinary } from "cloudinary";
import { ApiError } from "../utils/ApiError.js";
import { str } from "../utils/validate.js";

const UPLOADS = {
  video: { dir: "videos", resource: "video" },
  note: { dir: "notes", resource: "auto" },
  assignment: { dir: "assignments", resource: "auto" },
  submission: { dir: "submissions", resource: "auto", perUser: true },
};

const folderFor = (kind, communityId, userId) =>
  `edumathesis/${communityId}/${UPLOADS[kind].dir}${UPLOADS[kind].perUser ? `/${userId}` : ""}`;

export const getCloudinarySignatureService = (user, communityId, kind) => {
  if (!UPLOADS[kind]) throw new ApiError(400, "Invalid upload kind");

  const {
    CLOUDINARY_CLOUD_NAME: cloud,
    CLOUDINARY_API_KEY: apiKey,
    CLOUDINARY_API_SECRET: secret,
  } = process.env;
  if (!cloud || !apiKey || !secret) {
    throw new ApiError(500, "Cloudinary is not configured on the server");
  }

  const timestamp = Math.round(Date.now() / 1000);
  const folder = folderFor(kind, communityId, user.id);
  const signature = cloudinary.utils.api_sign_request({ folder, timestamp }, secret);

  return {
    cloudName: cloud,
    apiKey,
    timestamp,
    folder,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloud}/${UPLOADS[kind].resource}/upload`,
  };
};

export const cloudUrl = (v, label, kind, communityId, userId) => {
  if (!UPLOADS[kind]) throw new ApiError(400, "Invalid upload kind");

  const url = str(v, label, { max: 600 });
  const prefix = `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/`;
  if (!url.startsWith(prefix) || !url.includes(`/${folderFor(kind, communityId, userId)}/`)) {
    throw new ApiError(400, `${label} must be a file uploaded to this community`);
  }

  return url;
};
