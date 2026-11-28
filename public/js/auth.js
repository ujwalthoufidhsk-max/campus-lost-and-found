import {
  apiRequest,
  getToken,
  getStoredUser,
  setAuthSession,
  clearAuthSession,
  escapeHtml
} from './api.js';

/**
 * Renders dynamic navigation links & user authentication controls
 */
export function initNavbar() {
  const navAuthContainer = document.getElementById('nav-auth');
  const adminNavLink = document.getElementById('nav-admin-link');
  const dashboardNavLink = document.getElementById('nav-dashboard-link');
  const user = getStoredUser();
  const token = getToken();

  if (adminNavLink) {
    adminNavLink.style.display = user && user.role === 'admin' ? 'inline-block' : 'none';
  }

  if (dashboardNavLink) {
    dashboardNavLink.style.display = user && token ? 'inline-block' : 'none';
  }

  if (!navAuthContainer) return;

  if (user && token) {
    navAuthContainer.innerHTML = `
      <span class="user-pill">${escapeHtml(user.full_name)} (${escapeHtml(user.role)})</span>
      <button type="button" id="logout-btn" class="btn btn-outline btn-sm">Logout</button>
    `;

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        clearAuthSession();
        window.location.href = '/login.html';
      });
    }
  } else {
    navAuthContainer.innerHTML = `
      <a href="/login.html" class="btn btn-outline btn-sm">Log In</a>
      <a href="/register.html" class="btn btn-primary btn-sm">Sign Up</a>
    `;
  }
}

/**
 * Enforces authenticated access on protected frontend pages
 */
export function requireAuth(options = { adminOnly: false }) {
  const token = getToken();
  const user = getStoredUser();

  if (!token || !user) {
    const redirect = encodeURIComponent(window.location.pathname);
    window.location.href = `/login.html?redirect=${redirect}`;
    return null;
  }

  if (options.adminOnly && user.role !== 'admin') {
    window.location.href = '/dashboard.html';
    return null;
  }

  return user;
}

/**
 * Handles Login form submission on login.html
 */
function initLoginForm() {
  const loginForm = document.getElementById('login-form');
  if (!loginForm) return;

  const alertBox = document.getElementById('auth-alert');

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.innerHTML = '';

    const submitBtn = loginForm.querySelector('button[type="submit"]');
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing in...';

      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });

      setAuthSession(data.token, data.user);

      const params = new URLSearchParams(window.location.search);
      const redirect = params.get('redirect');
      // Only ever follow a same-origin path, never an absolute or protocol-relative URL
      if (redirect && redirect.startsWith('/') && !redirect.startsWith('//')) {
        window.location.href = redirect;
      } else if (data.user.role === 'admin') {
        window.location.href = '/admin.html';
      } else {
        window.location.href = '/dashboard.html';
      }
    } catch (error) {
      alertBox.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Log In';
    }
  });
}

/**
 * Handles Registration form submission on register.html
 */
function initRegisterForm() {
  const registerForm = document.getElementById('register-form');
  if (!registerForm) return;

  const alertBox = document.getElementById('auth-alert');

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.innerHTML = '';

    const submitBtn = registerForm.querySelector('button[type="submit"]');
    const full_name = document.getElementById('full_name').value.trim();
    const email = document.getElementById('email').value.trim();
    const student_id = document.getElementById('student_id').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm_password').value;

    if (password !== confirmPassword) {
      alertBox.innerHTML = `<div class="alert alert-error">Passwords do not match.</div>`;
      return;
    }

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating account...';

      const data = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          full_name,
          email,
          student_id,
          phone,
          password
        })
      });

      setAuthSession(data.token, data.user);
      window.location.href = '/dashboard.html';
    } catch (error) {
      alertBox.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Create Account';
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initNavbar();
  initLoginForm();
  initRegisterForm();
});
