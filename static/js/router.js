const router = {
  routes: {},
  currentRoute: null,
  previousRoute: null,

  register(path, handler) {
    this.routes[path] = handler;
  },

  navigate(path, params = {}) {
    if (path.startsWith('/')) {
      path = path.slice(1);
    }
    const query = Object.entries(params)
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');
    window.location.hash = `/${path}${query ? '?' + query : ''}`;
  },

  getParams() {
    const hash = window.location.hash.slice(1);
    const [, queryString] = hash.split('?');
    if (!queryString) return {};
    const params = {};
    for (const [key, value] of new URLSearchParams(queryString)) {
      params[key] = decodeURIComponent(value);
    }
    return params;
  },

  getPath() {
    const hash = window.location.hash.slice(1) || '/';
    const [path] = hash.split('?');
    return path;
  },

  matchRoute(path) {
    for (const [pattern, handler] of Object.entries(this.routes)) {
      const paramNames = [];
      const regexStr = pattern.replace(/:(\w+)/g, (_, name) => {
        paramNames.push(name);
        return '([^/]+)';
      });

      const regex = new RegExp('^' + regexStr + '$');
      const match = path.match(regex);

      if (match) {
        const params = {};
        paramNames.forEach((name, i) => {
          params[name] = decodeURIComponent(match[i + 1]);
        });
        return { handler, params };
      }
    }
    return null;
  },

  async resolve() {
    const path = this.getPath();
    const queryParams = this.getParams();
    const app = document.getElementById('app');

    if (!app) return;

    this.previousRoute = this.currentRoute;
    this.currentRoute = path;

    this.updateActiveNav(path);

    const match = this.matchRoute(path);

    if (match) {
      app.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

      window.scrollTo({ top: 0, behavior: 'smooth' });

      try {
        await match.handler(match.params, queryParams);
      } catch (err) {
        console.error('Route error:', err);
        app.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-state-icon">⚠️</div>
                        <div class="empty-state-text">${err.message || 'Произошла ошибка'}</div>
                        <div style="margin-top:16px">
                            <a href="#/" class="btn btn-primary">На главную</a>
                            <button class="btn btn-outline" style="margin-left:8px"
                                onclick="location.reload()">
                                Обновить
                            </button>
                        </div>
                    </div>
                `;
      }
    } else {
      app.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">🔍</div>
                    <div class="empty-state-text">Страница не найдена</div>
                    <p style="color:var(--text-muted);margin-top:4px">
                        Запрашиваемая страница не существует
                    </p>
                    <div style="margin-top:16px">
                        <a href="#/" class="btn btn-primary">На главную</a>
                    </div>
                </div>
            `;
    }
  },

  updateActiveNav(path) {
    document.querySelectorAll('.nav-link').forEach(link => {
      link.classList.remove('active');
      const route = link.getAttribute('data-route');
      if (route === 'home' && path === '/') {
        link.classList.add('active');
      } else if (route === 'categories' && path === '/categories') {
        link.classList.add('active');
      }
    });
  },

  back() {
    if (this.previousRoute) {
      window.history.back();
    } else {
      this.navigate('');
    }
  },

  init() {
    window.addEventListener('hashchange', () => this.resolve());

    if (!window.location.hash) {
      window.location.hash = '#/';
    } else {
      this.resolve();
    }
  },
};
