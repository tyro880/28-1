package models

import (
	"os"
	"path/filepath"

	"github.com/jinzhu/gorm"
	_ "github.com/jinzhu/gorm/dialects/sqlite"
	"golang.org/x/crypto/bcrypt"
)

var DB *gorm.DB

func InitDB() error {
	// 确保 data 目录存在
	dataDir := filepath.Join(".", "data")
	if err := os.MkdirAll(dataDir, os.ModePerm); err != nil {
		return err
	}

	// 连接 SQLite 数据库
	dbPath := filepath.Join(dataDir, "ordering.db")
	var err error
	DB, err = gorm.Open("sqlite3", dbPath)
	if err != nil {
		return err
	}

	// 自动迁移表结构
	DB.AutoMigrate(&User{}, &Window{}, &Dish{}, &Order{}, &OrderItem{}, &Cart{})

	return nil
}

func CreateDefaultAdmin() error {
	// 检查是否已存在管理员
	var count int
	DB.Model(&User{}).Where("role = ?", "admin").Count(&count)
	if count > 0 {
		return nil
	}

	// 哈希密码
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte("admin123"), bcrypt.DefaultCost)
	if err != nil {
		return err
	}

	// 创建默认管理员
	admin := &User{
		Username: "admin",
		Password: string(hashedPassword),
		Name:     "系统管理员",
		Role:     "admin",
	}

	return DB.Create(admin).Error
}
