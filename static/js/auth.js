const auth = {
  currentUser: null,

  async init() {
    if (API.getAccessToken()) {
      try {
        this.currentUser = await API.getMe();
      } catch {
        try {
          const refreshed = await API.refreshToken();
          if (refreshed) {
            this.currentUser = await API.getMe();
          } else {
            API.clearTokens();
            this.currentUser = null;
          }
        } catch {
          API.clearTokens();
          this.currentUser = null;
        }
      }
    }
    this.updateUI();
  },

  isAuthenticated() {
    return !!this.currentUser;
  },

  updateUI() {
    const guestEl = document.getElementById('guest-actions');
    const userEl = document.getElementById('user-actions');
    const nameEl = document.getElementById('user-display-name');
    const avatarEl = document.getElementById('user-avatar');

    if (!guestEl || !userEl) return;

    if (this.currentUser) {
      guestEl.style.display = 'none';
      userEl.style.display = 'flex';
      if (nameEl) {
        nameEl.textContent = this.currentUser.username;
      }
      if (avatarEl) {
        avatarEl.textContent = this.currentUser.username[0].toUpperCase();
      }
    } else {
      guestEl.style.display = 'flex';
      userEl.style.display = 'none';
    }
  },

  async login(username, password) {
    const data = await API.login({ username, password });
    API.setTokens(data.access, data.refresh);
    this.currentUser = await API.getMe();
    this.updateUI();
    toast.success(`Добро пожаловать, ${this.currentUser.username}!`);
    router.navigate('');
  },

  async register(username, email, password, password2) {
    await API.register({ username, email, password, password2 });
    await this.login(username, password);
    toast.success('Аккаунт успешно создан!');
  },

  logout() {
    API.clearTokens();
    this.currentUser = null;
    this.updateUI();

    const dropdown = document.getElementById('user-dropdown');
    if (dropdown) {
      dropdown.classList.remove('open');
    }

    toast.info('Вы вышли из аккаунта');
    router.navigate('');
  },

  requireAuth() {
    if (!this.isAuthenticated()) {
      toast.error('Необходимо войти в аккаунт');
      router.navigate('login');
      return false;
    }
    return true;
  },

  getUserId() {
    return this.currentUser ? this.currentUser.id : null;
  },

  getUsername() {
    return this.currentUser ? this.currentUser.username : null;
  },

  isOwner(authorId) {
    return this.currentUser && this.currentUser.id === authorId;
  },
};
