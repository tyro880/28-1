package main

import (
	"log"
	"net/http"

	"ordering-system/handlers"
	"ordering-system/middleware"
	"ordering-system/models"
	"ordering-system/ws"

	"github.com/gin-gonic/gin"
)

func main() {
	// 初始化数据库
	err := models.InitDB()
	if err != nil {
		log.Fatal("Failed to initialize database:", err)
	}

	// 创建默认的管理员账号
	err = models.CreateDefaultAdmin()
	if err != nil {
		log.Println("Warning: Failed to create default admin:", err)
	}

	// 初始化 WebSocket hub
	hub := ws.NewHub()
	go hub.Run()

	// 创建 Gin 路由
	r := gin.Default()

	// 配置 CORS
	r.Use(func(c *gin.Context) {
		c.Header("Access-Control-Allow-Origin", "*")
		c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		c.Header("Access-Control-Allow-Headers", "Origin, Content-Type, Authorization")
		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}
		c.Next()
	})

	// 公开路由
	r.POST("/api/login", handlers.Login)
	r.GET("/api/windows", handlers.GetAllWindows)
	r.GET("/api/windows/:id/dishes", handlers.GetWindowDishes)

	// WebSocket 连接（不需要认证，学生端订阅订单更新）
	r.GET("/ws/:orderId", func(c *gin.Context) {
		ws.ServeWs(hub, c)
	})

	// 学生端路由组
	student := r.Group("/api/student")
	student.Use(middleware.StudentAuth())
	{
		student.GET("/profile", handlers.GetStudentProfile)
		student.GET("/cart", handlers.GetCart)
		student.POST("/cart", handlers.AddToCart)
		student.PUT("/cart/:id", handlers.UpdateCartItem)
		student.DELETE("/cart/:id", handlers.RemoveFromCart)
		student.POST("/checkout", handlers.Checkout)
		student.GET("/orders", handlers.GetStudentOrders)
		student.GET("/orders/:id", handlers.GetStudentOrder)
	}

	// 窗口端路由组
	window := r.Group("/api/window")
	window.Use(middleware.WindowAuth())
	{
		window.GET("/profile", handlers.GetWindowProfile)
		window.GET("/orders", handlers.GetWindowOrders)
		window.GET("/orders/:id", handlers.GetWindowOrder)
		window.PUT("/orders/:id/prepare", handlers.PrepareOrder)
		window.PUT("/orders/:id/ready", handlers.ReadyForPickup)
		window.GET("/dishes", handlers.GetWindowDishesAdmin)
		window.PUT("/dishes/:id/stock", handlers.UpdateDishStock)
		window.PUT("/dishes/:id/status", handlers.UpdateDishStatus)
	}

	// 管理后台路由组
	admin := r.Group("/api/admin")
	admin.Use(middleware.AdminAuth())
	{
		admin.GET("/stats", handlers.GetAdminStats)
		admin.GET("/orders", handlers.GetAllOrders)
		admin.GET("/windows", handlers.GetAllWindowsAdmin)
		admin.POST("/windows", handlers.CreateWindow)
		admin.PUT("/windows/:id", handlers.UpdateWindow)
		admin.DELETE("/windows/:id", handlers.DeleteWindow)
		admin.GET("/users", handlers.GetAllUsers)
		admin.POST("/users", handlers.CreateUser)
		admin.PUT("/users/:id", handlers.UpdateUser)
		admin.DELETE("/users/:id", handlers.DeleteUser)
	}

	// 启动服务器
	log.Println("Server starting on :8080")
	if err := http.ListenAndServe(":8080", r); err != nil {
		log.Fatal("Server failed to start:", err)
	}
}
