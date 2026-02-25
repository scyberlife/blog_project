const toast = {
  show(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(100%)';
      el.style.transition = '0.3s ease';
      setTimeout(() => el.remove(), 300);
    }, 3500);
  },
  success(msg) { this.show(msg, 'success'); },
  error(msg) { this.show(msg, 'error'); },
  info(msg) { this.show(msg, 'info'); },
};

function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatDateShort(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
  });
}

function timeAgo(dateStr) {
  if (!dateStr) return '';
  const now = new Date();
  const date = new Date(dateStr);
  const seconds = Math.floor((now - date) / 1000);

  if (seconds < 60) return 'только что';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} мин назад`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} ч назад`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} дн назад`;
  return formatDateShort(dateStr);
}

function formatContent(text) {
  if (!text) return '';
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped
    .split('\n\n')
    .map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`)
    .join('');
}

function truncate(text, length = 200) {
  if (!text || text.length <= length) return text || '';
  return text.substring(0, length) + '...';
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function articleCard(article) {
  const tags = (article.tags || [])
    .map(t => `<span class="tag-badge">${escapeHtml(t.name)}</span>`)
    .join('');

  const category = article.category
    ? `<span class="category-badge">${escapeHtml(article.category.name)}</span>`
    : '';

  const authorName = escapeHtml(article.author.username);
  const initial = authorName[0].toUpperCase();

  return `
        <article class="article-card" onclick="router.navigate('article/${article.slug}')">
            <div class="article-card-header">
                <span class="avatar" style="width:28px;height:28px;font-size:0.7rem;">
                    ${initial}
                </span>
                <div>
                    <div class="article-card-author">${authorName}</div>
                    <div class="article-card-date">${timeAgo(article.published_at || article.created_at)}</div>
                </div>
                ${category}
            </div>
            <h2 class="article-card-title">${escapeHtml(article.title)}</h2>
            <p class="article-card-excerpt">${escapeHtml(article.excerpt || truncate(article.content))}</p>
            <div class="article-card-footer">
                ${tags}
                <span>👁 ${article.views_count || 0}</span>
                <span>❤️ ${article.likes_count || 0}</span>
                <span>💬 ${article.comments_count || 0}</span>
            </div>
        </article>
    `;
}

function pagination(data, currentPage, route = '') {
  currentPage = parseInt(currentPage);
  const totalPages = Math.ceil(data.count / 10);
  if (totalPages <= 1) return '';

  return `
        <div class="pagination">
            <button class="pagination-btn"
                ${!data.previous ? 'disabled' : ''}
                onclick="router.navigate('${route}', {page: ${currentPage - 1}})">
                ← Назад
            </button>
            <span class="pagination-info">Страница ${currentPage} из ${totalPages}</span>
            <button class="pagination-btn"
                ${!data.next ? 'disabled' : ''}
                onclick="router.navigate('${route}', {page: ${currentPage + 1}})">
                Вперёд →
            </button>
        </div>
    `;
}

function renderComments(comments, articleSlug) {
  if (!comments || !comments.length) {
    return '<p style="color:var(--text-muted)">Пока нет комментариев</p>';
  }

  return comments.map(c => {
    const isOwner = auth.currentUser && auth.currentUser.id === c.author.id;
    const authorName = escapeHtml(c.author.username);

    return `
            <div class="comment">
                <div class="comment-header">
                    <span class="avatar" style="width:24px;height:24px;font-size:0.65rem;">
                        ${authorName[0].toUpperCase()}
                    </span>
                    <span class="comment-author">${authorName}</span>
                    <span class="comment-date">${timeAgo(c.created_at)}</span>
                    ${isOwner ? `
                        <button class="btn btn-ghost btn-sm" style="margin-left:auto;font-size:0.75rem;color:var(--danger)"
                            onclick="deleteComment('${articleSlug}', ${c.id})">
                            Удалить
                        </button>
                    ` : ''}
                </div>
                <div class="comment-body">${escapeHtml(c.content)}</div>
                ${c.replies && c.replies.length ? `
                    <div class="comment-replies">
                        ${renderComments(c.replies, articleSlug)}
                    </div>
                ` : ''}
            </div>
        `;
  }).join('');
}

function loadingSpinner() {
  return '<div class="loading"><div class="spinner"></div></div>';
}

function emptyState(icon, text, subtext = '', actionHtml = '') {
  return `
        <div class="empty-state">
            <div class="empty-state-icon">${icon}</div>
            <div class="empty-state-text">${text}</div>
            ${subtext ? `<p style="color:var(--text-muted);margin-top:4px">${subtext}</p>` : ''}
            ${actionHtml ? `<div style="margin-top:16px">${actionHtml}</div>` : ''}
        </div>
    `;
}

async function homePage(_, params) {
  const app = document.getElementById('app');
  const page = params.page || 1;

  try {
    const requestParams = { status: 'published', page };

    if (params.category__slug) {
      requestParams.category__slug = params.category__slug;
    }

    if (params.search) {
      requestParams.search = params.search;
    }

    const data = await API.getArticles(requestParams);

    const filterInfo = params.category__slug
      ? `<span style="color:var(--primary)">Категория: ${escapeHtml(params.category__slug)}</span>
               <a href="#/" style="margin-left:12px;font-size:0.85rem">✕ Сбросить</a>`
      : '';

    if (!data.results.length) {
      app.innerHTML = `
                <div class="page-header">
                    <h1 class="page-title">Последние статьи</h1>
                    ${filterInfo}
                </div>
                ${emptyState(
        '📝',
        'Статей пока нет',
        'Станьте первым автором!',
        auth.isAuthenticated()
          ? '<button class="btn btn-primary" onclick="router.navigate(\'editor\')">Написать статью</button>'
          : ''
      )}
            `;
      return;
    }

    app.innerHTML = `
            <div class="page-header">
                <h1 class="page-title">Последние статьи</h1>
                <div style="display:flex;align-items:center;gap:16px;margin-top:8px">
                    <p class="page-subtitle">Всего: ${data.count} статей</p>
                    ${filterInfo}
                </div>
                <!-- Поиск -->
                <div style="margin-top:16px">
                    <form onsubmit="event.preventDefault(); searchArticles();" style="display:flex;gap:8px">
                        <input type="text" class="form-input" id="search-input"
                            placeholder="Поиск по статьям..."
                            value="${escapeHtml(params.search || '')}"
                            style="max-width:400px">
                        <button type="submit" class="btn btn-outline">Найти</button>
                        ${params.search ? '<a href="#/" class="btn btn-ghost">Сбросить</a>' : ''}
                    </form>
                </div>
            </div>
            <div class="articles-grid">
                ${data.results.map(articleCard).join('')}
            </div>
            ${pagination(data, page)}
        `;
  } catch (err) {
    app.innerHTML = emptyState('⚠️', err.message);
  }
}

function searchArticles() {
  const query = document.getElementById('search-input').value.trim();
  if (query) {
    router.navigate('', { search: query });
  } else {
    router.navigate('');
  }
}

async function articlePage({ slug }) {
  const app = document.getElementById('app');

  try {
    const article = await API.getArticle(slug);

    const tags = (article.tags || [])
      .map(t => `<span class="tag-badge">${escapeHtml(t.name)}</span>`)
      .join('');

    const isOwner = auth.currentUser && auth.currentUser.id === article.author.id;
    const authorName = escapeHtml(article.author.username);

    app.innerHTML = `
            <div class="article-detail">
                <div class="article-detail-header">
                    <h1 class="article-detail-title">${escapeHtml(article.title)}</h1>
                    <div class="article-meta">
                        <span class="avatar" style="width:32px;height:32px;font-size:0.75rem;">
                            ${authorName[0].toUpperCase()}
                        </span>
                        <span style="font-weight:500">${authorName}</span>
                        <span>•</span>
                        <span>${formatDate(article.published_at || article.created_at)}</span>
                        <span>•</span>
                        <span>👁 ${article.views_count} просмотров</span>
                        ${article.category ? `
                            <span class="category-badge" style="cursor:pointer"
                                onclick="router.navigate('', {category__slug: '${article.category.slug}'})">
                                ${escapeHtml(article.category.name)}
                            </span>
                        ` : ''}
                    </div>
                    ${tags ? `<div style="margin-top:12px">${tags}</div>` : ''}
                </div>

                <div class="article-content">${formatContent(article.content)}</div>

                <div class="article-actions">
                    <button class="like-btn ${article.is_liked ? 'liked' : ''}"
                        id="like-btn" onclick="toggleLike('${slug}')">
                        ❤️ <span id="likes-count">${article.likes_count}</span>
                    </button>

                    ${isOwner ? `
                        <button class="btn btn-outline btn-sm"
                            onclick="router.navigate('edit/${slug}')">
                            ✏️ Редактировать
                        </button>
                        <button class="btn btn-danger btn-sm"
                            onclick="deleteArticle('${slug}')">
                            🗑 Удалить
                        </button>
                    ` : ''}

                    <button class="btn btn-ghost btn-sm" onclick="shareArticle('${slug}', '${escapeHtml(article.title)}')"
                        style="margin-left:auto">
                        🔗 Поделиться
                    </button>
                </div>

                <div class="comments-section">
                    <h3 class="comments-title">
                        Комментарии (${article.comments ? article.comments.length : 0})
                    </h3>

                    ${auth.isAuthenticated() ? `
                        <div style="margin-bottom:24px">
                            <textarea id="comment-input" class="form-textarea" rows="3"
                                placeholder="Написать комментарий..."
                                style="min-height:80px"></textarea>
                            <div style="display:flex;justify-content:flex-end;margin-top:8px">
                                <button class="btn btn-primary btn-sm"
                                    onclick="addComment('${slug}')">
                                    Отправить
                                </button>
                            </div>
                        </div>
                    ` : `
                        <p style="color:var(--text-muted);margin-bottom:24px">
                            <a href="#/login">Войдите</a>, чтобы оставить комментарий
                        </p>
                    `}

                    <div id="comments-list">
                        ${renderComments(article.comments || [], slug)}
                    </div>
                </div>

                <div style="margin-top:40px;padding-top:20px;border-top:1px solid var(--border)">
                    <a href="#/" class="btn btn-ghost">← Вернуться к статьям</a>
                </div>
            </div>
        `;
  } catch (err) {
    app.innerHTML = emptyState('⚠️', 'Статья не найдена', err.message,
      '<a href="#/" class="btn btn-primary">На главную</a>');
  }
}

async function toggleLike(slug) {
  if (!auth.isAuthenticated()) {
    toast.error('Войдите, чтобы поставить лайк');
    router.navigate('login');
    return;
  }
  try {
    const data = await API.likeArticle(slug);
    document.getElementById('likes-count').textContent = data.likes_count;
    const btn = document.getElementById('like-btn');
    btn.classList.toggle('liked', data.status === 'liked');
  } catch (err) {
    toast.error(err.message);
  }
}

async function addComment(slug) {
  const input = document.getElementById('comment-input');
  const content = input.value.trim();
  if (!content) {
    toast.error('Введите текст комментария');
    return;
  }

  try {
    await API.createComment(slug, { content });
    toast.success('Комментарий добавлен');
    await articlePage({ slug });
  } catch (err) {
    toast.error(err.message);
  }
}

async function deleteComment(articleSlug, commentId) {
  if (!confirm('Удалить комментарий?')) return;
  try {
    await API.deleteComment(articleSlug, commentId);
    toast.success('Комментарий удалён');
    await articlePage({ slug: articleSlug });
  } catch (err) {
    toast.error(err.message);
  }
}

async function deleteArticle(slug) {
  if (!confirm('Удалить статью? Это действие нельзя отменить.')) return;
  try {
    await API.deleteArticle(slug);
    toast.success('Статья удалена');
    router.navigate('');
  } catch (err) {
    toast.error(err.message);
  }
}

function shareArticle(slug, title) {
  const url = `${window.location.origin}/#/article/${slug}`;
  if (navigator.share) {
    navigator.share({ title, url }).catch(() => { });
  } else {
    navigator.clipboard.writeText(url).then(() => {
      toast.success('Ссылка скопирована');
    }).catch(() => {
      toast.info(url);
    });
  }
}

async function categoriesPage() {
  const app = document.getElementById('app');

  try {
    const data = await API.getCategories();
    const categories = data.results || data;

    app.innerHTML = `
            <div class="page-header">
                <h1 class="page-title">Категории</h1>
                <p class="page-subtitle">${categories.length} категорий</p>
            </div>
            ${!categories.length
        ? emptyState('📂', 'Категорий пока нет', 'Администратор может создать их через панель управления')
        : `
                    <div class="categories-grid">
                        ${categories.map(c => `
                            <div class="category-card"
                                onclick="router.navigate('', {category__slug: '${c.slug}'})">
                                <div class="category-card-name">${escapeHtml(c.name)}</div>
                                <div class="category-card-count">${c.articles_count || 0} статей</div>
                                ${c.description
            ? `<p style="color:var(--text-secondary);font-size:0.88rem;margin-top:8px">${escapeHtml(c.description)}</p>`
            : ''}
                            </div>
                        `).join('')}
                    </div>
                `
      }
        `;
  } catch (err) {
    app.innerHTML = emptyState('⚠️', err.message);
  }
}

async function loginPage() {
  if (auth.isAuthenticated()) {
    router.navigate('');
    return;
  }

  const app = document.getElementById('app');
  app.innerHTML = `
        <div class="auth-page">
            <div class="auth-card">
                <h1 class="auth-title">Войти</h1>
                <p class="auth-subtitle">Введите данные для входа в аккаунт</p>
                <form id="login-form">
                    <div class="form-group">
                        <label class="form-label">Имя пользователя</label>
                        <input type="text" class="form-input" id="login-username"
                            required autofocus autocomplete="username">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Пароль</label>
                        <input type="password" class="form-input" id="login-password"
                            required autocomplete="current-password">
                    </div>
                    <div id="login-error" class="form-error" style="margin-bottom:16px"></div>
                    <button type="submit" class="btn btn-primary btn-block btn-lg" id="login-btn">
                        Войти
                    </button>
                </form>
                <div class="auth-footer">
                    Нет аккаунта? <a href="#/register">Зарегистрироваться</a>
                </div>
            </div>
        </div>
    `;

  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById('login-error');
    const btn = document.getElementById('login-btn');
    errorEl.textContent = '';
    btn.disabled = true;
    btn.textContent = 'Вход...';

    try {
      const username = document.getElementById('login-username').value.trim();
      const password = document.getElementById('login-password').value;
      await auth.login(username, password);
    } catch (err) {
      errorEl.textContent = 'Неверное имя пользователя или пароль';
      btn.disabled = false;
      btn.textContent = 'Войти';
    }
  });
}

async function registerPage() {
  if (auth.isAuthenticated()) {
    router.navigate('');
    return;
  }

  const app = document.getElementById('app');
  app.innerHTML = `
        <div class="auth-page">
            <div class="auth-card">
                <h1 class="auth-title">Регистрация</h1>
                <p class="auth-subtitle">Создайте аккаунт для публикации статей</p>
                <form id="register-form">
                    <div class="form-group">
                        <label class="form-label">Имя пользователя</label>
                        <input type="text" class="form-input" id="reg-username"
                            required autofocus autocomplete="username"
                            minlength="3" maxlength="30">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Email</label>
                        <input type="email" class="form-input" id="reg-email"
                            required autocomplete="email">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Пароль</label>
                        <input type="password" class="form-input" id="reg-password"
                            required autocomplete="new-password" minlength="8">
                        <p style="color:var(--text-muted);font-size:0.8rem;margin-top:4px">
                            Минимум 8 символов
                        </p>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Подтвердите пароль</label>
                        <input type="password" class="form-input" id="reg-password2"
                            required autocomplete="new-password">
                    </div>
                    <div id="register-error" class="form-error" style="margin-bottom:16px"></div>
                    <button type="submit" class="btn btn-primary btn-block btn-lg" id="register-btn">
                        Создать аккаунт
                    </button>
                </form>
                <div class="auth-footer">
                    Уже есть аккаунт? <a href="#/login">Войти</a>
                </div>
            </div>
        </div>
    `;

  document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById('register-error');
    const btn = document.getElementById('register-btn');
    errorEl.textContent = '';

    const password = document.getElementById('reg-password').value;
    const password2 = document.getElementById('reg-password2').value;

    if (password !== password2) {
      errorEl.textContent = 'Пароли не совпадают';
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Создание...';

    try {
      await auth.register(
        document.getElementById('reg-username').value.trim(),
        document.getElementById('reg-email').value.trim(),
        password,
        password2
      );
    } catch (err) {
      errorEl.textContent = err.message;
      btn.disabled = false;
      btn.textContent = 'Создать аккаунт';
    }
  });
}

async function editorPage({ slug } = {}) {
  if (!auth.isAuthenticated()) {
    toast.error('Войдите, чтобы писать статьи');
    router.navigate('login');
    return;
  }

  const app = document.getElementById('app');
  let article = null;
  let categories = [];
  let tags = [];

  try {
    const [catData, tagData] = await Promise.all([
      API.getCategories(),
      API.getTags(),
    ]);
    categories = catData.results || catData;
    tags = tagData.results || tagData;

    if (slug) {
      article = await API.getArticle(slug);
      if (article.author.id !== auth.currentUser.id) {
        toast.error('Вы не можете редактировать чужую статью');
        router.navigate('');
        return;
      }
    }
  } catch (err) {
    app.innerHTML = emptyState('⚠️', err.message);
    return;
  }

  const selectedTags = article ? article.tags.map(t => t.id) : [];

  app.innerHTML = `
        <div class="editor-page">
            <div class="page-header">
                <h1 class="page-title">${article ? 'Редактировать статью' : 'Новая статья'}</h1>
            </div>

            <form id="editor-form">
                <div class="form-group">
                    <input type="text" class="editor-title-input" id="editor-title"
                        placeholder="Заголовок статьи..."
                        value="${article ? escapeHtml(article.title) : ''}"
                        required autofocus>
                </div>

                <div class="editor-toolbar">
                    <div class="form-group" style="flex:1;margin-bottom:0">
                        <label class="form-label">Категория</label>
                        <select class="form-select" id="editor-category">
                            <option value="">Без категории</option>
                            ${categories.map(c => `
                                <option value="${c.id}"
                                    ${article && article.category && article.category.id === c.id ? 'selected' : ''}>
                                    ${escapeHtml(c.name)}
                                </option>
                            `).join('')}
                        </select>
                    </div>
                    <div class="form-group" style="flex:1;margin-bottom:0">
                        <label class="form-label">Статус</label>
                        <select class="form-select" id="editor-status">
                            <option value="draft"
                                ${article && article.status === 'draft' ? 'selected' : ''}>
                                Черновик
                            </option>
                            <option value="published"
                                ${article && article.status === 'published' ? 'selected' : ''}>
                                Опубликовать
                            </option>
                        </select>
                    </div>
                </div>

                ${tags.length ? `
                    <div class="form-group">
                        <label class="form-label">Теги</label>
                        <div style="display:flex;flex-wrap:wrap;gap:10px;">
                            ${tags.map(t => `
                                <label style="cursor:pointer;display:flex;align-items:center;gap:4px;
                                    padding:4px 10px;border:1px solid var(--border);border-radius:20px;
                                    font-size:0.85rem;transition:all 0.2s">
                                    <input type="checkbox" value="${t.id}" class="tag-checkbox"
                                        ${selectedTags.includes(t.id) ? 'checked' : ''}
                                        style="accent-color:var(--primary)">
                                    ${escapeHtml(t.name)}
                                </label>
                            `).join('')}
                        </div>
                    </div>
                ` : ''}

                <div class="form-group">
                    <label class="form-label">Краткое описание (необязательно)</label>
                    <input type="text" class="form-input" id="editor-excerpt"
                        placeholder="Краткое описание для превью..."
                        maxlength="300"
                        value="${article ? escapeHtml(article.excerpt || '') : ''}">
                </div>

                <div class="form-group">
                    <label class="form-label">Содержание</label>
                    <textarea class="form-textarea" id="editor-content"
                        placeholder="Текст вашей статьи..."
                        style="min-height:400px"
                        required>${article ? escapeHtml(article.content) : ''}</textarea>
                </div>

                <div id="editor-error" class="form-error" style="margin-bottom:16px"></div>

                <div style="display:flex;gap:12px;align-items:center">
                    <button type="submit" class="btn btn-primary btn-lg" id="editor-submit">
                        ${article ? 'Сохранить изменения' : 'Опубликовать'}
                    </button>
                    <button type="button" class="btn btn-outline btn-lg" onclick="history.back()">
                        Отмена
                    </button>
                    ${article ? `
                        <button type="button" class="btn btn-danger btn-sm" style="margin-left:auto"
                            onclick="deleteArticle('${slug}')">
                            🗑 Удалить
                        </button>
                    ` : ''}
                </div>
            </form>
        </div>
    `;

  document.getElementById('editor-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById('editor-error');
    const btn = document.getElementById('editor-submit');
    errorEl.textContent = '';
    btn.disabled = true;
    btn.textContent = 'Сохранение...';

    const tagIds = Array.from(document.querySelectorAll('.tag-checkbox:checked'))
      .map(el => parseInt(el.value));

    const categoryVal = document.getElementById('editor-category').value;

    const payload =

    {
      title: document.getElementById('editor-title').value.trim(),
      content: document.getElementById('editor-content').value,
      excerpt: document.getElementById('editor-excerpt').value.trim(),
      status: document.getElementById('editor-status').value,
      category_id: categoryVal ? parseInt(categoryVal) : null,
      tag_ids: tagIds,
    };

    if (!payload.title) {
      errorEl.textContent = 'Введите заголовок';
      btn.disabled = false;
      btn.textContent = article ? 'Сохранить изменения' : 'Опубликовать';
      return;
    }

    try {
      let result;
      if (article) {
        result = await API.updateArticle(slug, payload);
        toast.success('Статья обновлена');
      } else {
        result = await API.createArticle(payload);
        toast.success('Статья создана!');
      }
      router.navigate(`article/${result.slug}`);
    } catch (err) {
      errorEl.textContent = err.message;
      btn.disabled = false;
      btn.textContent = article ? 'Сохранить изменения' : 'Опубликовать';
    }
  });

}
async function myArticlesPage() {
  if (!auth.isAuthenticated()) {
    router.navigate('login');
    return;
  }

  const app = document.getElementById('app');

  try {
    const data = await API.getMyArticles();

    app.innerHTML = `
        <div class="page-header">
            <div style="display:flex;justify-content:space-between;align-items:center">
                <div>
                    <h1 class="page-title">Мои статьи</h1>
                    <p class="page-subtitle">${data.count || 0} статей</p>
                </div>
                <button class="btn btn-primary" onclick="router.navigate('editor')">
                    ✚ Новая статья
                </button>
            </div>
        </div>
        ${!data.results.length
        ? emptyState(
          '✍️',
          'У вас пока нет статей',
          'Напишите свою первую статью!',
          '<button class="btn btn-primary" onclick="router.navigate(\'editor\')">Написать статью</button>'
        )
        : `
                <div class="articles-grid">
                    ${data.results.map(a => {
          const statusStyle = a.status === 'published'
            ? 'background:rgba(46,164,79,0.15);color:var(--success)'
            : 'background:rgba(212,160,23,0.15);color:var(--warning)';
          const statusText = a.status === 'published' ? 'Опубликовано' : 'Черновик';

          return `
                            <div class="article-card" style="cursor:default">
                                <div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:12px">
                                    <div style="flex:1;min-width:0">
                                        <h2 class="article-card-title" style="margin-bottom:4px">
                                            <a href="#/article/${a.slug}" style="color:var(--text)">
                                                ${escapeHtml(a.title)}
                                            </a>
                                        </h2>
                                        <div style="display:flex;gap:12px;font-size:0.82rem;color:var(--text-muted)">
                                            <span>${formatDate(a.created_at)}</span>
                                            <span>👁 ${a.views_count || 0}</span>
                                            <span>❤️ ${a.likes_count || 0}</span>
                                            <span>💬 ${a.comments_count || 0}</span>
                                        </div>
                                    </div>
                                    <span class="tag-badge" style="${statusStyle}">
                                        ${statusText}
                                    </span>
                                </div>
                                <p class="article-card-excerpt">
                                    ${escapeHtml(a.excerpt || truncate(a.content))}
                                </p>
                                <div style="display:flex;gap:8px;margin-top:16px">
                                    <button class="btn btn-outline btn-sm"
                                        onclick="router.navigate('edit/${a.slug}')">
                                        ✏️ Редактировать
                                    </button>
                                    <button class="btn btn-danger btn-sm"
                                        onclick="deleteArticle('${a.slug}')">
                                        🗑 Удалить
                                    </button>
                                    ${a.status === 'draft' ? `
                                        <button class="btn btn-ghost btn-sm" style="color:var(--success)"
                                            onclick="publishArticle('${a.slug}')">
                                            🚀 Опубликовать
                                        </button>
                                    ` : ''}
                                </div>
                            </div>
                        `;
        }).join('')}
                </div>
            `
      }
    `;
  } catch (err) {
    app.innerHTML = emptyState('⚠️', err.message);
  }

}
async function publishArticle(slug) {
  try {
    await API.updateArticle(slug, { status: 'published' });
    toast.success('Статья опубликована!');
    await myArticlesPage();
  } catch (err) {
    toast.error(err.message);
  }
}
async function profilePage() {
  if (!auth.isAuthenticated()) {
    router.navigate('login');
    return;
  }

  const app = document.getElementById('app');
  const user = auth.currentUser;

  let profile = null;
  try {
    const profiles = await API.getProfiles();
    const list = profiles.results || profiles;
    profile = list.find(p => p.user.id === user.id);
  } catch { /* ignore */ }

  app.innerHTML = `
    <div class="editor-page">
        <div class="page-header">
            <h1 class="page-title">Профиль</h1>
        </div>

        <div class="auth-card" style="max-width:100%;background:var(--bg-card);border:1px solid var(--border);border-radius:var(--radius-lg);padding:40px">
            <div style="display:flex;align-items:center;gap:20px;margin-bottom:32px">
                <span class="avatar" style="width:72px;height:72px;font-size:1.8rem">
                    ${user.username[0].toUpperCase()}
                </span>
                <div>
                    <h2 style="font-size:1.3rem;font-weight:600">${escapeHtml(user.username)}</h2>
                    <p style="color:var(--text-muted)">${escapeHtml(user.email || '')}</p>
                    <p style="color:var(--text-muted);font-size:0.85rem">
                        На платформе с ${formatDate(user.date_joined)} • ${user.articles_count || 0} статей
                    </p>
                </div>
            </div>

            ${profile ? `
                <form id="profile-form">
                    <div class="form-group">
                        <label class="form-label">О себе</label>
                        <textarea class="form-textarea" id="profile-bio" rows="3"
                            style="min-height:80px"
                            placeholder="Расскажите о себе..."
                            maxlength="500">${escapeHtml(profile.bio || '')}</textarea>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Местоположение</label>
                        <input type="text" class="form-input" id="profile-location"
                            placeholder="Город, страна"
                            value="${escapeHtml(profile.location || '')}">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Сайт</label>
                        <input type="url" class="form-input" id="profile-website"
                            placeholder="https://example.com"
                            value="${escapeHtml(profile.website || '')}">
                    </div>
                    <div id="profile-error" class="form-error" style="margin-bottom:16px"></div>
                    <button type="submit" class="btn btn-primary" id="profile-btn">
                        Сохранить профиль
                    </button>
                </form>
            ` : '<p style="color:var(--text-muted)">Профиль не найден</p>'}
        </div>
    </div>
`;

  if (profile) {
    document.getElementById('profile-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('profile-btn');
      btn.disabled = true;
      btn.textContent = 'Сохранение...';

      try {
        await API.updateProfile(profile.id, {
          bio: document.getElementById('profile-bio').value,
          location: document.getElementById('profile-location').value,
          website: document.getElementById('profile-website').value,
        });
        toast.success('Профиль обновлён');
      } catch (err) {
        toast.error(err.message);
      }

      btn.disabled = false;
      btn.textContent = 'Сохранить профиль';
    });
  }

}
router.register('/', homePage);
router.register('/login', loginPage);
router.register('/register', registerPage);
router.register('/categories', categoriesPage);
router.register('/article/:slug', articlePage);
router.register('/editor', editorPage);
router.register('/edit/:slug', editorPage);
router.register('/my-articles', myArticlesPage);
router.register('/profile', profilePage);
document.addEventListener('click', (e) => {
  const dropdown = document.getElementById('user-dropdown');
  const trigger = document.getElementById('user-menu-btn');

  if (trigger && trigger.contains(e.target)) {
    e.stopPropagation();
    dropdown.classList.toggle('open');
  } else if (dropdown) {
    dropdown.classList.remove('open');
  }

});
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.shiftKey && e.key === 'N') {
    e.preventDefault();
    if (auth.isAuthenticated()) {
      router.navigate('editor');
    }
  }
});
(async () => {
  await auth.init();
  router.init();
})();
