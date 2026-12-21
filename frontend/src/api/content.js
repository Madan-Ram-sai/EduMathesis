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
export const deleteCommunityVideo = (communityId, videoId) =>
  http.delete(`/communities/${communityId}/videos/${videoId}`).then(data);
export const getNoteUploadSignature = (communityId) =>
  http.post(`/communities/${communityId}/notes/signature`).then(data);
export const createCommunityNote = (communityId, body) =>
  http.post(`/communities/${communityId}/notes`, body).then(data);
export const listCommunityLessons = (communityId) =>
  http.get(`/communities/${communityId}/lessons`).then(data);
export const createCommunityLesson = (communityId, body) =>
  http.post(`/communities/${communityId}/lessons`, body).then(data);
export const deleteContent = (id) => http.delete(`/content/${id}`).then(data);

export const listCommunityAssignments = (communityId, params = {}) =>
  http.get(`/communities/${communityId}/assignments`, { params }).then(data);
export const getAssignmentUploadSignature = (communityId) =>
  http.post(`/communities/${communityId}/assignments/signature`).then(data);
export const createCommunityAssignment = (communityId, body) =>
  http.post(`/communities/${communityId}/assignments`, body).then(data);
export const getSubmissionUploadSignature = (communityId) =>
  http.post(`/communities/${communityId}/submissions/signature`).then(data);
export const submitAssignment = (assignmentId, body) =>
  http.post(`/assignments/${assignmentId}/submissions`, body).then(data);
export const listAssignmentSubmissions = (assignmentId, params = {}) =>
  http.get(`/assignments/${assignmentId}/submissions`, { params }).then(data);
export const gradeAssignmentSubmission = (submissionId, body) =>
  http.patch(`/submissions/${submissionId}/grade`, body).then(data);

export const uploadFileToCloudinary = (file, signature, onProgress) =>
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
    request.onerror = () => reject(new Error("File upload failed. Check your connection and try again."));
    request.onload = () => {
      let result;
      try {
        result = JSON.parse(request.responseText);
      } catch {
        reject(new Error("The upload service returned an invalid response."));
        return;
      }

      if (request.status < 200 || request.status >= 300) {
        reject(new Error(result.error?.message || "File upload failed."));
        return;
      }
      if (!result.secure_url) {
        reject(new Error("The upload service did not return a file URL."));
        return;
      }
      resolve(result);
    };
    request.send(form);
  });

export const uploadVideoToCloudinary = uploadFileToCloudinary;
