// Waw WhatsApp engine: keeps one WhatsApp number online and passes messages
// between it and the Waw hub (worker/hub.ts).
//
// It opens a WebSocket to the hub, so it needs no public address and no
// database access. Run exactly one copy per number: two processes with the
// same keys make WhatsApp log the device out.
//
//	ENGINE_SECRET  shared with the Worker (required)
//	WA_PHONE       number to link with a pairing code, digits only; without
//	               it the engine prints a QR code
//	HUB_URL        default wss://waw.ai.id/engine
//	DATA_DIR       where the device keys live, default ./data
package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"os"
	"os/signal"
	"path/filepath"
	"regexp"
	"strings"
	"syscall"
	"time"

	"go.mau.fi/whatsmeow/store"
	"go.mau.fi/whatsmeow/store/sqlstore"
	waLog "go.mau.fi/whatsmeow/util/log"
	_ "modernc.org/sqlite"
)

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := run(ctx); err != nil && !errors.Is(err, context.Canceled) {
		logf("stopped: %s", err)
		os.Exit(1)
	}
}

func run(ctx context.Context) error {
	secret := os.Getenv("ENGINE_SECRET")
	if secret == "" {
		return errors.New("ENGINE_SECRET is not set")
	}
	dir := env("DATA_DIR", "data")
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return err
	}
	dsn := "file:" + filepath.Join(dir, "waw.db") + "?_pragma=foreign_keys(1)&_pragma=busy_timeout(10000)&_pragma=journal_mode(WAL)"
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return err
	}
	defer db.Close()
	db.SetMaxOpenConns(1)
	container := sqlstore.NewWithDB(db, "sqlite3", logger{"store"})
	if err := container.Upgrade(ctx); err != nil {
		return fmt.Errorf("preparing the key store: %w", err)
	}
	store.SetOSInfo("Waw", [3]uint32{1, 0, 0}) // name shown under Linked devices

	hub := &hub{url: env("HUB_URL", "wss://waw.ai.id/engine"), secret: secret}
	wa := &whatsapp{
		container: container,
		hub:       hub,
		linkPhone: regexp.MustCompile(`\D`).ReplaceAllString(os.Getenv("WA_PHONE"), ""),
		outbox:    make(chan outgoing, 256),
	}
	hub.onSend = wa.enqueue
	go hub.run(ctx)
	go wa.sendLoop(ctx)
	return wa.run(ctx)
}

func env(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func sleep(ctx context.Context, d time.Duration) {
	select {
	case <-time.After(d):
	case <-ctx.Done():
	}
}

// ── Logging: phone numbers never reach the log ──────────────────────────────

var digitRun = regexp.MustCompile(`\d{7,}`)

func logf(format string, args ...any) {
	line := digitRun.ReplaceAllString(fmt.Sprintf(format, args...), "#")
	fmt.Fprintln(os.Stderr, time.Now().UTC().Format(time.RFC3339), line)
}

type logger struct{ module string }

func (l logger) Warnf(msg string, args ...any)  { logf(l.module+" warning: "+msg, args...) }
func (l logger) Errorf(msg string, args ...any) { logf(l.module+" error: "+msg, args...) }
func (l logger) Infof(string, ...any)           {}
func (l logger) Debugf(string, ...any)          {}
func (l logger) Sub(m string) waLog.Logger      { return logger{l.module + "/" + m} }
