package handlers

import (
	"math"
	"net/http"
	"time"

	"ordering-system/middleware"
	"ordering-system/models"
	"ordering-system/ws"

	"github.com/gin-gonic/gin"
	"github.com/jinzhu/gorm"
)

// 获取学生端个人信息
func GetStudentProfile(c *gin.Context) {
	user := c.MustGet("user").(*middleware.UserContext)

	var student models.User
	if err := models.DB.First(&student, user.ID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "用户不存在"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"id":       student.ID,
		"username": student.Username,
		"name":     student.Name,
		"role":     student.Role,
	})
}

// 结算购物车，创建订单
func Checkout(c *gin.Context) {
	user := c.MustGet("user").(*middleware.UserContext)

	var req struct {
		Remark string `json:"remark"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	// 开启事务
	tx := models.DB.Begin()
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
		}
	}()

	// 获取购物车列表
	var cartItems []models.Cart
	if err := tx.Where("user_id = ?", user.ID).Preload("Dish").Find(&cartItems).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取购物车失败"})
		return
	}

	if len(cartItems) == 0 {
		tx.Rollback()
		c.JSON(http.StatusBadRequest, gin.H{"error": "购物车为空"})
		return
	}

	// 验证所有菜品的库存和状态
	for _, item := range cartItems {
		if item.Dish.Status != models.DishStatusAvailable {
			tx.Rollback()
			c.JSON(http.StatusBadRequest, gin.H{"error": item.Dish.Name + " 已售罄"})
			return
		}
		if item.Dish.Stock < item.Quantity {
			tx.Rollback()
			c.JSON(http.StatusBadRequest, gin.H{"error": item.Dish.Name + " 库存不足"})
			return
		}
	}

	// 计算总金额
	var totalAmount float64
	var windowID uint

	for _, item := range cartItems {
		totalAmount += item.Dish.Price * float64(item.Quantity)
		windowID = item.Dish.WindowID
	}

	// 四舍五入保留两位小数
	totalAmount = math.Round(totalAmount*100) / 100

	// 创建订单
	order := models.Order{
		OrderNo:     models.GenerateOrderNo(),
		StudentID:   user.ID,
		WindowID:    windowID,
		Status:      models.OrderStatusPending,
		TotalAmount: totalAmount,
		Remark:      req.Remark,
	}

	if err := tx.Create(&order).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "创建订单失败"})
		return
	}

	// 创建订单详情
	for _, item := range cartItems {
		orderItem := models.OrderItem{
			OrderID:   order.ID,
			DishID:    item.DishID,
			DishName:  item.Dish.Name,
			Price:     item.Dish.Price,
			Quantity:  item.Quantity,
			Subtotal:  item.Dish.Price * float64(item.Quantity),
		}

		if err := tx.Create(&orderItem).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{"error": "创建订单详情失败"})
			return
		}

		// 扣减库存
		if err := tx.Model(&item.Dish).Update("stock", item.Dish.Stock-item.Quantity).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{"error": "扣减库存失败"})
			return
		}

		// 如果库存为0，设为售罄
		if item.Dish.Stock-item.Quantity <= 0 {
			tx.Model(&item.Dish).Update("status", models.DishStatusSoldOut)
		}
	}

	// 清空购物车
	if err := tx.Where("user_id = ?", user.ID).Delete(&models.Cart{}).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "清空购物车失败"})
		return
	}

	// 提交事务
	if err := tx.Commit().Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "提交订单失败"})
		return
	}

	// 返回订单信息
	c.JSON(http.StatusOK, gin.H{
		"order_id":    order.ID,
		"order_no":    order.OrderNo,
		"total_amount": totalAmount,
		"message":     "下单成功",
	})
}

// 获取学生订单列表
func GetStudentOrders(c *gin.Context) {
	user := c.MustGet("user").(*middleware.UserContext)

	// 分页参数
	page := 1
	pageSize := 10

	if p := c.Query("page"); p != "" {
		page = parseInt(p)
	}
	if ps := c.Query("page_size"); ps != "" {
		pageSize = parseInt(ps)
	}

	// 计算偏移量
	offset := (page - 1) * pageSize

	// 查询订单
	var orders []models.Order
	var total int

	// 统计总数
	models.DB.Model(&models.Order{}).Where("student_id = ?", user.ID).Count(&total)

	// 查询订单列表
	if err := models.DB.Where("student_id = ?", user.ID).
		Preload("Items").
		Preload("Window").
		Order("created_at DESC").
		Offset(offset).Limit(pageSize).
		Find(&orders).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取订单列表失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"orders":    orders,
		"total":     total,
		"page":      page,
		"page_size": pageSize,
		"total_pages": (total + pageSize - 1) / pageSize,
	})
}

// 获取学生订单详情
func GetStudentOrder(c *gin.Context) {
	user := c.MustGet("user").(*middleware.UserContext)
	orderID := c.Param("id")

	var order models.Order
	if err := models.DB.Where("id = ? AND student_id = ?", orderID, user.ID).
		Preload("Items").
		Preload("Window").
		First(&order).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "订单不存在"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器错误"})
		}
		return
	}

	c.JSON(http.StatusOK, order)
}

// 获取窗口订单列表
func GetWindowOrders(c *gin.Context) {
	user := c.MustGet("user").(*middleware.UserContext)

	if user.WindowID == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的用户类型"})
		return
	}

	// 订单状态筛选
	status := c.Query("status")

	var orders []models.Order
	query := models.DB.Where("window_id = ?", *user.WindowID)

	if status != "" {
		query = query.Where("status = ?", status)
	}

	if err := query.Preload("Items").
		Preload("Student").
		Order("created_at ASC").
		Find(&orders).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取订单列表失败"})
		return
	}

	c.JSON(http.StatusOK, orders)
}

// 获取窗口订单详情
func GetWindowOrder(c *gin.Context) {
	user := c.MustGet("user").(*middleware.UserContext)
	orderID := c.Param("id")

	if user.WindowID == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的用户类型"})
		return
	}

	var order models.Order
	if err := models.DB.Where("id = ? AND window_id = ?", orderID, *user.WindowID).
		Preload("Items").
		Preload("Student").
		First(&order).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "订单不存在"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器错误"})
		}
		return
	}

	c.JSON(http.StatusOK, order)
}

// 标记订单为备餐中
func PrepareOrder(c *gin.Context) {
	user := c.MustGet("user").(*middleware.UserContext)
	orderID := c.Param("id")

	if user.WindowID == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的用户类型"})
		return
	}

	// 查找订单
	var order models.Order
	if err := models.DB.Where("id = ? AND window_id = ?", orderID, *user.WindowID).First(&order).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "订单不存在"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器错误"})
		}
		return
	}

	// 验证状态
	if order.Status != models.OrderStatusPending {
		c.JSON(http.StatusBadRequest, gin.H{"error": "订单状态不允许此操作"})
		return
	}

	// 更新状态
	if err := models.DB.Model(&order).Update("status", models.OrderStatusPreparing).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新订单状态失败"})
		return
	}

	// 广播订单状态更新（通过 WebSocket）
	// 这里需要一个全局的 hub 实例，实际项目中应该通过依赖注入
	// 简化处理，这里只返回成功

	c.JSON(http.StatusOK, gin.H{"message": "已开始备餐", "status": models.OrderStatusPreparing})
}

// 标记订单为可取餐
func ReadyForPickup(c *gin.Context) {
	user := c.MustGet("user").(*middleware.UserContext)
	orderID := c.Param("id")

	if user.WindowID == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的用户类型"})
		return
	}

	// 查找订单
	var order models.Order
	if err := models.DB.Where("id = ? AND window_id = ?", orderID, *user.WindowID).First(&order).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "订单不存在"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器错误"})
		}
		return
	}

	// 验证状态
	if order.Status != models.OrderStatusPreparing {
		c.JSON(http.StatusBadRequest, gin.H{"error": "订单状态不允许此操作"})
		return
	}

	// 更新状态
	if err := models.DB.Model(&order).Update("status", models.OrderStatusReady).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新订单状态失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "已通知取餐", "status": models.OrderStatusReady})
}

// 辅助函数：解析字符串为整数
func parseInt(s string) int {
	var n int
	for _, c := range s {
		if c >= '0' && c <= '9' {
			n = n*10 + int(c-'0')
		}
	}
	return n
}
