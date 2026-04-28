package handlers

import (
	"net/http"

	"ordering-system/middleware"
	"ordering-system/models"

	"github.com/gin-gonic/gin"
	"github.com/jinzhu/gorm"
)

// 获取所有窗口（学生端使用）
func GetAllWindows(c *gin.Context) {
	var windows []models.Window
	if err := models.DB.Find(&windows).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取窗口列表失败"})
		return
	}

	c.JSON(http.StatusOK, windows)
}

// 获取窗口的菜品列表（学生端使用）
func GetWindowDishes(c *gin.Context) {
	windowID := c.Param("id")

	var dishes []models.Dish
	if err := models.DB.Where("window_id = ? AND status = ?", windowID, models.DishStatusAvailable).Find(&dishes).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取菜品列表失败"})
		return
	}

	c.JSON(http.StatusOK, dishes)
}

// 获取窗口信息（窗口端使用）
func GetWindowProfile(c *gin.Context) {
	user := c.MustGet("user").(*middleware.UserContext)

	// 如果是窗口用户，获取对应的窗口信息
	if user.WindowID != nil {
		var window models.Window
		if err := models.DB.First(&window, *user.WindowID).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "窗口不存在"})
			return
		}
		c.JSON(http.StatusOK, window)
		return
	}

	c.JSON(http.StatusBadRequest, gin.H{"error": "无效的用户类型"})
}

// 获取窗口的菜品列表（窗口端管理员使用）
func GetWindowDishesAdmin(c *gin.Context) {
	user := c.MustGet("user").(*middleware.UserContext)

	if user.WindowID == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的用户类型"})
		return
	}

	var dishes []models.Dish
	if err := models.DB.Where("window_id = ?", *user.WindowID).Find(&dishes).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取菜品列表失败"})
		return
	}

	c.JSON(http.StatusOK, dishes)
}

// 更新菜品库存
func UpdateDishStock(c *gin.Context) {
	user := c.MustGet("user").(*middleware.UserContext)
	dishID := c.Param("id")

	var req struct {
		Stock int `json:"stock" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	// 查找菜品
	var dish models.Dish
	if err := models.DB.First(&dish, dishID).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "菜品不存在"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器错误"})
		}
		return
	}

	// 验证是否属于当前窗口
	if user.WindowID != nil && dish.WindowID != *user.WindowID {
		c.JSON(http.StatusForbidden, gin.H{"error": "无权限操作此菜品"})
		return
	}

	// 更新库存
	if err := models.DB.Model(&dish).Update("stock", req.Stock).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新库存失败"})
		return
	}

	// 如果库存为0，自动设为售罄
	if req.Stock <= 0 {
		models.DB.Model(&dish).Update("status", models.DishStatusSoldOut)
	} else if dish.Status == models.DishStatusSoldOut {
		models.DB.Model(&dish).Update("status", models.DishStatusAvailable)
	}

	c.JSON(http.StatusOK, gin.H{"message": "库存更新成功"})
}

// 更新菜品状态（上架/下架）
func UpdateDishStatus(c *gin.Context) {
	user := c.MustGet("user").(*middleware.UserContext)
	dishID := c.Param("id")

	var req struct {
		Status string `json:"status" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	// 验证状态值
	if req.Status != models.DishStatusAvailable && req.Status != models.DishStatusSoldOut {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的状态值"})
		return
	}

	// 查找菜品
	var dish models.Dish
	if err := models.DB.First(&dish, dishID).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "菜品不存在"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器错误"})
		}
		return
	}

	// 验证是否属于当前窗口
	if user.WindowID != nil && dish.WindowID != *user.WindowID {
		c.JSON(http.StatusForbidden, gin.H{"error": "无权限操作此菜品"})
		return
	}

	// 更新状态
	if err := models.DB.Model(&dish).Update("status", req.Status).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新状态失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "状态更新成功"})
}
