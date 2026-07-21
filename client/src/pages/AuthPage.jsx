import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const [isRegister, setIsRegister] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    username: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: ''
  });

  const { login, register, handleGithubCallback } = useAuth();

  // Handle GitHub OAuth callback
  useEffect(() => {
    const token = searchParams.get('token');
    const githubId = searchParams.get('github_id');
    const errorParam = searchParams.get('error');
    
    if (errorParam) {
      setError('GitHub login failed. Please try again.');
      // Clean URL
      window.history.replaceState({}, document.title, '/auth');
      return;
    }
    
    if (token && githubId) {
      handleGithubCallback(token, parseInt(githubId));
    }
  }, [searchParams, handleGithubCallback]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      if (isRegister) {
        if (form.password !== form.confirmPassword) {
          setError('Passwords do not match!');
          setLoading(false);
          return;
        }
        const msg = await register({
          username: form.username,
          firstName: form.firstName,
          lastName: form.lastName,
          email: form.email,
          phone: form.phone,
          password: form.password
        });
        setSuccess(msg);
      } else {
        await login(form.email, form.password);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-header">
          <div className="auth-logo">
            <i className="fas fa-rocket"></i>
          </div>
          <h1 className="auth-title">Mars Chat</h1>
          <p className="auth-subtitle">
            {isRegister ? 'Create your account to get started' : 'Welcome back! Sign in to continue'}
          </p>
        </div>

        {error && (
          <div className="error-message">
            <i className="fas fa-exclamation-circle"></i>
            {error}
          </div>
        )}

        {success && (
          <div className="success-message">
            <i className="fas fa-check-circle"></i>
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {isRegister && (
            <>
              <div className="form-row">
                <div className="form-group">
                  <label>First Name</label>
                  <input
                    type="text"
                    name="firstName"
                    placeholder="John"
                    value={form.firstName}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Last Name</label>
                  <input
                    type="text"
                    name="lastName"
                    placeholder="Doe"
                    value={form.lastName}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Username</label>
                <input
                  type="text"
                  name="username"
                  placeholder="johndoe"
                  value={form.username}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label>Phone Number</label>
                <input
                  type="tel"
                  name="phone"
                  placeholder="+998 90 123 45 67"
                  value={form.phone}
                  onChange={handleChange}
                  required
                />
              </div>
            </>
          )}

          <div className="form-group">
            <label>Email Address</label>
            <input
              type="email"
              name="email"
              placeholder="john@example.com"
              value={form.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              name="password"
              placeholder="••••••••"
              value={form.password}
              onChange={handleChange}
              required
              minLength={6}
            />
          </div>

          {isRegister && (
            <div className="form-group">
              <label>Confirm Password</label>
              <input
                type="password"
                name="confirmPassword"
                placeholder="••••••••"
                value={form.confirmPassword}
                onChange={handleChange}
                required
                minLength={6}
              />
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-block btn-lg"
            disabled={loading}
            style={{ marginTop: '8px' }}
          >
            {loading ? (
              <><i className="fas fa-spinner fa-spin"></i> Processing...</>
            ) : (
              <><i className={`fas ${isRegister ? 'fa-user-plus' : 'fa-sign-in-alt'}`}></i>
              {isRegister ? 'Create Account' : 'Sign In'}</>
            )}
          </button>
        </form>

        {/* GitHub OAuth Divider */}
        <div className="oauth-divider">
          <span>or continue with</span>
        </div>

        {/* GitHub Login Button */}
        <a
          href={`${API_URL}/auth/github/login`}
          className="btn btn-github btn-block btn-lg"
          style={{ marginTop: '0' }}
        >
          <i className="fab fa-github"></i>
          {isRegister ? 'Sign up with GitHub' : 'Sign in with GitHub'}
        </a>

        <div className="auth-footer">
          {isRegister ? (
            <>Already have an account? <button onClick={() => { setIsRegister(false); setError(''); setSuccess(''); }}>Sign In</button></>
          ) : (
            <>Don't have an account? <button onClick={() => { setIsRegister(true); setError(''); setSuccess(''); }}>Create Account</button></>
          )}
        </div>
      </div>
    </div>
  );
}
