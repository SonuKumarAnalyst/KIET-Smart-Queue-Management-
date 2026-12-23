import { io } from "socket.io-client";

export const socket = io(import.meta.env.VITE_API_URL.replace("/api", ""), {
  withCredentials: true,
  transports: ["websocket"],
  auth: (cb) => {
    cb({
      token: localStorage.getItem("token") || null,
      guestToken: localStorage.getItem("guestToken") || null,
    });
  },
});

export const reconnectSocket = () => {
  if (socket.connected) {
    socket.disconnect();
  }
  socket.connect();
};
