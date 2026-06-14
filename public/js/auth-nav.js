const auth = {
  user: null,

  async check() {
    // If we have a cached user in localStorage, use it immediately
    try {
      const cached = localStorage.getItem('user');
      if (cached) {
        this.user = JSON.parse(cached);
        this.updateNavbar();
      }
    } catch (e) {
      this.user = null;
    }

    // Then verify with the server (silent) to refresh state
    try {
      const res = await api.get('/auth/me', { silent: true });
      this.user = res.data;
      // persist fresh user
      try { localStorage.setItem('user', JSON.stringify(this.user)); } catch (e) {}
      this.updateNavbar();
      return this.user;
    } catch {
      // If server says unauthenticated, clear state
      if (!localStorage.getItem('user')) this.user = null;
      this.updateNavbar();
      return null;
    }
  },

  updateNavbar() {
    const navAuth = document.getElementById('nav-auth');
    if (!navAuth) return;

    if (this.user) {
      const viewSite = (this.user.role === 'owner' || this.user.role === 'admin')
        ? '<a href="/" class="btn btn-sm btn-outline">View Site</a>'
        : '';

      const roleLink = this.user.role === 'owner'
        ? '<a href="/dashboard.html" class="btn btn-sm btn-outline">Dashboard</a>'
        : this.user.role === 'admin'
          ? '<a href="/admin.html" class="btn btn-sm btn-outline">Admin Panel</a>'
          : '';

      navAuth.innerHTML = `
        ${viewSite}
        ${roleLink}
        <button id="logout-btn" class="btn btn-sm btn-primary">Logout</button>
      `;
      const logoutBtn = document.getElementById('logout-btn');
      if (logoutBtn) logoutBtn.addEventListener('click', () => auth.logout());
    } else {
      navAuth.innerHTML = `
        <a href="/login.html" class="btn btn-sm btn-outline">Login</a>
        <a href="/register.html" class="btn btn-sm btn-primary">Register</a>
      `;
    }

    this.highlightNavLink();
  },

  async logout() {
    try {
      await api.post('/auth/logout');
    } catch (err) {
      console.warn('Logout error:', err);
    }

    this.user = null;
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    sessionStorage.clear();
    document.cookie.split(';').forEach(cookie => {
      document.cookie = cookie.replace(/^ +/, '').replace(/=.*/, `=;expires=${new Date(0).toUTCString()};path=/`);
    });
    window.location.href = '/';
  },

  highlightNavLink() {
    const links = document.querySelectorAll('.nav-links a');
    const currentPath = window.location.pathname;
    links.forEach(link => {
      const href = link.getAttribute('href');
      if (href === currentPath || (href !== '/' && currentPath.startsWith(href))) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });
  }
};

window.auth = auth;

document.addEventListener('DOMContentLoaded', () => {
  auth.check();
});
