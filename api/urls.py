from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r'profiles', views.ProfileViewSet)
router.register(r'categories', views.CategoryViewSet)
router.register(r'tags', views.TagViewSet)
router.register(r'articles', views.ArticleViewSet, basename='article')

urlpatterns = [
    path('auth/register/', views.RegisterView.as_view(), name='register'),
    path('auth/me/', views.CurrentUserView.as_view(), name='current-user'),
    path('articles/<slug:article_slug>/comments/',
         views.CommentViewSet.as_view({'get': 'list', 'post': 'create'}),
         name='article-comments'),
    path('articles/<slug:article_slug>/comments/<int:pk>/',
         views.CommentViewSet.as_view({'get': 'retrieve', 'patch': 'partial_update', 'delete': 'destroy'}),
         name='article-comment-detail'),
    path('', include(router.urls)),
]
