from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework import status
from .models import Article, Category, Tag


class AuthTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_register(self):
        data = {
            'username': 'testuser',
            'email': 'test@example.com',
            'password': 'StrongPass123!',
            'password2': 'StrongPass123!'
        }
        response = self.client.post('/api/auth/register/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(User.objects.filter(username='testuser').exists())

    def test_login(self):
        User.objects.create_user(username='testuser', password='StrongPass123!')
        response = self.client.post('/api/auth/token/', {
            'username': 'testuser',
            'password': 'StrongPass123!'
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)


class ArticleTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(username='author', password='StrongPass123!')
self.category = Category.objects.create(name='Tech')
self.client.force_authenticate(user=self.user)

def test_create_article(self):
    data = {
        'title': 'Test Article',
        'content': 'Some content here',
        'status': 'published',
        'category_id': self.category.id
    }
    response = self.client.post('/api/articles/', data)
    self.assertEqual(response.status_code, status.HTTP_201_CREATED)

def test_list_articles(self):
    Article.objects.create(
        title='Published', content='Content',
        author=self.user, status='published'
    )
    Article.objects.create(
        title='Draft', content='Content',
        author=self.user, status='draft'
    )
    self.client.force_authenticate(user=None)
    response = self.client.get('/api/articles/')
    self.assertEqual(response.status_code, status.HTTP_200_OK)
    # Анонимные видят только опубликованные
    self.assertEqual(response.data['count'], 1)

def test_like_toggle(self):
    article = Article.objects.create(
        title='Likeable', content='Content',
        author=self.user, status='published'
    )
    # Like
    response = self.client.post(f'/api/articles/{article.slug}/like/')
    self.assertEqual(response.data['status'], 'liked')
    # Unlike
    response = self.client.post(f'/api/articles/{article.slug}/like/')
    self.assertEqual(response.data['status'], 'unliked')
