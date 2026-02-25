from rest_framework import serializers
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.utils import timezone
from .models import Profile, Category, Tag, Article, Comment, Like


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])
    password2 = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'password', 'password2']

    def validate(self, attrs):
        if attrs['password'] != attrs['password2']:
            raise serializers.ValidationError({'password': 'Пароли не совпадают'})
        return attrs

    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError('Пользователь с таким email уже существует')
        return value

    def create(self, validated_data):
        validated_data.pop('password2')
        user = User.objects.create_user(**validated_data)
        return user


class UserSerializer(serializers.ModelSerializer):
    articles_count = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'date_joined', 'articles_count']

    def get_articles_count(self, obj):
        return obj.articles.filter(status='published').count()


class ProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = Profile
        fields = ['id', 'user', 'bio', 'avatar_url', 'location', 'website', 'created_at']

class CategorySerializer(serializers.ModelSerializer):
    articles_count = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ['id', 'name', 'slug', 'description', 'articles_count']
        read_only_fields = ['slug']

    def get_articles_count(self, obj):
        return obj.articles.filter(status='published').count()


class TagSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tag
        fields = ['id', 'name', 'slug']
        read_only_fields = ['slug']


class CommentSerializer(serializers.ModelSerializer):
    author = UserSerializer(read_only=True)
    replies = serializers.SerializerMethodField()

    class Meta:
        model = Comment
        fields = [
            'id', 'article', 'author', 'parent', 'content',
            'is_active', 'created_at', 'updated_at', 'replies'
        ]
        read_only_fields = ['author', 'is_active', 'article']

    def get_replies(self, obj):
        if obj.replies.exists():
            return CommentSerializer(
                obj.replies.filter(is_active=True), many=True
            ).data
        return []


# ===== ARTICLES =====

class ArticleListSerializer(serializers.ModelSerializer):
    """Сериализатор для списка статей (облегчённый)"""
    author = UserSerializer(read_only=True)
    category = CategorySerializer(read_only=True)
    tags = TagSerializer(many=True, read_only=True)
    likes_count = serializers.SerializerMethodField()
    comments_count = serializers.SerializerMethodField()

    class Meta:
        model = Article
        fields = [
            'id', 'title', 'slug', 'author', 'category', 'tags',
            'excerpt', 'status', 'featured', 'views_count',
            'likes_count', 'comments_count', 'created_at', 'published_at'
        ]

    def get_likes_count(self, obj):
        return obj.likes.count()

    def get_comments_count(self, obj):
        return obj.comments.filter(is_active=True).count()


class ArticleDetailSerializer(serializers.ModelSerializer):
    """Полный сериализатор для одной статьи"""
    author = UserSerializer(read_only=True)
    category = CategorySerializer(read_only=True)
    tags = TagSerializer(many=True, read_only=True)
    comments = serializers.SerializerMethodField()
    likes_count = serializers.SerializerMethodField()
    is_liked = serializers.SerializerMethodField()

    class Meta:
        model = Article
        fields = [
            'id', 'title', 'slug', 'author', 'category', 'tags',
            'content', 'excerpt', 'status', 'featured', 'views_count',
            'likes_count', 'is_liked', 'comments', 'created_at',
            'updated_at', 'published_at'
        ]

    def get_comments(self, obj):
        comments = obj.comments.filter(is_active=True, parent=None)
        return CommentSerializer(comments, many=True).data

    def get_likes_count(self, obj):
        return obj.likes.count()

    def get_is_liked(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.likes.filter(user=request.user).exists()
        return False


class ArticleCreateUpdateSerializer(serializers.ModelSerializer):
    """Сериализатор для создания/обновления статьи"""
    category_id = serializers.IntegerField(required=False, allow_null=True)
    tag_ids = serializers.ListField(
        child=serializers.IntegerField(), required=False, write_only=True
    )

    class Meta:
        model = Article
        fields = [
            'id', 'title', 'slug', 'content', 'excerpt', 'status',
            'featured', 'category_id', 'tag_ids'
        ]
        read_only_fields = ['slug']

    def validate_title(self, value):
        if len(value.strip()) < 3:
            raise serializers.ValidationError('Заголовок должен быть минимум 3 символа')
        return value.strip()

    def validate_content(self, value):
        if len(value.strip()) < 10:
            raise serializers.ValidationError('Содержание должно быть минимум 10 символов')
        return value

    def validate_category_id(self, value):
        if value is not None:
            if not Category.objects.filter(id=value).exists():
                raise serializers.ValidationError('Категория не найдена')
        return value

    def validate_tag_ids(self, value):
        if value:
            existing = Tag.objects.filter(id__in=value).count()
            if existing != len(value):
                raise serializers.ValidationError('Один или несколько тегов не найдены')
        return value

    def create(self, validated_data):
        tag_ids = validated_data.pop('tag_ids', [])
        category_id = validated_data.pop('category_id', None)

        if category_id:
            validated_data['category_id'] = category_id

        if validated_data.get('status') == 'published':
            validated_data['published_at'] = timezone.now()

        article = Article.objects.create(**validated_data)
        if tag_ids:
            article.tags.set(tag_ids)
        return article

    def update(self, instance, validated_data):
        tag_ids = validated_data.pop('tag_ids', None)
        category_id = validated_data.pop('category_id', None)

        if category_id is not None:
            instance.category_id = category_id

        if validated_data.get('status') == 'published' and instance.status == 'draft':
            validated_data['published_at'] = timezone.now()

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if tag_ids is not None:
            instance.tags.set(tag_ids)
        return instance
