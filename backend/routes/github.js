const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const axios = require('axios');
const { UserModel } = require('../db');

// Start GitHub OAuth flow
router.get('/login', (req, res) => {
  const redirectUri = `${process.env.API_URL || 'http://localhost:3001'}/api/auth/github/callback`;
  const githubAuthUrl = `https://github.com/login/oauth/authorize?client_id=${process.env.GITHUB_CLIENT_ID}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=user:email`;
  res.redirect(githubAuthUrl);
});

// GitHub OAuth callback
router.get('/callback', async (req, res) => {
  const { code } = req.query;
  
  if (!code) {
    return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth?error=no_code`);
  }

  try {
    // Exchange code for access token
    const tokenResponse = await axios.post('https://github.com/login/oauth/access_token', {
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code
    }, {
      headers: { Accept: 'application/json' }
    });

    const accessToken = tokenResponse.data.access_token;

    if (!accessToken) {
      return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth?error=token_exchange_failed`);
    }

    // Fetch user data from GitHub
    const userResponse = await axios.get('https://api.github.com/user', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    const githubUser = userResponse.data;

    // Fetch emails
    let primaryEmail = '';
    try {
      const emailsResponse = await axios.get('https://api.github.com/user/emails', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      const primaryEmailObj = emailsResponse.data.find(e => e.primary && e.verified);
      primaryEmail = primaryEmailObj ? primaryEmailObj.email : (emailsResponse.data[0]?.email || `${githubUser.login}@github.com`);
    } catch (e) {
      primaryEmail = `${githubUser.login}@github.com`;
    }

    // Check if user already exists with this GitHub ID
    let existingUser = UserModel.findByGithubId(githubUser.id);

    if (!existingUser) {
      // Check if email already registered
      existingUser = UserModel.findByEmail(primaryEmail);
      
      if (existingUser) {
        // Link GitHub ID to existing account
        UserModel.linkGithub(existingUser.id, githubUser.id);
      } else {
        // Create new user from GitHub data
        const username = githubUser.login;
        const nameParts = (githubUser.name || githubUser.login).split(' ');
        const firstName = nameParts[0] || githubUser.login;
        const lastName = nameParts.slice(1).join(' ') || 'User';
        const phone = `${githubUser.id}@github`; // Placeholder phone
        const randomPassword = Math.random().toString(36).slice(-12) + 'Gh!';

        try {
          const userId = UserModel.createFromGithub(
            username,
            firstName,
            lastName,
            primaryEmail,
            phone,
            randomPassword,
            githubUser.id,
            githubUser.avatar_url
          );

          // Generate JWT
          const token = jwt.sign(
            { id: userId, username, email: primaryEmail },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
          );

          return res.redirect(
            `${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth?token=${token}&github_id=${githubUser.id}`
          );
        } catch (err) {
          // Username might be taken, try with suffix
          const uniqueUsername = `${githubUser.login}_${githubUser.id}`;
          const userId = UserModel.createFromGithub(
            uniqueUsername,
            firstName,
            lastName,
            primaryEmail,
            phone,
            randomPassword,
            githubUser.id,
            githubUser.avatar_url
          );

          const token = jwt.sign(
            { id: userId, username: uniqueUsername, email: primaryEmail },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
          );

          return res.redirect(
            `${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth?token=${token}&github_id=${githubUser.id}`
          );
        }
      }
    }

    // User exists, generate JWT
    const user = existingUser || UserModel.findByGithubId(githubUser.id);
    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Redirect back to frontend with token
    res.redirect(
      `${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth?token=${token}&github_id=${githubUser.id}`
    );

  } catch (error) {
    console.error('GitHub OAuth error:', error.response?.data || error.message);
    res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth?error=github_auth_failed`);
  }
});

// Get GitHub user info (used by frontend after OAuth)
router.get('/user/:githubId', async (req, res) => {
  try {
    const user = UserModel.findByGithubId(parseInt(req.params.githubId));
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({
      id: user.id,
      username: user.username,
      firstName: user.first_name,
      lastName: user.last_name,
      email: user.email,
      avatar: user.avatar,
      bio: user.bio,
      status: user.status,
      premium_type: user.premium_type,
      theme: user.theme
    });
  } catch (error) {
    console.error('Get GitHub user error:', error);
    res.status(500).json({ error: 'Failed to get user' });
  }
});

module.exports = router;
