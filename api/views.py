from rest_framework import viewsets, generics, status, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from django.contrib.auth.models import User
from django_filters.rest_framework import DjangoFilterBackend

from .models import Profile, Category, Tag, Article, Comment, Like
from .serializers import (
    RegisterSerializer, UserSerializer, ProfileSerializer,
    CategorySerializer, TagSerializer,
    ArticleListSerializer, ArticleDetailSerializer, ArticleCreateUpdateSerializer,
    CommentSerializer,
)
from .permissions import IsAuthorOrReadOnly, IsProfileOwner


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = [permissions.AllowAny]
    serializer_class = RegisterSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response({
            'message': 'Пользователь успешно создан',
            'user': UserSerializer(user).data
        }, status=status.HTTP_201_CREATED)


class CurrentUserView(generics.RetrieveAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user


class ProfileViewSet(viewsets.ModelViewSet):
    queryset = Profile.objects.select_related('user').all()
    serializer_class = ProfileSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsProfileOwner]
    http_method_names = ['get', 'patch', 'head']  


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    lookup_field = 'slug'
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [permissions.IsAdminUser()]
        return super().get_permissions()


class TagViewSet(viewsets.ModelViewSet):
    queryset = Tag.objects.all()
    serializer_class = TagSerializer
    lookup_field = 'slug'
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [permissions.IsAdminUser()]
        return super().get_permissions()


class ArticleViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsAuthorOrReadOnly]
    lookup_field = 'slug'
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['status', 'category__slug', 'author__username', 'featured']
    search_fields = ['title', 'content']
    ordering_fields = ['created_at', 'views_count', 'published_at']

    def get_queryset(self):
        qs = Article.objects.select_related('author', 'category').prefetch_related('tags', 'likes')
        if not self.request.user.is_authenticated:
            return qs.filter(status='published')
        if self.request.user.is_staff:
            return qs
        return qs.filter(
            models.Q(status='published') | models.Q(author=self.request.user)
        )

    def get_serializer_class(self):
        if self.action == 'list':
            return ArticleListSerializer
        if self.action in ['create', 'update', 'partial_update']:
            return ArticleCreateUpdateSerializer
        return ArticleDetailSerializer

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.views_count += 1
        instance.save(update_fields=['views_count'])
        serializer = self.get_serializer(instance)
        return Response(serializer.data)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def like(self, request, slug=None):
        article = self.get_object()
        like, created = Like.objects.get_or_create(article=article, user=request.user)
        if not created:
            like.delete()
            return Response({'status': 'unliked', 'likes_count': article.likes.count()})
        return Response({'status': 'liked', 'likes_count': article.likes.count()})

    @action(detail=False, methods=['get'])
    def my(self, request):
        """Мои статьи (включая черновики)"""
        if not request.user.is_authenticated:
            return Response(status=status.HTTP_401_UNAUTHORIZED)
        articles = Article.objects.filter(author=request.user)
        page = self.paginate_queryset(articles)
        serializer = ArticleListSerializer(page, many=True, context={'request': request})
        return self.get_paginated_response(serializer.data)


from django.db import models



class CommentViewSet(viewsets.ModelViewSet):
    serializer_class = CommentSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsAuthorOrReadOnly]

    def get_queryset(self):
        return Comment.objects.filter(
            article__slug=self.kwargs['article_slug'],
            is_active=True,
            parent=None
        ).select_related('author')

    def perform_create(self, serializer):
        article = Article.objects.get(slug=self.kwargs['article_slug'])
        serializer.save(author=self.request.user, article=article)
