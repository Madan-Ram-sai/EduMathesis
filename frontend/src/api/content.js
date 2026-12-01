import http from "./http";

const data = (response) => response.data.data;

export const listCommunityFeed = (communityId, params = {}) =>
  http.get(`/communities/${communityId}/feed`, { params }).then(data);
export const getContent = (id) => http.get(`/content/${id}`).then(data);
export const createCommunityPost = (communityId, body) =>
  http.post(`/communities/${communityId}/posts`, body).then(data);
export const getVideoUploadSignature = (communityId) =>
  http.post(`/communities/${communityId}/videos/signature`).then(data);
export const createCommunityVideo = (communityId, body) =>
  http.post(`/communities/${communityId}/videos`, body).then(data);
export const deleteContent = (id) => http.delete(`/content/${id}`).then(data);

export const uploadVideoToCloudinary = (file, signature, onProgress) =>
  new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("file", file);
    form.append("api_key", signature.apiKey);
    form.append("timestamp", signature.timestamp);
    form.append("folder", signature.folder);
    form.append("signature", signature.signature);

    const request = new XMLHttpRequest();
    request.open("POST", signature.uploadUrl);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    request.onerror = () => reject(new Error("Video upload failed. Check your connection and try again."));
    request.onload = () => {
      let result;
      try {
        result = JSON.parse(request.responseText);
      } catch {
        reject(new Error("The video service returned an invalid response."));
        return;
      }

      if (request.status < 200 || request.status >= 300) {
        reject(new Error(result.error?.message || "Video upload failed."));
        return;
      }
      if (!result.secure_url) {
        reject(new Error("The video service did not return a video URL."));
        return;
      }
      resolve(result);
    };
    request.send(form);
  });
