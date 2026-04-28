package middleware

import (
	"net/http"
	"strings"

	"ordering-system/models"

	"github.com/gin-gonic/gin"
	"github.com/jinzhu/gorm"
)

// 简单的认证中间件（实际项目中应该使用 JWT）
// 这里使用 Basic Auth 或简单的 token 验证

type UserContext struct {
	ID       uint
	Username string
	Role     string
	WindowID *uint
}

func AuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		// 获取 Authorization 头
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "未授权访问"})
			c.Abort()
			return
		}

		// 解析 token（这里简化处理，实际应该使用 JWT）
		// 格式：Bearer <username>:<password>
		parts := strings.SplitN(authHeader, " ", 2)
		if len(parts) != 2 || parts[0] != "Bearer" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "无效的认证格式"})
			c.Abort()
			return
		}

		// 这里简化处理，直接使用 username 作为 token
		// 实际项目中应该验证 JWT token
		username := parts[1]

		// 查找用户
		var user models.User
		if err := models.DB.Where("username = ?", username).First(&user).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusUnauthorized, gin.H{"error": "用户不存在"})
			} else {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器错误"})
			}
			c.Abort()
			return
		}

		// 将用户信息存入上下文
		c.Set("user", &UserContext{
			ID:       user.ID,
			Username: user.Username,
			Role:     user.Role,
			WindowID: user.WindowID,
		})

		c.Next()
	}
}

// 学生端认证中间件
func StudentAuth() gin.HandlerFunc {
	return func(c *gin.Context) {
		AuthMiddleware()(c)
		if c.IsAborted() {
			return
		}

		user, exists := c.Get("user")
		if !exists {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "未授权访问"})
			c.Abort()
			return
		}

		userCtx := user.(*UserContext)
		if userCtx.Role != models.RoleStudent {
			c.JSON(http.StatusForbidden, gin.H{"error": "权限不足"})
			c.Abort()
			return
		}

		c.Next()
	}
}

// 窗口端认证中间件
func WindowAuth() gin.HandlerFunc {
	return func(c *gin.Context) {
		AuthMiddleware()(c)
		if c.IsAborted() {
			return
		}

		user, exists := c.Get("user")
		if !exists {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "未授权访问"})
			c.Abort()
			return
		}

		userCtx := user.(*UserContext)
		if userCtx.Role != models.RoleWindow {
			c.JSON(http.StatusForbidden, gin.H{"error": "权限不足"})
			c.Abort()
			return
		}

		c.Next()
	}
}

// 管理后台认证中间件
func AdminAuth() gin.HandlerFunc {
	return func(c *gin.Context) {
		AuthMiddleware()(c)
		if c.IsAborted() {
			return
		}

		user, exists := c.Get("user")
		if !exists {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "未授权访问"})
			c.Abort()
			return
		}

		userCtx := user.(*UserContext)
		if userCtx.Role != models.RoleAdmin {
			c.JSON(http.StatusForbidden, gin.H{"error": "权限不足"})
			c.Abort()
			return
		}

		c.Next()
	}
}
