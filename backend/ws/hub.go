package ws

import (
	"encoding/json"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

// 全局 Hub 实例
var GlobalHub *Hub

// 状态文本映射
var StatusTextMap = map[string]string{
	"pending":   "待处理",
	"preparing": "备餐中",
	"ready":     "可取餐",
	"completed": "已完成",
}

// WebSocket 消息类型
const (
	MessageTypeOrderUpdate = "order_update"
	MessageTypePing        = "ping"
	MessageTypePong        = "pong"
)

// WebSocket 消息结构
type Message struct {
	Type string      `json:"type"`
	Data interface{} `json:"data"`
}

// 订单更新消息
type OrderUpdateData struct {
	OrderID    uint   `json:"order_id"`
	OrderNo    string `json:"order_no"`
	Status     string `json:"status"`
	StatusText string `json:"status_text"`
	UpdatedAt  string `json:"updated_at"`
}

// WebSocket 客户端
type Client struct {
	hub      *Hub
	conn     *websocket.Conn
	send     chan []byte
	orderIDs map[uint]bool // 订阅的订单 ID
}

// WebSocket Hub
type Hub struct {
	// 已注册的客户端
	clients map[*Client]bool

	// 广播消息
	broadcast chan Message

	// 注册请求
	register chan *Client

	// 注销请求
	unregister chan *Client
}

func NewHub() *Hub {
	GlobalHub = &Hub{
		broadcast:  make(chan Message),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		clients:    make(map[*Client]bool),
	}
	return GlobalHub
}

func (h *Hub) Run() {
	for {
		select {
		case client := <-h.register:
			h.clients[client] = true
			log.Println("Client connected")
		case client := <-h.unregister:
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				close(client.send)
				log.Println("Client disconnected")
			}
		case message := <-h.broadcast:
			// 广播订单更新给所有订阅该订单的客户端
			for client := range h.clients {
				// 检查客户端是否订阅了该订单
				// 这里简化处理，广播给所有客户端
				// 实际项目中应该根据 orderID 精准推送
				select {
				case client.send <- mustMarshal(message):
				default:
					close(client.send)
					delete(h.clients, client)
				}
			}
		}
	}
}

// 广播订单状态更新
func (h *Hub) BroadcastOrderUpdate(data OrderUpdateData) {
	message := Message{
		Type: MessageTypeOrderUpdate,
		Data: data,
	}
	h.broadcast <- message
}

// 便捷函数：通过全局 Hub 广播订单更新
func BroadcastOrderUpdateGlobal(data OrderUpdateData) {
	if GlobalHub != nil {
		GlobalHub.BroadcastOrderUpdate(data)
	}
}

// 将消息序列化为 JSON
func mustMarshal(msg Message) []byte {
	data, err := json.Marshal(msg)
	if err != nil {
		log.Printf("Failed to marshal WebSocket message: %v", err)
		return []byte(`{"type":"error","data":"marshal failed"}`)
	}
	return data
}

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		// 允许所有来源，生产环境应该限制
		return true
	},
}

func ServeWs(hub *Hub, c *gin.Context) {
	orderID := c.Param("orderId")
	_ = orderID // 这里可以用来验证订单权限

	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		log.Println(err)
		return
	}

	client := &Client{
		hub:      hub,
		conn:     conn,
		send:     make(chan []byte, 256),
		orderIDs: make(map[uint]bool),
	}
	client.hub.register <- client

	// 允许收集内存并返回
	go client.writePump()
	go client.readPump()
}

func (c *Client) readPump() {
	defer func() {
		c.hub.unregister <- c
		c.conn.Close()
	}()

	for {
		_, _, err := c.conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("error: %v", err)
			}
			break
		}
	}
}

func (c *Client) writePump() {
	defer func() {
		c.conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.send:
			if !ok {
				// hub 关闭了通道
				c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			w, err := c.conn.NextWriter(websocket.TextMessage)
			if err != nil {
				return
			}
			w.Write(message)
			
			// 必须调用 Close() 才能 flush 发送消息
			if err := w.Close(); err != nil {
				log.Printf("Failed to close writer: %v", err)
				return
			}
		}
	}
}
