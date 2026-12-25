package main

import (
	"context"
	"encoding/json"
	"net/http"
	"sync"
	"time"

	"github.com/coder/websocket"
)

type outgoing struct {
	ID   string `json:"id"`
	To   string `json:"to"` // phone digits, or the chat a message came from
	Text string `json:"text"`
}

type state struct {
	Type        string `json:"type"`
	State       string `json:"state"` // offline, pairing or online
	Number      string `json:"number,omitempty"`
	PairingCode string `json:"pairingCode,omitempty"`
	QR          string `json:"qr,omitempty"`
}

// hub is the connection to the Worker. It reconnects on its own and repeats
// the last known WhatsApp state after each reconnect.
type hub struct {
	url, secret string
	onSend      func(outgoing)

	mu   sync.Mutex
	conn *websocket.Conn
	last state
}

func (h *hub) run(ctx context.Context) {
	wait := time.Second
	for ctx.Err() == nil {
		started := time.Now()
		err := h.session(ctx)
		if ctx.Err() != nil {
			return
		}
		if time.Since(started) > time.Minute {
			wait = time.Second
		}
		logf("hub connection lost (%v), retrying in %s", err, wait)
		sleep(ctx, wait)
		wait = min(wait*2, time.Minute)
	}
}

func (h *hub) session(ctx context.Context) error {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	dialCtx, done := context.WithTimeout(ctx, 20*time.Second)
	conn, _, err := websocket.Dial(dialCtx, h.url, &websocket.DialOptions{
		HTTPHeader: http.Header{"Authorization": {"Bearer " + h.secret}},
	})
	done()
	if err != nil {
		return err
	}
	defer conn.CloseNow()
	conn.SetReadLimit(1 << 20)

	h.mu.Lock()
	h.conn = conn
	last := h.last
	h.mu.Unlock()
	logf("connected to the hub")
	if last.State != "" {
		h.write(ctx, last)
	}

	// The hub answers "ping" without waking up. No answer means a dead link.
	alive := make(chan struct{}, 1)
	go func() {
		defer cancel()
		for {
			if err := conn.Write(ctx, websocket.MessageText, []byte("ping")); err != nil {
				return
			}
			select {
			case <-alive:
			case <-time.After(20 * time.Second):
				logf("the hub stopped answering")
				return
			case <-ctx.Done():
				return
			}
			sleep(ctx, 30*time.Second)
		}
	}()

	for {
		_, data, err := conn.Read(ctx)
		if err != nil {
			return err
		}
		if string(data) == "pong" {
			select {
			case alive <- struct{}{}:
			default:
			}
			continue
		}
		var msg struct {
			Type string `json:"type"`
			outgoing
		}
		if json.Unmarshal(data, &msg) == nil && msg.Type == "send" {
			h.onSend(msg.outgoing)
		}
	}
}

func (h *hub) write(ctx context.Context, v any) {
	h.mu.Lock()
	conn := h.conn
	h.mu.Unlock()
	if conn == nil {
		return
	}
	data, _ := json.Marshal(v)
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	if err := conn.Write(ctx, websocket.MessageText, data); err != nil {
		logf("writing to the hub failed: %v", err)
	}
}

func (h *hub) setState(ctx context.Context, s state) {
	s.Type = "state"
	h.mu.Lock()
	h.last = s
	h.mu.Unlock()
	h.write(ctx, s)
}
