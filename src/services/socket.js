import { io } from "socket.io-client";
import { getToken } from "./authService.js";

let socket;

export function getSocket() {
  if (!socket) {
    const alamat = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/api\/?$/, "");
    socket = io(alamat, {
      auth: (cb) => cb({ token: getToken() }),
      reconnectionDelay: 1000,
      reconnectionDelayMax: 30000,
    });
  }
  return socket;
}

export function putusSocket() {
  socket?.disconnect();
  socket = undefined;
}
