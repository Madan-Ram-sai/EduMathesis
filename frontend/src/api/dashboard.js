import http from "./http";

const data = (response) => response.data.data;

// One call that returns everything the home page needs. The shape depends on the user's role.
export const getDashboard = () => http.get("/dashboard").then(data);
