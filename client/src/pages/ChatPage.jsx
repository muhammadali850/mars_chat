import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import axios from 'axios';

const EMOJIS = ['😀','😃','😄','😁','😅','😂','🤣','😊','😇','🙂','😉','😌','😍','🥰','😘','😗','😋','😛','😜','🤪','😝','🤑','🤗','🤩','😎','🤓','🧐','😕','😟','🙁','😮','😯','😲','😳','🥺','😢','😭','😤','😡','🤬','😈','👿','💀','☠️','💩','🤡','👹','👺','👻','👽','👾','🤖','🎃','😺','😸','😹','😻','😼','😽','🙀','😿','😾','👋','🤚','🖐','✋','🖖','👌','🤌','🤏','✌️','🤞','🤟','🤘','🤙','👈','👉','👆','🖕','👇','☝️','👍','👎','✊','👊','🤛','🤜','👏','🙌','👐','🤲','🤝','🙏','✍️','💅','🤳','💪','🦵','🦶','👂','🦻','👃','🧠','🦷','🦴','👀','👁','👅','👄','💋','❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💔','❣️','💕','💞','💓','💗','💖','💘','💝','💟','♥️','💌','💧','💤','🔥','✨','🌟','⭐','🌙','☀️','🌈','☁️','⚡','🌊','🌈','❄️','🔥','💥','🎉','🎊','🎈','🎁','🎀','🪄','🎭','🎨','🎯','🎲','♟️','🎮','🕹️','🎧','🎤','🎵','🎶','🎸','🎺','🎻','🥁','🎷','🎼','🎬','📸','📷','📹','🎥','📽️','☎️','📞','📟','📠','💻','🖥️','🖨️','⌨️','🖱️','🖲️','📀','💿','📼','🔋','🔌','💡','🔦','🕯️','🗑️','🛢️','💸','💵','💴','💶','💷','💰','💳','💎','⚖️','🪜','🧰','🔧','🔨','⚒️','🛠️','⛏️','🔩','⚙️','🪤','🧱','💉','💊','🩸','🩹','🩺','🚑','🚒','🚓','🚔','🚨','🚁','✈️','🚀','🛸','🌍','🌎','🌏','🗺️','🧭','🏔️','⛰️','🌋','🗻','🏕️','🏖️','🏜️','🏝️','🏞️','🏟️','🏛️','🏗️','🧱','🏘️','🏚️','🏠','🏡','🏢','🏣','🏤','🏥','🏦','🏨','🏩','🏪','🏫','🏬','🏭','🏯','🏰','💒','🗼','🗽','⛪','🕌','🛕','🕍','⛩️','🕋','⛲','⛺','🌁','🌃','🏙️','🌄','🌅','🌆','🌇','🌉','🎠','🎡','🎢','🚂','🚃','🚄','🚅','🚆','🚇','🚈','🚉','🚊','🚝','🚞','🚋','🚌','🚍','🚎','🚐','🚑','🚒','🚓','🚔','🚕','🚖','🚗','🚘','🚙','🚚','🚛','🚜','🏎️','🏍️','🛵','🛴','🚲','🛹','🛼','🚏','🛣️','🛤️','⛽','🛳️','⛴️','🛥️','🚢','🚁','🛩️','✈️','🛫','🛬','🪂','💺','🚀','🛸','🛰️','🚤','⛵','🛶','🚣','🏊','🏄','🛀','🧘','🤸','🤼','🤽','🤾','🤺','⛷️','🏂','🏄','🚣','🏊','🤿','🎣','🤿','🥊','🥋','🎽','🛷','⛸️','🥌','🎿','⛷️','🏂','🪂','🏋️','🤼','🤸','🤺','⛹️','🤾','🏌️','🏇','🧘','🏄','🏊','🤽','🚣','🏋️','🚴','🚵','🤸','🤼','🤽','🤾','🤺','⛹️','🤸','🤼','🤽'];

export default function ChatPage() {
  const { user, token, API_URL, logout, updateUser } = useAuth();
  const { socket, connected, onlineUsers, typingUsers,
    joinChat, leaveChat, sendMessage, sendTyping,
    markRead, deleteMessage,
    sendFriendRequest, acceptFriendRequest, rejectFriendRequest,
    searchGifs, sendVoiceCommand } = useSocket();
  const navigate = useNavigate();

  // State
  const [chats, setChats] = useState([]);
  const [activeChat, setActiveChat] = useState(null);
  const [messages, setMessages] = useState({});
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showEmojis, setShowEmojis] = useState(false);
  const [showGifs, setShowGifs] = useState(false);
  const [gifResults, setGifResults] = useState([]);
  const [gifSearch, setGifSearch] = useState('');
  const [showBot, setShowBot] = useState(false);
  const [botMessages, setBotMessages] = useState([
    { text: '👋 Hello! I\'m Mars Bot. Try commands: gif, meme, theme, help', isBot: true }
  ]);
  const [botInput, setBotInput] = useState('');
  const [showFriendRequests, setShowFriendRequests] = useState(false);
  const [friendRequests, setFriendRequests] = useState([]);
  const [friendRequestCount, setFriendRequestCount] = useState(0);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [groupPassword, setGroupPassword] = useState('');
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [users, setUsers] = useState([]);
  const [sidebarTab, setSidebarTab] = useState('chats');
  const [unlockedChats, setUnlockedChats] = useState(new Set());
  const [recording, setRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState(null);
  
  // Password dialog
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [pendingPasswordChat, setPendingPasswordChat] = useState(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);

  // Password settings
  const [showPasswordSettings, setShowPasswordSettings] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [passwordSettingsLoading, setPasswordSettingsLoading] = useState(false);
  const [passwordSettingsMsg, setPasswordSettingsMsg] = useState('');

  // Discover password-protected chats
  const [discoverChats, setDiscoverChats] = useState([]);
  const [showDiscover, setShowDiscover] = useState(false);
  const [discoverLoading, setDiscoverLoading] = useState(false);

  // Delete message confirmation
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const emojiRef = useRef(null);
  const gifRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const streamRef = useRef(null);

  // Load chats
  const loadChats = useCallback(async () => {
    try {
      const res = await axios.get(`${API_URL}/chats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setChats(res.data);
    } catch (err) {
      console.error('Failed to load chats:', err);
    }
  }, [API_URL, token]);

  // Load users
  const loadUsers = useCallback(async () => {
    try {
      const res = await axios.get(`${API_URL}/users`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUsers(res.data);
    } catch (err) {
      console.error('Failed to load users:', err);
    }
  }, [API_URL, token]);

  // Load friend requests
  const loadFriendRequests = useCallback(async () => {
    try {
      const res = await axios.get(`${API_URL}/users/friends/requests`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setFriendRequests(res.data);
      setFriendRequestCount(res.data.length);
    } catch (err) {
      console.error('Failed to load friend requests:', err);
    }
  }, [API_URL, token]);

  // Load messages for a chat
  const loadMessages = useCallback(async (chatId) => {
    setMessagesLoading(true);
    try {
      const res = await axios.get(`${API_URL}/messages/${chatId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMessages(prev => ({ ...prev, [chatId]: res.data }));
    } catch (err) {
      console.error('Failed to load messages:', err);
    } finally {
      setMessagesLoading(false);
    }
  }, [API_URL, token]);

  useEffect(() => {
    if (user) {
      loadChats();
      loadUsers();
      loadFriendRequests();
    }
  }, [user, loadChats, loadUsers, loadFriendRequests]);

  // Socket listeners
  useEffect(() => {
    if (!socket) return;

    socket.on('message:new', (message) => {
      setMessages(prev => {
        const chatMessages = prev[message.chat_id] || [];
        return { ...prev, [message.chat_id]: [...chatMessages, message] };
      });
      loadChats();
      // Scroll to bottom
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    });

    socket.on('message:deleted', ({ messageId, chatId }) => {
      setMessages(prev => ({
        ...prev,
        [chatId]: (prev[chatId] || []).filter(m => m.id !== messageId)
      }));
    });

    socket.on('friend:request_received', () => {
      loadFriendRequests();
    });

    socket.on('friend:accepted', () => {
      loadChats();
      loadUsers();
    });

    socket.on('friend:request_updated', () => {
      loadFriendRequests();
    });

    socket.on('bot:gif_results', ({ gifs }) => {
      setGifResults(gifs);
    });

    socket.on('bot:command_result', (result) => {
      setBotMessages(prev => [...prev, { text: result.response, isBot: true }]);
    });

    return () => {
      socket.off('message:new');
      socket.off('message:deleted');
      socket.off('friend:request_received');
      socket.off('friend:accepted');
      socket.off('friend:request_updated');
      socket.off('bot:gif_results');
      socket.off('bot:command_result');
    };
  }, [socket, loadChats, loadFriendRequests, loadUsers]);

  // Join active chat room
  useEffect(() => {
    if (activeChat) {
      joinChat(activeChat.id);
      loadMessages(activeChat.id);
      markRead(activeChat.id);
      return () => leaveChat(activeChat.id);
    }
  }, [activeChat, joinChat, leaveChat, loadMessages, markRead]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeChat]);

  // Close emoji/GIF pickers on click outside
  useEffect(() => {
    const handleClick = (e) => {
      if (emojiRef.current && !emojiRef.current.contains(e.target)) setShowEmojis(false);
      if (gifRef.current && !gifRef.current.contains(e.target)) setShowGifs(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (mediaRecorder && mediaRecorder.state === 'recording') {
        mediaRecorder.stop();
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }
    };
  }, [mediaRecorder]);

  const handleSelectChat = (chat) => {
    // If chat has password and we haven't unlocked it yet, show password dialog
    if (chat.has_password && !unlockedChats.has(chat.id)) {
      setPendingPasswordChat(chat);
      setPasswordInput('');
      setPasswordError('');
      setShowPasswordDialog(true);
      return;
    }
    setActiveChat(chat);
    setShowEmojis(false);
    setShowGifs(false);
  };

  // Verify password and join chat
  const handleVerifyPassword = async () => {
    if (!passwordInput.trim() || !pendingPasswordChat) return;
    setPasswordLoading(true);
    setPasswordError('');
    try {
      const res = await axios.post(`${API_URL}/chats/${pendingPasswordChat.id}/verify-password`, {
        password: passwordInput
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUnlockedChats(prev => new Set([...prev, pendingPasswordChat.id]));
      setActiveChat(res.data.chat);
      setShowPasswordDialog(false);
      setPendingPasswordChat(null);
      setPasswordInput('');
      loadChats();
    } catch (err) {
      setPasswordError(err.response?.data?.error || 'Incorrect password');
    } finally {
      setPasswordLoading(false);
    }
  };

  // Set chat password
  const handleSetPassword = async () => {
    if (!newPassword.trim() || newPassword.length < 4 || !activeChat) return;
    setPasswordSettingsLoading(true);
    setPasswordSettingsMsg('');
    try {
      await axios.put(`${API_URL}/chats/${activeChat.id}/password`, {
        password: newPassword
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPasswordSettingsMsg('✅ Password set successfully!');
      setNewPassword('');
      loadChats();
    } catch (err) {
      setPasswordSettingsMsg('❌ ' + (err.response?.data?.error || 'Failed to set password'));
    } finally {
      setPasswordSettingsLoading(false);
    }
  };

  // Remove chat password
  const handleRemovePassword = async () => {
    if (!activeChat) return;
    setPasswordSettingsLoading(true);
    setPasswordSettingsMsg('');
    try {
      await axios.delete(`${API_URL}/chats/${activeChat.id}/password`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPasswordSettingsMsg('✅ Password removed!');
      loadChats();
    } catch (err) {
      setPasswordSettingsMsg('❌ ' + (err.response?.data?.error || 'Failed to remove password'));
    } finally {
      setPasswordSettingsLoading(false);
    }
  };

  // Load discoverable password-protected chats
  const loadDiscoverChats = async () => {
    setDiscoverLoading(true);
    try {
      const res = await axios.get(`${API_URL}/chats/protected/discover`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setDiscoverChats(res.data);
    } catch (err) {
      console.error('Failed to load discover chats:', err);
    } finally {
      setDiscoverLoading(false);
    }
  };

  const handleSendMessage = () => {
    if (!messageText.trim() || !activeChat) return;
    sendMessage({
      chatId: activeChat.id,
      content: messageText,
      type: 'text'
    });
    setMessageText('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
    // Typing indicator
    if (activeChat) {
      sendTyping(activeChat.id, true);
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        if (activeChat) sendTyping(activeChat.id, false);
      }, 2000);
    }
  };

  const handleEmojiClick = (emoji) => {
    setMessageText(prev => prev + emoji);
    setShowEmojis(false);
  };

  const handleGifSelect = (gif) => {
    if (!activeChat) return;
    sendMessage({
      chatId: activeChat.id,
      content: gif.url,
      type: 'gif'
    });
    setShowGifs(false);
  };

  const handleGifSearch = (query) => {
    setGifSearch(query);
    if (query.trim()) {
      searchGifs(query);
    }
  };

  // User search
  const handleSearch = async (query) => {
    setSearchQuery(query);
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }
    try {
      const res = await axios.get(`${API_URL}/users/search?q=${query}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSearchResults(res.data);
    } catch (err) {
      console.error('Search failed:', err);
    }
  };

  // Start private chat
  const handleStartChat = async (userId) => {
    try {
      const res = await axios.post(`${API_URL}/chats/private`, { userId }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      loadChats();
      setActiveChat(res.data);
      setSearchQuery('');
      setSearchResults([]);
    } catch (err) {
      console.error('Failed to create chat:', err);
    }
  };

  // Send friend request
  const handleSendFriendRequest = (receiverId) => {
    sendFriendRequest(receiverId);
  };

  // Handle friend request actions
  const handleAcceptRequest = (senderId) => {
    acceptFriendRequest(senderId);
    setFriendRequests(prev => prev.filter(r => r.sender_id !== senderId));
    setFriendRequestCount(prev => Math.max(0, prev - 1));
  };

  const handleRejectRequest = (senderId) => {
    rejectFriendRequest(senderId);
    setFriendRequests(prev => prev.filter(r => r.sender_id !== senderId));
    setFriendRequestCount(prev => Math.max(0, prev - 1));
  };

  // Create group chat
  const handleCreateGroup = async () => {
    if (!groupName.trim() || selectedMembers.length === 0) return;
    try {
      const res = await axios.post(`${API_URL}/chats/group`, {
        name: groupName,
        description: groupDesc,
        members: selectedMembers,
        password: groupPassword || undefined
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      loadChats();
      setActiveChat(res.data);
      setShowCreateGroup(false);
      setGroupName('');
      setGroupDesc('');
      setGroupPassword('');
      setSelectedMembers([]);
    } catch (err) {
      console.error('Failed to create group:', err);
    }
  };

  const toggleMemberSelection = (userId) => {
    setSelectedMembers(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  // Voice recording
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      const chunks = [];

      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const formData = new FormData();
        formData.append('file', blob, `voice-${Date.now()}.webm`);
        formData.append('type', 'voice');

        if (activeChat) {
          axios.post(`${API_URL}/upload/file`, formData, {
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
          }).then(res => {
            sendMessage({
              chatId: activeChat.id,
              content: '🎤 Voice message',
              type: 'voice',
              fileUrl: res.data.url,
              fileSize: res.data.size
            });
          }).catch(err => console.error('Voice upload failed:', err));
        }

        stream.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      };

      recorder.start();
      setMediaRecorder(recorder);
      setRecording(true);

      // Auto-stop after 30 seconds
      setTimeout(() => {
        if (recorder.state === 'recording') {
          recorder.stop();
          setRecording(false);
        }
      }, 30000);
    } catch (err) {
      console.error('Recording failed:', err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      mediaRecorder.stop();
      setRecording(false);
    }
  };

  // Handle delete message
  const handleDeleteClick = (msg) => {
    setDeleteTarget(msg);
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = () => {
    if (deleteTarget && activeChat) {
      deleteMessage(deleteTarget.id, activeChat.id);
    }
    setShowDeleteConfirm(false);
    setDeleteTarget(null);
  };

  const handleCancelDelete = () => {
    setShowDeleteConfirm(false);
    setDeleteTarget(null);
  };

  // Bot
  const handleBotSend = () => {
    if (!botInput.trim()) return;
    setBotMessages(prev => [...prev, { text: botInput, isBot: false }]);
    sendVoiceCommand(botInput);
    setBotInput('');
  };

  // File upload
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file || !activeChat) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', file.type.startsWith('image') ? 'gif' : 'file');

    axios.post(`${API_URL}/upload/file`, formData, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
    }).then(res => {
      sendMessage({
        chatId: activeChat.id,
        content: file.name,
        type: 'image',
        fileUrl: res.data.url
      });
    }).catch(err => console.error('Upload failed:', err));
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const hours = d.getHours().toString().padStart(2, '0');
    const mins = d.getMinutes().toString().padStart(2, '0');
    return `${hours}:${mins}`;
  };

  const initials = (firstName, lastName) => {
    return ((firstName?.[0] || '') + (lastName?.[0] || '')).toUpperCase();
  };

  const activeMessages = activeChat ? (messages[activeChat.id] || []) : [];
  const typingInfo = activeChat ? typingUsers[activeChat.id] : null;

  return (
    <div className="chat-layout">
      {/* Sidebar */}
      <div className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <div className="sidebar-brand-icon">
              <i className="fas fa-rocket"></i>
            </div>
            <div className="sidebar-brand-text">
              <h2>Mars Chat</h2>
              <span>{connected ? '🟢 Online' : '🔴 Offline'}</span>
            </div>
          </div>
          <div className="sidebar-actions">
            <button className="icon-btn" onClick={() => navigate('/premium')} title="Premium">
              <i className="fas fa-crown"></i>
              {user?.premium_type !== 'free' && <span className="badge" style={{ background: 'var(--secondary)' }}><i className="fas fa-star" style={{ fontSize: '8px' }}></i></span>}
            </button>
            <button className="icon-btn" onClick={() => navigate('/profile')} title="Profile">
              <i className="fas fa-user"></i>
            </button>
            <button className="icon-btn" onClick={async () => {
              const newTheme = user?.theme === 'dark' ? 'light' : 'dark';
              try {
                await axios.put(`${API_URL}/users/profile`, { theme: newTheme }, {
                  headers: { Authorization: `Bearer ${token}` }
                });
                updateUser({ theme: newTheme });
              } catch (err) {}
            }} title="Toggle theme">
              <i className={`fas ${user?.theme === 'dark' ? 'fa-sun' : 'fa-moon'}`}></i>
            </button>
          </div>
        </div>

        <div className="sidebar-search">
          <div className="search-box">
            <i className="fas fa-search"></i>
            <input
              type="text"
              placeholder="Search users..."
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="sidebar-tabs">
          <button
            className={`tab-btn ${sidebarTab === 'chats' ? 'active' : ''}`}
            onClick={() => setSidebarTab('chats')}
          >
            <i className="fas fa-comment"></i> Chats
          </button>
          <button
            className={`tab-btn ${sidebarTab === 'contacts' ? 'active' : ''}`}
            onClick={() => { setSidebarTab('contacts'); loadUsers(); }}
          >
            <i className="fas fa-users"></i> People
          </button>
          <button
            className={`tab-btn ${sidebarTab === 'requests' ? 'active' : ''}`}
            onClick={() => setSidebarTab('requests')}
            style={{ position: 'relative' }}
          >
            <i className="fas fa-user-plus"></i>
            {friendRequestCount > 0 && <span className="badge" style={{ position: 'absolute', top: 2, right: 4, width: 16, height: 16, fontSize: 9 }}>{friendRequestCount}</span>}
          </button>
        </div>

        <div className="chat-list">
          {sidebarTab === 'chats' && (
            <>
              {searchQuery ? (
                searchResults.map(u => (
                  <div key={u.id} className="chat-item" onClick={() => handleStartChat(u.id)}>
                    <div className="chat-avatar">
                      {u.avatar ? <img src={`http://localhost:3001${u.avatar}`} alt="" /> : initials(u.first_name, u.last_name)}
                      <span className={`status-dot ${onlineUsers[u.id] === 'online' ? 'online' : 'offline'}`}></span>
                    </div>
                    <div className="chat-item-info">
                      <div className="chat-item-header">
                        <span className="chat-item-name">{u.first_name} {u.last_name}</span>
                      </div>
                      <span className="chat-item-msg">@{u.username}</span>
                    </div>
                    <button className="icon-btn" onClick={(e) => { e.stopPropagation(); handleSendFriendRequest(u.id); }} title="Add friend">
                      <i className="fas fa-user-plus"></i>
                    </button>
                  </div>
                ))
              ) : (
                chats.map(chat => (
                  <div
                    key={chat.id}
                    className={`chat-item ${activeChat?.id === chat.id ? 'active' : ''}`}
                    onClick={() => handleSelectChat(chat)}
                  >
                    <div className="chat-avatar">
                      {chat.displayAvatar ? (
                        <img src={`http://localhost:3001${chat.displayAvatar}`} alt="" />
                      ) : chat.type === 'group' ? (
                        <i className="fas fa-users"></i>
                      ) : (
                        initials(chat.displayName?.split(' ')[0], chat.displayName?.split(' ')[1])
                      )}
                      {chat.type !== 'group' && (
                        <span className={`status-dot ${chat.displayStatus === 'online' ? 'online' : 'offline'}`}></span>
                      )}
                    </div>
                    <div className="chat-item-info">
                      <div className="chat-item-header">
                        <span className="chat-item-name">
                          {chat.type === 'group' ? chat.name : chat.displayName}
                        </span>
                        <span className="chat-item-time">{chat.last_message_time ? formatTime(chat.last_message_time) : ''}</span>
                      </div>
                      <span className="chat-item-msg">
                        {chat.last_message || 'No messages yet'}
                      </span>
                    </div>
                    {chat.has_password && (
                      <span style={{ fontSize: '14px', opacity: 0.6 }} title="Password protected">
                        🔒
                      </span>
                    )}
                  </div>
                ))
              )}
            </>
          )}

          {sidebarTab === 'contacts' && (
            <>
              <div style={{ padding: '8px 16px', display: 'flex', gap: '8px' }}>
                <button className="btn btn-primary btn-sm btn-block" onClick={() => setShowCreateGroup(true)} style={{ flex: 1 }}>
                  <i className="fas fa-plus"></i> New Group
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => { loadDiscoverChats(); setShowDiscover(true); }} title="Discover protected groups">
                  <i className="fas fa-search"></i> 🔒
                </button>
              </div>
              {users.map(u => (
                <div key={u.id} className="chat-item" onClick={() => handleStartChat(u.id)}>
                  <div className="chat-avatar">
                    {u.avatar ? <img src={`http://localhost:3001${u.avatar}`} alt="" /> : initials(u.first_name, u.last_name)}
                    <span className={`status-dot ${onlineUsers[u.id] === 'online' ? 'online' : 'offline'}`}></span>
                  </div>
                  <div className="chat-item-info">
                    <div className="chat-item-header">
                      <span className="chat-item-name">{u.first_name} {u.last_name}</span>
                    </div>
                    <span className="chat-item-msg">{u.email}</span>
                  </div>
                </div>
              ))}
            </>
          )}

          {sidebarTab === 'requests' && (
            <>
              {friendRequests.length === 0 ? (
                <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-tertiary)' }}>
                  <i className="fas fa-user-check" style={{ fontSize: '40px', marginBottom: '12px', display: 'block' }}></i>
                  <p>No pending friend requests</p>
                </div>
              ) : (
                friendRequests.map(req => (
                  <div key={req.id} className="friend-request-item" style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px' }}>
                    <div className="chat-avatar" style={{ width: '40px', height: '40px', fontSize: '14px' }}>
                      {req.avatar ? <img src={`http://localhost:3001${req.avatar}`} alt="" /> : initials(req.first_name, req.last_name)}
                    </div>
                    <div className="friend-request-info" style={{ flex: 1 }}>
                      <div className="friend-request-name" style={{ fontSize: '14px', fontWeight: 600 }}>{req.first_name} {req.last_name}</div>
                      <span style={{ fontSize: '12px', color: 'var(--text-tertiary)' }}>@{req.username}</span>
                    </div>
                    <div className="friend-request-actions" style={{ display: 'flex', gap: '6px' }}>
                      <button className="btn btn-success btn-sm" onClick={() => handleAcceptRequest(req.sender_id)}>
                        <i className="fas fa-check"></i>
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleRejectRequest(req.sender_id)}>
                        <i className="fas fa-times"></i>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </>
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div className="chat-area">
        {!activeChat ? (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '16px', color: 'var(--text-tertiary)' }}>
            <div style={{ fontSize: '80px', opacity: 0.3 }}>
              <i className="fas fa-rocket"></i>
            </div>
            <h2 style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text-primary)' }}>Welcome to Mars Chat</h2>
            <p>Select a chat or search for users to start messaging</p>
            {user?.premium_type !== 'free' && (
              <span style={{ padding: '4px 12px', borderRadius: '12px', background: 'var(--gradient-primary)', color: 'white', fontSize: '12px', fontWeight: 600 }}>
                <i className="fas fa-crown"></i> {user.premium_type.toUpperCase()} Member
              </span>
            )}
          </div>
        ) : (
          <>
            <div className="chat-header">
              <div className="chat-avatar" style={{ width: '44px', height: '44px', fontSize: '16px' }}>
                {activeChat.displayAvatar ? (
                  <img src={`http://localhost:3001${activeChat.displayAvatar}`} alt="" />
                ) : activeChat.type === 'group' ? (
                  <i className="fas fa-users"></i>
                ) : (
                  initials(activeChat.displayName?.split(' ')[0], activeChat.displayName?.split(' ')[1])
                )}
                {activeChat.type !== 'group' && (
                  <span className={`status-dot ${activeChat.displayStatus === 'online' ? 'online' : 'offline'}`}></span>
                )}
              </div>
              <div className="chat-header-info">
                <div className="chat-header-name">
                  {activeChat.type === 'group' ? activeChat.name : activeChat.displayName}
                  {activeChat.type !== 'group' && (
                    <span className={`chat-header-status ${activeChat.displayStatus === 'online' ? 'online' : ''}`} style={{ display: 'block', fontSize: '12px', marginTop: '2px' }}>
                      {activeChat.displayStatus === 'online' ? 'Online' : 'Offline'}
                    </span>
                  )}
                </div>
              </div>
              <div className="chat-header-actions">
                {activeChat.type === 'group' && (
                  <button className="icon-btn" onClick={() => { setShowPasswordSettings(true); setNewPassword(''); setPasswordSettingsMsg(''); }} title={activeChat.has_password ? 'Change password' : 'Set password'}>
                    <i className="fas fa-lock"></i>
                    {activeChat.has_password && <span className="badge" style={{ width: 8, height: 8, top: 6, right: 6 }}></span>}
                  </button>
                )}
                <button className="icon-btn" onClick={() => setShowBot(!showBot)} title="Bot">
                  <i className="fas fa-robot"></i>
                </button>
              </div>
            </div>

            <div className="messages-container" style={{ position: 'relative' }}>
              {messagesLoading && (
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px' }}>
                  <i className="fas fa-spinner fa-spin" style={{ fontSize: '24px', color: 'var(--text-tertiary)' }}></i>
                </div>
              )}
              {!messagesLoading && activeMessages.length === 0 && (
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-tertiary)', padding: '40px' }}>
                  <p>No messages yet. Start a conversation!</p>
                </div>
              )}
              {!messagesLoading && activeMessages.map((msg, idx) => (
                <div key={msg.id || idx} className={`message-wrapper ${msg.sender_id === user?.id ? 'sent' : 'received'}`}>
                  {msg.sender_id === user?.id && (
                    <div className="message-actions">
                      <button
                        className="message-delete-btn"
                        onClick={() => handleDeleteClick(msg)}
                        title="Delete message"
                      >
                        <i className="fas fa-trash-alt"></i>
                      </button>
                    </div>
                  )}
                  <div className="message-bubble">
                    {msg.type === 'text' && <span>{msg.content}</span>}
                    {msg.type === 'gif' && (
                      <img src={msg.content} alt="GIF" className="message-gif" style={{ maxWidth: '200px', borderRadius: '12px' }} />
                    )}
                    {msg.type === 'image' && msg.file_url && (
                      <img src={`http://localhost:3001${msg.file_url}`} alt="Image" className="message-image" style={{ maxWidth: '250px', borderRadius: '12px' }} />
                    )}
                    {msg.type === 'voice' && (
                      <div className="message-voice">
                        <button className="voice-play-btn" onClick={() => {
                          const audio = new Audio(`http://localhost:3001${msg.file_url}`);
                          audio.play();
                        }}>
                          <i className="fas fa-play"></i>
                        </button>
                        <div className="voice-waveform">
                          {[...Array(20)].map((_, i) => (
                            <div key={i} className="voice-bar" style={{ animationDelay: `${i * 0.05}s`, height: `${Math.random() * 20 + 10}px` }}></div>
                          ))}
                        </div>
                        <span className="voice-time">0:05</span>
                      </div>
                    )}
                    {msg.type === 'sticker' && msg.file_url && (
                      <img src={`http://localhost:3001${msg.file_url}`} alt="Sticker" style={{ width: '120px', borderRadius: '8px' }} />
                    )}
                    <div className="message-time">
                      {formatTime(msg.created_at)}
                      {msg.sender_id === user?.id && (
                        <i className="fas fa-check-double" style={{ fontSize: '10px' }}></i>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {typingInfo && typingInfo.userId !== user?.id && (
                <div className="message-wrapper received">
                  <div className="message-bubble" style={{ padding: '8px 16px', background: 'var(--bg-tertiary)' }}>
                    <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--text-tertiary)', animation: 'pulse 1s infinite' }}></span>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--text-tertiary)', animation: 'pulse 1s infinite 0.2s' }}></span>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--text-tertiary)', animation: 'pulse 1s infinite 0.4s' }}></span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="message-input-area" style={{ position: 'relative' }}>
              {showEmojis && (
                <div className="emoji-picker-container" ref={emojiRef}>
                  <div className="emoji-grid">
                    {EMOJIS.map((emoji, i) => (
                      <button key={i} className="emoji-item" onClick={() => handleEmojiClick(emoji)}>
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {showGifs && (
                <div className="gif-picker-container" ref={gifRef}>
                  <div className="gif-grid">
                    <input
                      type="text"
                      className="gif-search-input"
                      placeholder="Search GIFs..."
                      value={gifSearch}
                      onChange={(e) => handleGifSearch(e.target.value)}
                    />
                    {gifResults.length === 0 ? (
                      <p style={{ gridColumn: '1/-1', textAlign: 'center', color: 'var(--text-tertiary)', padding: '20px', fontSize: '13px' }}>
                        Search for GIFs above
                      </p>
                    ) : (
                      gifResults.map(gif => (
                        <div key={gif.id} className="gif-item" onClick={() => handleGifSelect(gif)}>
                          <img src={gif.url} alt={gif.title} />
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              <div className="message-input-wrapper">
                <div className="input-actions">
                  <button className="input-action-btn" onClick={() => { setShowEmojis(!showEmojis); setShowGifs(false); }} title="Emoji">
                    <i className="far fa-smile"></i>
                  </button>
                  <button className="input-action-btn" onClick={() => { setShowGifs(!showGifs); setShowEmojis(false); }} title="GIF">
                    <i className="fas fa-gift"></i>
                  </button>
                  <button className="input-action-btn" onClick={() => fileInputRef.current?.click()} title="Upload">
                    <i className="fas fa-paperclip"></i>
                  </button>
                  <input ref={fileInputRef} type="file" accept="image/*,video/*" onChange={handleFileUpload} style={{ display: 'none' }} />
                </div>
                <textarea
                  placeholder="Type a message..."
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={1}
                />
                <div className="input-actions">
                  {recording ? (
                    <button className="input-action-btn" onClick={stopRecording} title="Stop recording" style={{ color: 'var(--danger)' }}>
                      <i className="fas fa-stop"></i>
                    </button>
                  ) : (
                    <button className="input-action-btn" onClick={startRecording} title="Voice message">
                      <i className="fas fa-microphone"></i>
                    </button>
                  )}
                  <button
                    className="input-action-btn send-btn"
                    onClick={handleSendMessage}
                    disabled={!messageText.trim()}
                  >
                    <i className="fas fa-paper-plane"></i>
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Bot Panel */}
      {showBot && (
        <div className="bot-panel">
          <div className="bot-panel-header">
            <h3><i className="fas fa-robot"></i> Mars Bot</h3>
            <button className="icon-btn" onClick={() => setShowBot(false)} style={{ color: 'white' }}>
              <i className="fas fa-times"></i>
            </button>
          </div>
          <div className="bot-panel-body">
            {botMessages.map((msg, i) => (
              <div key={i} className={`bot-message ${msg.isBot ? 'bot' : 'user'}`}>
                {msg.text}
              </div>
            ))}
          </div>
          <div className="bot-input-area">
            <input
              type="text"
              placeholder="Type a command..."
              value={botInput}
              onChange={(e) => setBotInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleBotSend(); }}
            />
            <button className="btn btn-primary btn-sm" onClick={handleBotSend}>
              <i className="fas fa-paper-plane"></i>
            </button>
          </div>
        </div>
      )}

      {/* Delete Message Confirmation Dialog */}
      {showDeleteConfirm && (
        <div className="modal-overlay" onClick={handleCancelDelete}>
          <div className="modal-content" style={{ maxWidth: '380px', textAlign: 'center' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>
              <i className="fas fa-trash-alt" style={{ color: 'var(--danger)' }}></i>
            </div>
            <h2 className="modal-title" style={{ color: 'var(--danger)' }}>Delete Message?</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '24px', lineHeight: '1.5' }}>
              This message will be permanently deleted for everyone.
              This action cannot be undone.
            </p>
            {deleteTarget?.type === 'text' && (
              <div style={{
                padding: '12px 16px',
                background: 'var(--bg-tertiary)',
                borderRadius: 'var(--radius-md)',
                fontSize: '13px',
                color: 'var(--text-secondary)',
                marginBottom: '24px',
                textAlign: 'left',
                wordBreak: 'break-word',
                maxHeight: '80px',
                overflowY: 'auto'
              }}>
                "{deleteTarget.content}"
              </div>
            )}
            <div style={{ display: 'flex', gap: '12px' }}>
              <button className="btn btn-secondary" onClick={handleCancelDelete} style={{ flex: 1 }}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={handleConfirmDelete} style={{ flex: 1 }}>
                <i className="fas fa-trash-alt"></i> Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Password Dialog - Join protected chat */}
      {showPasswordDialog && pendingPasswordChat && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) { setShowPasswordDialog(false); setPendingPasswordChat(null); } }}>
          <div className="modal-content" style={{ maxWidth: '400px' }}>
            <h2 className="modal-title">🔒 Password Required</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '20px' }}>
              This group <strong>"{pendingPasswordChat.name}"</strong> is password protected.
              Enter the password to join.
            </p>
            <div className="form-group">
              <label>Group Password</label>
              <input
                type="password"
                placeholder="Enter group password..."
                value={passwordInput}
                onChange={(e) => { setPasswordInput(e.target.value); setPasswordError(''); }}
                onKeyDown={(e) => { if (e.key === 'Enter') handleVerifyPassword(); }}
                autoFocus
              />
            </div>
            {passwordError && (
              <div className="error-message" style={{ marginBottom: '12px' }}>
                <i className="fas fa-exclamation-circle"></i> {passwordError}
              </div>
            )}
            <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
              <button className="btn btn-secondary" onClick={() => { setShowPasswordDialog(false); setPendingPasswordChat(null); }} style={{ flex: 1 }}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={handleVerifyPassword}
                disabled={!passwordInput.trim() || passwordLoading}
                style={{ flex: 1 }}
              >
                {passwordLoading ? (
                  <><i className="fas fa-spinner fa-spin"></i> Verifying...</>
                ) : (
                  <><i className="fas fa-unlock"></i> Join Group</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Password Settings Modal */}
      {showPasswordSettings && activeChat && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) { setShowPasswordSettings(false); setNewPassword(''); setPasswordSettingsMsg(''); } }}>
          <div className="modal-content" style={{ maxWidth: '400px' }}>
            <h2 className="modal-title">🔒 Chat Password Settings</h2>
            
            {passwordSettingsMsg && (
              <div className={passwordSettingsMsg.includes('❌') ? 'error-message' : 'success-message'} style={{ marginBottom: '16px' }}>
                {passwordSettingsMsg}
              </div>
            )}

            <div className="form-group">
              <label>{activeChat.has_password ? 'Change Password' : 'Set New Password'}</label>
              <input
                type="password"
                placeholder="Enter new password (min 4 chars)..."
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
              <button className="btn btn-secondary" onClick={() => { setShowPasswordSettings(false); setNewPassword(''); setPasswordSettingsMsg(''); }} style={{ flex: 1 }}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={handleSetPassword}
                disabled={newPassword.trim().length < 4 || passwordSettingsLoading}
                style={{ flex: 1 }}
              >
                {passwordSettingsLoading ? (
                  <><i className="fas fa-spinner fa-spin"></i> Saving...</>
                ) : (
                  <><i className="fas fa-save"></i> {activeChat.has_password ? 'Change' : 'Set'} Password</>
                )}
              </button>
            </div>
            
            {activeChat.has_password && (
              <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
                <button
                  className="btn btn-danger btn-sm btn-block"
                  onClick={handleRemovePassword}
                  disabled={passwordSettingsLoading}
                >
                  <i className="fas fa-trash"></i> Remove Password
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Discover Password-Protected Groups Modal */}
      {showDiscover && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) { setShowDiscover(false); setDiscoverChats([]); } }}>
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <h2 className="modal-title">🔒 Discover Protected Groups</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginBottom: '16px' }}>
              Browse password-protected groups you haven't joined yet.
            </p>
            {discoverLoading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
                <i className="fas fa-spinner fa-spin" style={{ fontSize: '24px', color: 'var(--text-tertiary)' }}></i>
              </div>
            ) : discoverChats.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-tertiary)' }}>
                <i className="fas fa-lock" style={{ fontSize: '40px', marginBottom: '12px', display: 'block' }}></i>
                <p>No protected groups found</p>
              </div>
            ) : (
              <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                {discoverChats.map(chat => (
                  <div
                    key={chat.id}
                    className="chat-item"
                    onClick={() => {
                      setShowDiscover(false);
                      setDiscoverChats([]);
                      setPendingPasswordChat(chat);
                      setPasswordInput('');
                      setPasswordError('');
                      setShowPasswordDialog(true);
                    }}
                  >
                    <div className="chat-avatar" style={{ width: '44px', height: '44px', fontSize: '14px' }}>
                      <i className="fas fa-lock"></i>
                    </div>
                    <div className="chat-item-info">
                      <div className="chat-item-header">
                        <span className="chat-item-name">{chat.name}</span>
                      </div>
                      <span className="chat-item-msg">
                        {chat.description || 'Protected group'} · by {chat.creatorName}
                      </span>
                    </div>
                    <span style={{ fontSize: '16px' }}>🔒</span>
                  </div>
                ))}
              </div>
            )}
            <div style={{ marginTop: '16px' }}>
              <button className="btn btn-secondary btn-block" onClick={() => { setShowDiscover(false); setDiscoverChats([]); }}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Group Modal */}
      {showCreateGroup && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowCreateGroup(false); }}>
          <div className="modal-content">
            <h2 className="modal-title"><i className="fas fa-users"></i> Create Group Chat</h2>
            <div className="form-group">
              <label>Group Name</label>
              <input
                type="text"
                placeholder="Enter group name..."
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Description (optional)</label>
              <input
                type="text"
                placeholder="Group description..."
                value={groupDesc}
                onChange={(e) => setGroupDesc(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Group Password (optional)</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="password"
                  placeholder="Set a password to protect this group..."
                  value={groupPassword}
                  onChange={(e) => setGroupPassword(e.target.value)}
                  style={{ flex: 1 }}
                />
                {groupPassword && (
                  <button
                    className="input-action-btn"
                    onClick={() => setGroupPassword('')}
                    style={{ fontSize: '14px' }}
                    title="Clear password"
                  >
                    <i className="fas fa-times"></i>
                  </button>
                )}
              </div>
              {groupPassword && (
                <span style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '4px', display: 'block' }}>
                  🔒 Members will need this password to join
                </span>
              )}
            </div>
            <div className="form-group">
              <label>Select Members ({selectedMembers.length} selected)</label>
              <div style={{ maxHeight: '180px', overflowY: 'auto' }}>
                {users.map(u => (
                  <label key={u.id} className="user-select-item">
                    <input
                      type="checkbox"
                      checked={selectedMembers.includes(u.id)}
                      onChange={() => toggleMemberSelection(u.id)}
                    />
                    <div className="chat-avatar" style={{ width: '36px', height: '36px', fontSize: '12px' }}>
                      {initials(u.first_name, u.last_name)}
                    </div>
                    <span style={{ fontSize: '14px' }}>{u.first_name} {u.last_name}</span>
                  </label>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
              <button className="btn btn-secondary" onClick={() => { setShowCreateGroup(false); setGroupPassword(''); }} style={{ flex: 1 }}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={handleCreateGroup}
                disabled={!groupName.trim() || selectedMembers.length === 0}
                style={{ flex: 1 }}
              >
                <i className="fas fa-plus"></i> {groupPassword ? '🔒 Create' : 'Create'} Group
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
