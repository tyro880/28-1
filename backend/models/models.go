package models

import (
	"time"

	"github.com/jinzhu/gorm"
)

// 用户角色
const (
	RoleStudent = "student"
	RoleWindow  = "window"
	RoleAdmin   = "admin"
)

// 订单状态
const (
	OrderStatusPending   = "pending"   // 待处理
	OrderStatusPreparing = "preparing" // 备餐中
	OrderStatusReady     = "ready"     // 可取餐
	OrderStatusCompleted = "completed" // 已完成
)

// 菜品状态
const (
	DishStatusAvailable = "available" // 可售
	DishStatusSoldOut   = "sold_out"  // 售罄
)

// 用户模型
type User struct {
	gorm.Model
	Username string `gorm:"unique;not null"`
	Password string `gorm:"not null"`
	Name     string
	Role     string `gorm:"not null"` // student, window, admin
	WindowID *uint  `gorm:"index"`    // 窗口用户关联的窗口
	Window   *Window
}

// 窗口模型
type Window struct {
	gorm.Model
	Name        string `gorm:"not null"`
	Description string
	Location    string
	Image       string
	Users       []User  `gorm:"foreignKey:WindowID"`
	Dishes      []Dish  `gorm:"foreignKey:WindowID"`
	Orders      []Order `gorm:"foreignKey:WindowID"`
}

// 菜品模型
type Dish struct {
	gorm.Model
	WindowID    uint    `gorm:"not null;index"`
	Name        string  `gorm:"not null"`
	Description string
	Price       float64 `gorm:"not null"`
	Stock       int     `gorm:"not null;default:0"`
	Status      string  `gorm:"not null;default:'available'"` // available, sold_out
	Image       string
	Window      Window
}

// 订单模型
type Order struct {
	gorm.Model
	OrderNo     string      `gorm:"unique;not null;index"`
	StudentID   uint        `gorm:"not null;index"`
	WindowID    uint        `gorm:"not null;index"`
	Status      string      `gorm:"not null;default:'pending'"` // pending, preparing, ready, completed
	TotalAmount float64     `gorm:"not null"`
	Remark      string
	Items       []OrderItem `gorm:"foreignKey:OrderID"`
	Student     User        `gorm:"foreignKey:StudentID"`
	Window      Window      `gorm:"foreignKey:WindowID"`
}

// 订单详情模型
type OrderItem struct {
	gorm.Model
	OrderID   uint    `gorm:"not null;index"`
	DishID    uint    `gorm:"not null"`
	DishName  string  `gorm:"not null"`
	Price     float64 `gorm:"not null"`
	Quantity  int     `gorm:"not null"`
	Subtotal  float64 `gorm:"not null"`
}

// 购物车模型
type Cart struct {
	gorm.Model
	UserID   uint `gorm:"not null;index"`
	DishID   uint `gorm:"not null;index"`
	Quantity int  `gorm:"not null;default:1"`
	Dish     Dish
}

// 生成订单号
func GenerateOrderNo() string {
	// 格式：YYYYMMDDHHMMSS + 随机数
	return time.Now().Format("20060102150405")
}
