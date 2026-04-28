package handlers

import (
	"net/http"

	"ordering-system/middleware"
	"ordering-system/models"

	"github.com/gin-gonic/gin"
	"github.com/jinzhu/gorm"
)

// 获取购物车列表
func GetCart(c *gin.Context) {
	user := c.MustGet("user").(*middleware.UserContext)

	var cartItems []models.Cart
	if err := models.DB.Where("user_id = ?", user.ID).Preload("Dish").Find(&cartItems).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取购物车失败"})
		return
	}

	c.JSON(http.StatusOK, cartItems)
}

// 添加商品到购物车
func AddToCart(c *gin.Context) {
	user := c.MustGet("user").(*middleware.UserContext)

	var req struct {
		DishID   uint `json:"dish_id" binding:"required"`
		Quantity int  `json:"quantity" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	// 验证菜品是否存在且可售
	var dish models.Dish
	if err := models.DB.First(&dish, req.DishID).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "菜品不存在"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器错误"})
		}
		return
	}

	if dish.Status != models.DishStatusAvailable {
		c.JSON(http.StatusBadRequest, gin.H{"error": "菜品已售罄"})
		return
	}

	if dish.Stock < req.Quantity {
		c.JSON(http.StatusBadRequest, gin.H{"error": "库存不足"})
		return
	}

	// 检查购物车中是否已有该菜品
	var existingCart models.Cart
	if err := models.DB.Where("user_id = ? AND dish_id = ?", user.ID, req.DishID).First(&existingCart).Error; err == nil {
		// 更新数量
		newQuantity := existingCart.Quantity + req.Quantity
		if newQuantity > dish.Stock {
			c.JSON(http.StatusBadRequest, gin.H{"error": "库存不足"})
			return
		}
		if err := models.DB.Model(&existingCart).Update("quantity", newQuantity).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "更新购物车失败"})
			return
		}
	} else if err == gorm.ErrRecordNotFound {
		// 创建新的购物车项
		cartItem := models.Cart{
			UserID:   user.ID,
			DishID:   req.DishID,
			Quantity: req.Quantity,
		}
		if err := models.DB.Create(&cartItem).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "添加到购物车失败"})
			return
		}
	} else {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器错误"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "添加成功"})
}

// 更新购物车商品数量
func UpdateCartItem(c *gin.Context) {
	user := c.MustGet("user").(*middleware.UserContext)
	cartID := c.Param("id")

	var req struct {
		Quantity int `json:"quantity" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	if req.Quantity <= 0 {
		// 数量为0，删除该商品
		if err := models.DB.Where("id = ? AND user_id = ?", cartID, user.ID).Delete(&models.Cart{}).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "删除购物车项失败"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"message": "删除成功"})
		return
	}

	// 查找购物车项
	var cartItem models.Cart
	if err := models.DB.Where("id = ? AND user_id = ?", cartID, user.ID).Preload("Dish").First(&cartItem).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "购物车项不存在"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器错误"})
		}
		return
	}

	// 检查库存
	if req.Quantity > cartItem.Dish.Stock {
		c.JSON(http.StatusBadRequest, gin.H{"error": "库存不足"})
		return
	}

	// 更新数量
	if err := models.DB.Model(&cartItem).Update("quantity", req.Quantity).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新购物车失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "更新成功"})
}

// 从购物车中删除商品
func RemoveFromCart(c *gin.Context) {
	user := c.MustGet("user").(*middleware.UserContext)
	cartID := c.Param("id")

	// 查找并删除
	result := models.DB.Where("id = ? AND user_id = ?", cartID, user.ID).Delete(&models.Cart{})
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "删除购物车项失败"})
		return
	}

	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "购物车项不存在"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "删除成功"})
}
