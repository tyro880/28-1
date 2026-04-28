package handlers

import (
	"net/http"
	"strconv"
	"time"

	"ordering-system/models"

	"github.com/gin-gonic/gin"
	"github.com/jinzhu/gorm"
	"golang.org/x/crypto/bcrypt"
)

// 获取管理后台统计数据
func GetAdminStats(c *gin.Context) {
	// 获取今天的开始和结束时间
	now := time.Now()
	todayStart := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	todayEnd := todayStart.Add(24 * time.Hour)

	// 今日订单数
	var todayOrdersCount int
	if err := models.DB.Model(&models.Order{}).
		Where("created_at >= ? AND created_at < ?", todayStart, todayEnd).
		Count(&todayOrdersCount).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取今日订单数失败"})
		return
	}

	// 今日营业额
	var todayRevenue float64
	type RevenueResult struct {
		Total float64
	}
	var revenueResult RevenueResult
	if err := models.DB.Model(&models.Order{}).
		Select("COALESCE(SUM(total_amount), 0) as total").
		Where("created_at >= ? AND created_at < ?", todayStart, todayEnd).
		Scan(&revenueResult).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取今日营业额失败"})
		return
	}
	todayRevenue = revenueResult.Total

	// 各窗口销量排行
	type WindowSales struct {
		WindowID   uint    `json:"window_id" gorm:"column:window_id"`
		WindowName string  `json:"window_name" gorm:"column:window_name"`
		OrderCount int     `json:"order_count" gorm:"column:order_count"`
		Revenue    float64 `json:"revenue" gorm:"column:revenue"`
	}

	var windowSales []WindowSales
	if err := models.DB.Table("orders").
		Select("orders.window_id, windows.name as window_name, COUNT(orders.id) as order_count, COALESCE(SUM(orders.total_amount), 0) as revenue").
		Joins("JOIN windows ON orders.window_id = windows.id").
		Where("orders.created_at >= ? AND orders.created_at < ?", todayStart, todayEnd).
		Group("orders.window_id, windows.name").
		Order("order_count DESC").
		Scan(&windowSales).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取窗口销量排行失败"})
		return
	}

	// 返回统计数据
	c.JSON(http.StatusOK, gin.H{
		"today_orders_count": todayOrdersCount,
		"today_revenue":      todayRevenue,
		"window_sales":       windowSales,
	})
}

// 获取所有订单（管理后台）
func GetAllOrders(c *gin.Context) {
	// 分页参数
	page := 1
	pageSize := 20

	if p := c.Query("page"); p != "" {
		if parsed, err := strconv.Atoi(p); err == nil && parsed > 0 {
			page = parsed
		}
	}
	if ps := c.Query("page_size"); ps != "" {
		if parsed, err := strconv.Atoi(ps); err == nil && parsed > 0 {
			pageSize = parsed
		}
	}

	// 计算偏移量
	offset := (page - 1) * pageSize

	var orders []models.Order
	var total int

	// 统计总数
	models.DB.Model(&models.Order{}).Count(&total)

	// 查询订单列表
	if err := models.DB.Preload("Items").
		Preload("Student").
		Preload("Window").
		Order("created_at DESC").
		Offset(offset).Limit(pageSize).
		Find(&orders).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取订单列表失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"orders":       orders,
		"total":        total,
		"page":         page,
		"page_size":    pageSize,
		"total_pages":  (total + pageSize - 1) / pageSize,
	})
}

// 获取所有窗口（管理后台）
func GetAllWindowsAdmin(c *gin.Context) {
	var windows []models.Window
	if err := models.DB.Preload("Users").Find(&windows).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取窗口列表失败"})
		return
	}

	c.JSON(http.StatusOK, windows)
}

// 创建窗口
func CreateWindow(c *gin.Context) {
	var req struct {
		Name        string `json:"name" binding:"required"`
		Description string `json:"description"`
		Location    string `json:"location"`
		Image       string `json:"image"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	// 创建窗口
	window := models.Window{
		Name:        req.Name,
		Description: req.Description,
		Location:    req.Location,
		Image:       req.Image,
	}

	if err := models.DB.Create(&window).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "创建窗口失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "创建成功", "window": window})
}

// 更新窗口
func UpdateWindow(c *gin.Context) {
	windowID := c.Param("id")

	var req struct {
		Name        string `json:"name"`
		Description string `json:"description"`
		Location    string `json:"location"`
		Image       string `json:"image"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	// 查找窗口
	var window models.Window
	if err := models.DB.First(&window, windowID).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "窗口不存在"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器错误"})
		}
		return
	}

	// 更新窗口
	updates := make(map[string]interface{})
	if req.Name != "" {
		updates["name"] = req.Name
	}
	if req.Description != "" {
		updates["description"] = req.Description
	}
	if req.Location != "" {
		updates["location"] = req.Location
	}
	if req.Image != "" {
		updates["image"] = req.Image
	}

	if len(updates) > 0 {
		if err := models.DB.Model(&window).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "更新窗口失败"})
			return
		}
	}

	c.JSON(http.StatusOK, gin.H{"message": "更新成功"})
}

// 删除窗口
func DeleteWindow(c *gin.Context) {
	windowID := c.Param("id")

	// 检查是否有关联的订单
	var orderCount int
	models.DB.Model(&models.Order{}).Where("window_id = ?", windowID).Count(&orderCount)

	if orderCount > 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "该窗口有订单记录，无法删除"})
		return
	}

	// 先删除关联的用户
	if err := models.DB.Where("window_id = ?", windowID).Delete(&models.User{}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "删除关联用户失败"})
		return
	}

	// 再删除关联的菜品
	if err := models.DB.Where("window_id = ?", windowID).Delete(&models.Dish{}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "删除关联菜品失败"})
		return
	}

	// 删除窗口
	if err := models.DB.Delete(&models.Window{}, windowID).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "删除窗口失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "删除成功"})
}

// 获取所有用户
func GetAllUsers(c *gin.Context) {
	var users []models.User
	if err := models.DB.Preload("Window").Find(&users).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取用户列表失败"})
		return
	}

	// 隐藏密码
	for i := range users {
		users[i].Password = ""
	}

	c.JSON(http.StatusOK, users)
}

// 创建用户
func CreateUser(c *gin.Context) {
	var req struct {
		Username string `json:"username" binding:"required"`
		Password string `json:"password" binding:"required"`
		Name     string `json:"name"`
		Role     string `json:"role" binding:"required"`
		WindowID *uint  `json:"window_id"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	// 验证角色
	if req.Role != models.RoleStudent && req.Role != models.RoleWindow && req.Role != models.RoleAdmin {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的角色"})
		return
	}

	// 检查用户名是否已存在
	var existingUser models.User
	if err := models.DB.Where("username = ?", req.Username).First(&existingUser).Error; err == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "用户名已存在"})
		return
	} else if err != gorm.ErrRecordNotFound {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器错误"})
		return
	}

	// 哈希密码
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "密码加密失败"})
		return
	}

	// 创建用户
	user := models.User{
		Username: req.Username,
		Password: string(hashedPassword),
		Name:     req.Name,
		Role:     req.Role,
		WindowID: req.WindowID,
	}

	if err := models.DB.Create(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "创建用户失败"})
		return
	}

	// 隐藏密码
	user.Password = ""

	c.JSON(http.StatusOK, gin.H{"message": "创建成功", "user": user})
}

// 更新用户
func UpdateUser(c *gin.Context) {
	userID := c.Param("id")

	var req struct {
		Password string `json:"password"`
		Name     string `json:"name"`
		Role     string `json:"role"`
		WindowID *uint  `json:"window_id"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	// 查找用户
	var user models.User
	if err := models.DB.First(&user, userID).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "用户不存在"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器错误"})
		}
		return
	}

	// 更新用户
	updates := make(map[string]interface{})

	if req.Password != "" {
		hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "密码加密失败"})
			return
		}
		updates["password"] = string(hashedPassword)
	}

	if req.Name != "" {
		updates["name"] = req.Name
	}

	if req.Role != "" && (req.Role == models.RoleStudent || req.Role == models.RoleWindow || req.Role == models.RoleAdmin) {
		updates["role"] = req.Role
	}

	if req.WindowID != nil {
		updates["window_id"] = req.WindowID
	}

	if len(updates) > 0 {
		if err := models.DB.Model(&user).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "更新用户失败"})
			return
		}
	}

	c.JSON(http.StatusOK, gin.H{"message": "更新成功"})
}

// 删除用户
func DeleteUser(c *gin.Context) {
	userID := c.Param("id")

	// 查找用户
	var user models.User
	if err := models.DB.First(&user, userID).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "用户不存在"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器错误"})
		}
		return
	}

	// 检查是否有学生订单
	if user.Role == models.RoleStudent {
		var orderCount int
		models.DB.Model(&models.Order{}).Where("student_id = ?", user.ID).Count(&orderCount)
		if orderCount > 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "该学生有订单记录，无法删除"})
			return
		}
	}

	// 删除用户
	if err := models.DB.Delete(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "删除用户失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "删除成功"})
}
