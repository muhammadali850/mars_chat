const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const dbInternal = require('./db_internal');

const DB_PATH = path.join(__dirname, 'mars_chat.db');
let db = null;

function saveDatabase() {
  try {
    const data = db.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  } catch (e) {
    console.error('Error saving database:', e.message);
  }
}

// Helper functions to mimic better-sqlite3 API
function run(sql, params = []) {
  db.run(sql, params);
  saveDatabase();
}

function get(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  let result = undefined;
  if (stmt.step()) {
    result = stmt.getAsObject();
  }
  stmt.free();
  return result;
}

function all(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const results = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();
  return results;
}

function insert(sql, params = []) {
  db.run(sql, params);
  const result = db.exec("SELECT last_insert_rowid() as id");
  const id = result[0].values[0][0];
  saveDatabase();
  return id;
}

// Get message with sender info
function getMessageWithSender(messageId) {
  const stmt = db.prepare(`
    SELECT m.*, u.first_name, u.last_name, u.avatar as sender_avatar, u.username
    FROM messages m
    JOIN users u ON m.sender_id = u.id
    WHERE m.id = ?
  `);
  stmt.bind([messageId]);
  let result = null;
  if (stmt.step()) {
    result = stmt.getAsObject();
  }
  stmt.free();
  return result;
}

// Initialize database tables
async function initDatabase() {
  const SQL = await initSqlJs();
  
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
    console.log('Database loaded from file');
  } else {
    db = new SQL.Database();
    console.log('New database created');
  }

  // Store raw db reference for socket.io
  dbInternal.instance = db;
  dbInternal.getMessageWithSender = getMessageWithSender;
  dbInternal.run = run;
  dbInternal.get = get;
  dbInternal.all = all;
  dbInternal.insert = insert;

  // Enable WAL mode and foreign keys
  db.run("PRAGMA journal_mode=WAL");
  db.run("PRAGMA foreign_keys=ON");

  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    avatar TEXT DEFAULT NULL,
    bio TEXT DEFAULT '',
    status TEXT DEFAULT 'online',
    github_id INTEGER UNIQUE DEFAULT NULL,
    premium_type TEXT DEFAULT 'free',
    premium_expires TEXT DEFAULT NULL,
    theme TEXT DEFAULT 'light',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS chats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL CHECK(type IN ('private', 'group')),
    name TEXT,
    avatar TEXT,
    description TEXT,
    password TEXT DEFAULT NULL,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS chat_members (
    chat_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    role TEXT DEFAULT 'member' CHECK(role IN ('admin', 'member')),
    joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (chat_id, user_id),
    FOREIGN KEY (chat_id) REFERENCES chats(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`);

  // Migration: add github_id column if it doesn't exist (for existing databases)
  try {
    db.run("ALTER TABLE users ADD COLUMN github_id INTEGER UNIQUE DEFAULT NULL");
  } catch (e) {
    // Column already exists, ignore
  }

  // Migration: add password column if it doesn't exist (for existing databases)
  try {
    db.run("ALTER TABLE chats ADD COLUMN password TEXT DEFAULT NULL");
  } catch (e) {
    // Column already exists, ignore
  }

  db.run(`CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    chat_id INTEGER NOT NULL,
    sender_id INTEGER NOT NULL,
    content TEXT,
    type TEXT DEFAULT 'text' CHECK(type IN ('text', 'image', 'gif', 'voice', 'sticker', 'system')),
    file_url TEXT,
    file_size INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (chat_id) REFERENCES chats(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS message_reads (
    message_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    read_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (message_id, user_id),
    FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS premium_plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    price INTEGER NOT NULL,
    duration_days INTEGER NOT NULL,
    features TEXT,
    is_active INTEGER DEFAULT 1
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS friend_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id INTEGER NOT NULL,
    receiver_id INTEGER NOT NULL,
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'rejected')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(sender_id, receiver_id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS contacts (
    user_id INTEGER NOT NULL,
    contact_id INTEGER NOT NULL,
    added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, contact_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (contact_id) REFERENCES users(id) ON DELETE CASCADE
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS voice_bot_commands (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    command TEXT NOT NULL,
    action TEXT NOT NULL,
    description TEXT,
    is_active INTEGER DEFAULT 1
  )`);

  saveDatabase();

  // Seed premium plans if empty
  const planCount = get('SELECT COUNT(*) as count FROM premium_plans');
  if (planCount.count === 0) {
    const plans = [
      ['Basic', 5, 30, JSON.stringify(['5GB cloud storage', 'Basic stickers'])],
      ['Silver', 20, 30, JSON.stringify(['20GB cloud storage', 'All stickers', 'Custom themes', 'Voice messages'])],
      ['Gold', 50, 30, JSON.stringify(['50GB cloud storage', 'All stickers', 'Custom themes', 'Voice messages', 'GIF search', 'Premium badge'])],
      ['Diamond', 100, 30, JSON.stringify(['Unlimited storage', 'All features', 'Priority support', 'AI bot access', 'Custom emojis', 'Early access'])]
    ];
    plans.forEach(p => {
      run('INSERT INTO premium_plans (name, price, duration_days, features) VALUES (?, ?, ?, ?)', p);
    });
    console.log('Premium plans seeded');
  }

  // Seed voice bot commands if empty
  const cmdCount = get('SELECT COUNT(*) as count FROM voice_bot_commands');
  if (cmdCount.count === 0) {
    const cmds = [
      ['gif', 'search_gif', 'Search for GIFs'],
      ['meme', 'create_meme', 'Create a meme'],
      ['message', 'send_message', 'Send a message'],
      ['profile', 'view_profile', 'View profile'],
      ['theme', 'change_theme', 'Change theme (dark/light)'],
      ['help', 'show_help', 'Show all available commands']
    ];
    cmds.forEach(c => {
      run('INSERT INTO voice_bot_commands (command, action, description) VALUES (?, ?, ?)', c);
    });
    console.log('Voice bot commands seeded');
  }

  console.log('Database initialized successfully');
}

// User operations
const UserModel = {
  create: (username, firstName, lastName, email, phone, password) => {
    const hashedPassword = bcrypt.hashSync(password, 10);
    return insert(
      'INSERT INTO users (username, first_name, last_name, email, phone, password) VALUES (?, ?, ?, ?, ?, ?)',
      [username, firstName, lastName, email, phone, hashedPassword]
    );
  },

  findByEmail: (email) => {
    return get('SELECT * FROM users WHERE email = ?', [email]);
  },

  findByUsername: (username) => {
    return get('SELECT * FROM users WHERE username = ?', [username]);
  },

  findById: (id) => {
    return get(
      'SELECT id, username, first_name, last_name, email, phone, avatar, bio, status, premium_type, theme, created_at FROM users WHERE id = ?',
      [id]
    );
  },

  updateProfile: (id, data) => {
    const fields = [];
    const values = [];
    Object.entries(data).forEach(([key, value]) => {
      if (['first_name', 'last_name', 'bio', 'avatar', 'theme', 'status'].includes(key)) {
        fields.push(`${key} = ?`);
        values.push(value);
      }
    });
    if (fields.length > 0) {
      fields.push('updated_at = CURRENT_TIMESTAMP');
      values.push(id);
      run(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
    }
  },

  searchUsers: (query, excludeId) => {
    return all(
      'SELECT id, username, first_name, last_name, email, avatar, status FROM users WHERE (username LIKE ? OR first_name LIKE ? OR last_name LIKE ?) AND id != ? LIMIT 20',
      [`%${query}%`, `%${query}%`, `%${query}%`, excludeId]
    );
  },

  getAllUsers: (excludeId) => {
    return all('SELECT id, username, first_name, last_name, email, avatar, status FROM users WHERE id != ?', [excludeId]);
  },

  updatePremium: (userId, planType) => {
    const expires = new Date();
    expires.setDate(expires.getDate() + 30);
    run('UPDATE users SET premium_type = ?, premium_expires = ? WHERE id = ?', [planType, expires.toISOString(), userId]);
  },

  findByGithubId: (githubId) => {
    return get('SELECT * FROM users WHERE github_id = ?', [githubId]);
  },

  linkGithub: (userId, githubId) => {
    run('UPDATE users SET github_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [githubId, userId]);
  },

  createFromGithub: (username, firstName, lastName, email, phone, password, githubId, avatarUrl) => {
    const hashedPassword = require('bcryptjs').hashSync(password, 10);
    return insert(
      'INSERT INTO users (username, first_name, last_name, email, phone, password, github_id, avatar) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [username, firstName, lastName, email, phone, hashedPassword, githubId, avatarUrl]
    );
  }
};

// Chat operations
const ChatModel = {
  createPrivateChat: (userId1, userId2) => {
    const existing = get(
      `SELECT c.id FROM chats c
       JOIN chat_members cm1 ON c.id = cm1.chat_id
       JOIN chat_members cm2 ON c.id = cm2.chat_id
       WHERE c.type = 'private' AND cm1.user_id = ? AND cm2.user_id = ?`,
      [userId1, userId2]
    );
    
    if (existing) return existing.id;

    const chatId = insert("INSERT INTO chats (type) VALUES ('private')");
    run('INSERT INTO chat_members (chat_id, user_id, role) VALUES (?, ?, ?)', [chatId, userId1, 'admin']);
    run('INSERT INTO chat_members (chat_id, user_id, role) VALUES (?, ?, ?)', [chatId, userId2, 'admin']);
    return chatId;
  },

  createGroupChat: (name, description, createdBy, members, password = null) => {
    if (password) {
      const hashedPassword = bcrypt.hashSync(password, 10);
      const chatId = insert('INSERT INTO chats (type, name, description, password, created_by) VALUES (?, ?, ?, ?, ?)', ['group', name, description, hashedPassword, createdBy]);
      run('INSERT INTO chat_members (chat_id, user_id, role) VALUES (?, ?, ?)', [chatId, createdBy, 'admin']);
      members.forEach(memberId => {
        if (memberId !== createdBy) {
          run('INSERT INTO chat_members (chat_id, user_id, role) VALUES (?, ?, ?)', [chatId, memberId, 'member']);
        }
      });
      return chatId;
    } else {
      const chatId = insert('INSERT INTO chats (type, name, description, created_by) VALUES (?, ?, ?, ?)', ['group', name, description, createdBy]);
      run('INSERT INTO chat_members (chat_id, user_id, role) VALUES (?, ?, ?)', [chatId, createdBy, 'admin']);
      members.forEach(memberId => {
        if (memberId !== createdBy) {
          run('INSERT INTO chat_members (chat_id, user_id, role) VALUES (?, ?, ?)', [chatId, memberId, 'member']);
        }
      });
      return chatId;
    }
  },

  getUserChats: (userId) => {
    return all(
      `SELECT c.*, 
        (SELECT content FROM messages WHERE chat_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message,
        (SELECT created_at FROM messages WHERE chat_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message_time
      FROM chats c
      JOIN chat_members cm ON c.id = cm.chat_id
      WHERE cm.user_id = ?
      ORDER BY last_message_time DESC`,
      [userId]
    );
  },

  getChatMembers: (chatId) => {
    return all(
      `SELECT u.id, u.username, u.first_name, u.last_name, u.avatar, u.status, cm.role
       FROM chat_members cm
       JOIN users u ON cm.user_id = u.id
       WHERE cm.chat_id = ?`,
      [chatId]
    );
  },

  getChatInfo: (chatId, userId) => {
    const chat = get('SELECT * FROM chats WHERE id = ?', [chatId]);
    if (!chat) return null;
    const members = ChatModel.getChatMembers(chatId);
    
    // Include has_password flag (but not the actual password hash)
    const hasPassword = !!chat.password;
    const safeChat = { ...chat };
    delete safeChat.password; // Remove password hash from output
    safeChat.has_password = hasPassword;

    if (chat.type === 'private') {
      const otherUser = members.find(m => m.id !== userId);
      return {
        ...safeChat,
        displayName: otherUser ? `${otherUser.first_name} ${otherUser.last_name}` : 'Unknown',
        displayAvatar: otherUser ? otherUser.avatar : null,
        displayStatus: otherUser ? otherUser.status : 'offline',
        members
      };
    }
    return { ...safeChat, members };
  },

  addMember: (chatId, userId) => {
    run('INSERT OR IGNORE INTO chat_members (chat_id, user_id, role) VALUES (?, ?, ?)', [chatId, userId, 'member']);
  },

  removeMember: (chatId, userId) => {
    run('DELETE FROM chat_members WHERE chat_id = ? AND user_id = ?', [chatId, userId]);
  },

  setPassword: (chatId, password) => {
    const hashedPassword = bcrypt.hashSync(password, 10);
    run('UPDATE chats SET password = ? WHERE id = ?', [hashedPassword, chatId]);
  },

  verifyPassword: (chatId, password) => {
    const chat = get('SELECT password FROM chats WHERE id = ?', [chatId]);
    if (!chat || !chat.password) return true;
    return bcrypt.compareSync(password, chat.password);
  },

  hasPassword: (chatId) => {
    const chat = get('SELECT password FROM chats WHERE id = ?', [chatId]);
    return !!(chat && chat.password);
  },

  removePassword: (chatId) => {
    run('UPDATE chats SET password = NULL WHERE id = ?', [chatId]);
  },

  getPasswordProtectedChats: (excludeIds) => {
    if (excludeIds && excludeIds.length > 0) {
      const placeholders = excludeIds.map(() => '?').join(',');
      return all(`SELECT id, name, description, created_by FROM chats WHERE type = 'group' AND password IS NOT NULL AND id NOT IN (${placeholders})`, excludeIds);
    }
    return all("SELECT id, name, description, created_by FROM chats WHERE type = 'group' AND password IS NOT NULL");
  }
};

// Message operations
const MessageModel = {
  create: (chatId, senderId, content, type = 'text', fileUrl = null, fileSize = null) => {
    return insert(
      'INSERT INTO messages (chat_id, sender_id, content, type, file_url, file_size) VALUES (?, ?, ?, ?, ?, ?)',
      [chatId, senderId, content, type, fileUrl, fileSize]
    );
  },

  getMessages: (chatId, limit = 50, beforeId = null) => {
    if (beforeId) {
      const results = all(
        `SELECT m.*, u.first_name, u.last_name, u.avatar as sender_avatar, u.username
         FROM messages m
         JOIN users u ON m.sender_id = u.id
         WHERE m.chat_id = ? AND m.id < ?
         ORDER BY m.created_at DESC
         LIMIT ?`,
        [chatId, beforeId, limit]
      );
      return results.reverse();
    }
    const results = all(
      `SELECT m.*, u.first_name, u.last_name, u.avatar as sender_avatar, u.username
       FROM messages m
       JOIN users u ON m.sender_id = u.id
       WHERE m.chat_id = ?
       ORDER BY m.created_at DESC
       LIMIT ?`,
      [chatId, limit]
    );
    return results.reverse();
  },

  markAsRead: (messageId, userId) => {
    run('INSERT OR IGNORE INTO message_reads (message_id, user_id) VALUES (?, ?)', [messageId, userId]);
  },

  markAllRead: (chatId, userId) => {
    run(
      `INSERT OR IGNORE INTO message_reads (message_id, user_id)
       SELECT id, ? FROM messages WHERE chat_id = ? AND sender_id != ?`,
      [userId, chatId, userId]
    );
  },

  getMessageSender: (messageId) => {
    const message = get('SELECT sender_id FROM messages WHERE id = ?', [messageId]);
    return message ? message.sender_id : null;
  },

  deleteMessage: (messageId) => {
    run('DELETE FROM messages WHERE id = ?', [messageId]);
  }
};

// Friend request operations
const FriendModel = {
  sendRequest: (senderId, receiverId) => {
    run('INSERT OR IGNORE INTO friend_requests (sender_id, receiver_id) VALUES (?, ?)', [senderId, receiverId]);
  },

  acceptRequest: (senderId, receiverId) => {
    run("UPDATE friend_requests SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE sender_id = ? AND receiver_id = ?",
      ['accepted', senderId, receiverId]);
    run('INSERT OR IGNORE INTO contacts (user_id, contact_id) VALUES (?, ?)', [senderId, receiverId]);
    run('INSERT OR IGNORE INTO contacts (user_id, contact_id) VALUES (?, ?)', [receiverId, senderId]);
  },

  rejectRequest: (senderId, receiverId) => {
    run("UPDATE friend_requests SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE sender_id = ? AND receiver_id = ?",
      ['rejected', senderId, receiverId]);
  },

  getPendingRequests: (userId) => {
    return all(
      `SELECT fr.*, u.first_name, u.last_name, u.username, u.avatar
       FROM friend_requests fr
       JOIN users u ON fr.sender_id = u.id
       WHERE fr.receiver_id = ? AND fr.status = 'pending'`,
      [userId]
    );
  },

  getContacts: (userId) => {
    return all(
      `SELECT u.id, u.username, u.first_name, u.last_name, u.avatar, u.status, u.email, u.phone
       FROM contacts c
       JOIN users u ON c.contact_id = u.id
       WHERE c.user_id = ?`,
      [userId]
    );
  },

  getSentRequests: (userId) => {
    return all(
      `SELECT fr.*, u.first_name, u.last_name, u.username, u.avatar
       FROM friend_requests fr
       JOIN users u ON fr.receiver_id = u.id
       WHERE fr.sender_id = ? AND fr.status = 'pending'`,
      [userId]
    );
  }
};

// Premium operations
const PremiumModel = {
  getPlans: () => {
    return all('SELECT * FROM premium_plans WHERE is_active = 1');
  },

  getPlan: (id) => {
    return get('SELECT * FROM premium_plans WHERE id = ?', [id]);
  },

  purchasePlan: (userId, planId) => {
    const plan = PremiumModel.getPlan(planId);
    if (!plan) return null;
    UserModel.updatePremium(userId, plan.name.toLowerCase());
    return plan;
  }
};

// Bot operations
const BotModel = {
  getCommands: () => {
    return all('SELECT * FROM voice_bot_commands WHERE is_active = 1');
  },

  processCommand: (command) => {
    return get('SELECT * FROM voice_bot_commands WHERE command = ? AND is_active = 1', [command.toLowerCase()]);
  }
};

module.exports = {
  initDatabase,
  UserModel,
  ChatModel,
  MessageModel,
  FriendModel,
  PremiumModel,
  BotModel
};
