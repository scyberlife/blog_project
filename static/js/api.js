const API = {
  BASE_URL: '/api',

  getAccessToken() {
    return localStorage.getItem('access_token');
  },

  getRefreshToken() {
    return localStorage.getItem('refresh_token');
  },

  setTokens(access, refresh) {
    localStorage.setItem('access_token', access);
    if (refresh) localStorage.setItem('refresh_token', refresh);
  },

  clearTokens() {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
  },

  async request(endpoint, options = {}) {
    const url = `${this.BASE_URL}${endpoint}`;
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    };

    const token = this.getAccessToken();
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }

    if (config.body && typeof config.body === 'object') {
      config.body = JSON.stringify(config.body);
    }

    let response = await fetch(url, config);

    if (response.status === 401 && this.getRefreshToken()) {
      const refreshed = await this.refreshToken();
      if (refreshed) {
        config.headers['Authorization'] = `Bearer ${this.getAccessToken()}`;
        response = await fetch(url, config);
      } else {
        this.clearTokens();
        auth.updateUI();
        throw new Error('Сессия истекла. Войдите снова.');
      }
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const error = new Error(this.formatError(errorData) || `Ошибка ${response.status}`);
      error.status = response.status;
      error.data = errorData;
      throw error;
    }

    if (response.status === 204) return null;
    return response.json();
  },

  async refreshToken() {
    try {
      const response = await fetch(`${this.BASE_URL}/auth/token/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh: this.getRefreshToken() }),
      });
      if (response.ok) {
        const data = await response.json();
        this.setTokens(data.access, data.refresh);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  },

  formatError(data) {
    if (typeof data === 'string') return data;
    const messages = [];
    for (const [key, value] of Object.entries(data)) {
      if (Array.isArray(value)) {
        messages.push(`${key}: ${value.join(', ')}`);
      } else if (typeof value === 'string') {
        messages.push(value);
      } else if (typeof value === 'object') {
        messages.push(`${key}: ${JSON.stringify(value)}`);
      }
    }
    return messages.join('\n') || null;
  },

  register(data) {
    return this.request('/auth/register/', { method: 'POST', body: data });
  },

  login(data) {
    return this.request('/auth/token/', { method: 'POST', body: data });
  },

  getMe() {
    return this.request('/auth/me/');
  },

  getArticles(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/articles/${query ? '?' + query : ''}`);
  },

  getArticle(slug) {
    return this.request(`/articles/${slug}/`);
  },

  createArticle(data) {
    return this.request('/articles/', { method: 'POST', body: data });
  },

  updateArticle(slug, data) {
    return this.request(`/articles/${slug}/`, { method: 'PATCH', body: data });
  },

  deleteArticle(slug) {
    return this.request(`/articles/${slug}/`, { method: 'DELETE' });
  },

  getMyArticles(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/articles/my/${query ? '?' + query : ''}`);
  },

  likeArticle(slug) {
    return this.request(`/articles/${slug}/like/`, { method: 'POST' });
  },

  getComments(articleSlug) {
    return this.request(`/articles/${encodeURIComponent(articleSlug)}/comments/`);
  },

  createComment(articleSlug, data) {
    return this.request(`/articles/${encodeURIComponent(articleSlug)}/comments/`, {
      method: 'POST',
      body: data,
    });
  },

  deleteComment(articleSlug, commentId) {
    return this.request(`/articles/${encodeURIComponent(articleSlug)}/comments/${commentId}/`, {
      method: 'DELETE',
    });
  },

  getCategories() {
    return this.request('/categories/');
  },

  getCategory(slug) {
    return this.request(`/categories/${slug}/`);
  },

  getTags() {
    return this.request('/tags/');
  },

  getTag(slug) {
    return this.request(`/tags/${slug}/`);
  },

  getProfiles() {
    return this.request('/profiles/');
  },

  getProfile(id) {
    return this.request(`/profiles/${id}/`);
  },

  updateProfile(id, data) {
    return this.request(`/profiles/${id}/`, { method: 'PATCH', body: data });
  },
};
