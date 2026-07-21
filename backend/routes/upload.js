const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const authenticate = require('../middleware/auth');
const { UserModel } = require('../db');

const uploadDir = path.join(__dirname, '..', process.env.UPLOAD_DIR || 'uploads');

// Configure multer for different file types
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    let subDir = 'avatars';
    if (req.body.type === 'gif') subDir = 'gifs';
    else if (req.body.type === 'voice') subDir = 'voice';
    else if (req.body.type === 'sticker') subDir = 'stickers';
    
    const dir = path.join(uploadDir, subDir);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueName = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}${ext}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB max
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'audio/webm', 'audio/ogg', 'audio/mp3', 'audio/wav'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'), false);
    }
  }
});

// Upload avatar
router.post('/avatar', authenticate, upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    const fileUrl = `/uploads/avatars/${req.file.filename}`;
    UserModel.updateProfile(req.userId, { avatar: fileUrl });
    res.json({ url: fileUrl, message: 'Avatar updated' });
  } catch (error) {
    res.status(500).json({ error: 'Upload failed' });
  }
});

// Upload file (gif, voice, etc.)
router.post('/file', authenticate, upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    
    let subDir = 'avatars';
    if (req.body.type === 'gif') subDir = 'gifs';
    else if (req.body.type === 'voice') subDir = 'voice';
    else if (req.body.type === 'sticker') subDir = 'stickers';
    
    const fileUrl = `/uploads/${subDir}/${req.file.filename}`;
    res.json({
      url: fileUrl,
      name: req.file.filename,
      size: req.file.size,
      type: req.body.type || 'file',
      mimetype: req.file.mimetype
    });
  } catch (error) {
    res.status(500).json({ error: 'Upload failed' });
  }
});

// Upload error handler
router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large. Max 50MB' });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err) {
    return res.status(400).json({ error: err.message });
  }
  next();
});

module.exports = router;
