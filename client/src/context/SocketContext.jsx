import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext();

export function SocketProvider({ children }) {
  const { token } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState({});
  const [typingUsers, setTypingUsers] = useState({});

  useEffect(() => {
    if (!token) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
        setConnected(false);
      }
      return;
    }

    const newSocket = io('http://localhost:3001', {
      auth: { token }
    });

    newSocket.on('connect', () => {
      console.log('Socket connected');
      setConnected(true);
    });

    newSocket.on('disconnect', () => {
      console.log('Socket disconnected');
      setConnected(false);
    });

    newSocket.on('user:status', ({ userId, status }) => {
      setOnlineUsers(prev => ({ ...prev, [userId]: status }));
    });

    newSocket.on('chat:typing', ({ chatId, userId, isTyping, username }) => {
      setTypingUsers(prev => ({
        ...prev,
        [chatId]: isTyping ? { userId, username } : null
      }));
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [token]);

  const joinChat = (chatId) => {
    if (socket) socket.emit('chat:join', chatId);
  };

  const leaveChat = (chatId) => {
    if (socket) socket.emit('chat:leave', chatId);
  };

  const sendMessage = (data) => {
    if (socket) socket.emit('message:send', data);
  };

  const sendTyping = (chatId, isTyping) => {
    if (socket) socket.emit('chat:typing', { chatId, isTyping });
  };

  const markRead = (chatId) => {
    if (socket) socket.emit('message:read', { chatId });
  };

  const deleteMessage = (messageId, chatId) => {
    if (socket) socket.emit('message:delete', { messageId, chatId });
  };

  const sendFriendRequest = (receiverId) => {
    if (socket) socket.emit('friend:request', { receiverId });
  };

  const acceptFriendRequest = (senderId) => {
    if (socket) socket.emit('friend:accept', { senderId });
  };

  const rejectFriendRequest = (senderId) => {
    if (socket) socket.emit('friend:reject', { senderId });
  };

  const searchGifs = (query) => {
    if (socket) socket.emit('bot:gif_search', { query });
  };

  const sendVoiceCommand = (text) => {
    if (socket) socket.emit('bot:voice_command', { text });
  };

  return (
    <SocketContext.Provider value={{
      socket, connected, onlineUsers, typingUsers,
      joinChat, leaveChat, sendMessage, sendTyping,
      markRead, deleteMessage,
      sendFriendRequest, acceptFriendRequest, rejectFriendRequest,
      searchGifs, sendVoiceCommand
    }}>
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);
