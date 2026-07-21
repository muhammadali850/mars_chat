import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';

export default function ProfilePage() {
  const { user, logout, API_URL, token, updateUser } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [form, setForm] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    bio: user?.bio || ''
  });

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      const res = await axios.put(`${API_URL}/users/profile`, {
        firstName: form.firstName,
        lastName: form.lastName,
        bio: form.bio
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      updateUser(res.data.user);
      setMessage('✅ Profile updated successfully!');
    } catch (err) {
      setMessage('❌ Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await axios.post(`${API_URL}/upload/avatar`, formData, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });
      updateUser({ avatar: res.data.url });
      setMessage('✅ Avatar updated!');
    } catch (err) {
      setMessage('❌ Failed to upload avatar');
      console.error('Avatar upload error:', err);
    }
  };

  const handleThemeToggle = async () => {
    const newTheme = user?.theme === 'dark' ? 'light' : 'dark';
    try {
      await axios.put(`${API_URL}/users/profile`, { theme: newTheme }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      updateUser({ theme: newTheme });
    } catch (err) {
      console.error('Theme toggle failed');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/auth');
  };

  const initials = user?.firstName?.[0]?.toUpperCase() + user?.lastName?.[0]?.toUpperCase() || '?';

  return (
    <div className="profile-page">
      <button className="back-btn" onClick={() => navigate('/')}>
        <i className="fas fa-arrow-left"></i> Back to Chat
      </button>

      <div className="profile-header">
        <div className="profile-avatar-wrapper">
          {user?.avatar ? (
            <img src={`http://localhost:3001${user.avatar}`} alt="Avatar" className="profile-avatar" />
          ) : (
            <div className="profile-avatar-placeholder">{initials}</div>
          )}
          <label className="avatar-upload-btn">
            <i className="fas fa-camera"></i>
            <input type="file" accept="image/*" onChange={handleAvatarUpload} style={{ display: 'none' }} />
          </label>
        </div>
        <h1 className="profile-name">{user?.firstName} {user?.lastName}</h1>
        <p className="profile-email">{user?.email}</p>
        {user?.premium_type !== 'free' && (
          <span style={{ display: 'inline-block', marginTop: '8px', padding: '4px 12px', borderRadius: '12px', background: 'var(--gradient-primary)', color: 'white', fontSize: '12px', fontWeight: 600 }}>
            <i className="fas fa-crown"></i> {user?.premium_type?.toUpperCase()}
          </span>
        )}
      </div>

      {message && (
        <div className={message.includes('✅') ? 'success-message' : 'error-message'}>
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="profile-card">
          <h3 className="profile-card-title">
            <i className="fas fa-user"></i> Personal Information
          </h3>
          <div className="form-row">
            <div className="form-group">
              <label>First Name</label>
              <input
                type="text"
                name="firstName"
                value={form.firstName}
                onChange={handleChange}
              />
            </div>
            <div className="form-group">
              <label>Last Name</label>
              <input
                type="text"
                name="lastName"
                value={form.lastName}
                onChange={handleChange}
              />
            </div>
          </div>
          <div className="form-group">
            <label>Bio</label>
            <textarea
              name="bio"
              rows="3"
              value={form.bio}
              onChange={handleChange}
              placeholder="Tell us about yourself..."
              style={{ width: '100%', padding: '12px 16px', background: 'var(--bg-input)', border: '2px solid transparent', borderRadius: 'var(--radius-md)', fontFamily: 'inherit', fontSize: '14px', color: 'var(--text-primary)', outline: 'none', resize: 'vertical' }}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: '8px' }}>
            {loading ? <><i className="fas fa-spinner fa-spin"></i> Saving...</> : <><i className="fas fa-save"></i> Save Changes</>}
          </button>
        </div>
      </form>

      <div className="profile-card">
        <h3 className="profile-card-title">
          <i className="fas fa-palette"></i> Appearance
        </h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '12px' }}>
          Current theme: <strong>{user?.theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</strong>
        </p>
        <button className="btn btn-secondary" onClick={handleThemeToggle}>
          <i className={`fas ${user?.theme === 'dark' ? 'fa-sun' : 'fa-moon'}`}></i>
          Switch to {user?.theme === 'dark' ? 'Light' : 'Dark'} Mode
        </button>
      </div>

      <div className="profile-card">
        <h3 className="profile-card-title" style={{ color: 'var(--danger)' }}>
          <i className="fas fa-sign-out-alt"></i> Account
        </h3>
        <button className="btn btn-danger" onClick={handleLogout}>
          <i className="fas fa-sign-out-alt"></i> Logout
        </button>
      </div>
    </div>
  );
}
