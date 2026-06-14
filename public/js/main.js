const API_BASE = '/api';

const api = {
  async fetch(endpoint, options = {}) {
    const headers = { ...options.headers };
    if (!(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    try {
      const response = await fetch(`${API_BASE}${endpoint}`, {
        credentials: 'include',
        ...options,
        headers
      });
      
      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.error || 'Something went wrong');
      }
      
      return result;
    } catch (error) {
      if (!options.silent) {
        ui.showToast(error.message, 'error');
      }
      throw error;
    }
  },

  get(endpoint, options = {}) { return this.fetch(endpoint, { method: 'GET', ...options }); },
  post(endpoint, data, options = {}) { return this.fetch(endpoint, { method: 'POST', body: data instanceof FormData ? data : JSON.stringify(data), ...options }); },
  put(endpoint, data, options = {}) { return this.fetch(endpoint, { method: 'PUT', body: data instanceof FormData ? data : JSON.stringify(data), ...options }); },
  patch(endpoint, data, options = {}) { return this.fetch(endpoint, { method: 'PATCH', body: data instanceof FormData ? data : JSON.stringify(data), ...options }); },
  delete(endpoint, options = {}) { return this.fetch(endpoint, { method: 'DELETE', ...options }); }
};

const ui = {
  showToast(message, type = 'success') {
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  },

  formatPrice(price) {
    return new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 }).format(price);
  },

  formatNumber(num) {
    return new Intl.NumberFormat('en-US').format(num);
  },
  
  formatDate(dateString) {
    return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(dateString));
  },

  getImgUrl(path, type = 'car') {
    if (!path || path === 'null') {
      return type === 'part' ? '/assets/placeholder-part.svg' : '/assets/placeholder-car.svg';
    }

    return path;
  }
};

window.api = api;
window.ui = ui;

// Initialize mobile menu
document.addEventListener('DOMContentLoaded', () => {
  const menuBtn = document.getElementById('mobile-menu-btn');
  const navLinks = document.getElementById('nav-links');
  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', () => {
      navLinks.classList.toggle('active');
    });
  }
});
