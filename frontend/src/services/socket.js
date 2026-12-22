import { io } from 'socket.io-client';
import { getAuthToken } from './api';

const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
let socket = null;

export const initSocket = () => {
  const token = getAuthToken();
  const tokenHeader = token ? `Bearer ${token}` : '';

  if (socket) {
    // If the token changed (e.g. user logged out or switched account in this browser)
    if (socket.auth?.token !== tokenHeader) {
      socket.disconnect();
      socket = null;
    } else {
      if (socket.disconnected) {
        socket.connect();
      }
      return socket;
    }
  }

  socket = io(SOCKET_URL, {
    auth: {
      token: tokenHeader
    },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000
  });

  socket.on('connect', () => {
    // Socket connected
  });

  socket.on('connect_error', (err) => {
    console.warn('[Socket] Connection error:', err.message);
  });

  return socket;
};

export const getSocket = () => {
  if (!socket) {
    return initSocket();
  }
  const token = getAuthToken();
  const tokenHeader = token ? `Bearer ${token}` : '';
  if (socket.auth?.token !== tokenHeader) {
    return initSocket();
  }
  if (socket.disconnected) {
    socket.connect();
  }
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
