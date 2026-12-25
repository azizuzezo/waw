package main

import (
	"context"
	"errors"
	"math/rand/v2"
	"os"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/mdp/qrterminal/v3"
	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/store/sqlstore"
	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
	"google.golang.org/protobuf/proto"
)

// Messages older than this when they arrive (after downtime) are not answered.
const staleAfter = 10 * time.Minute

type whatsapp struct {
	container *sqlstore.Container
	hub       *hub
	linkPhone string
	outbox    chan outgoing
	client    *whatsmeow.Client
}

// run links the number if needed, then stays connected. It returns only when
// ctx ends or WhatsApp logs the device out, after which it links again.
func (w *whatsapp) run(ctx context.Context) error {
	for ctx.Err() == nil {
		device, err := w.container.GetFirstDevice(ctx)
		if err != nil {
			return err
		}
		client := whatsmeow.NewClient(device, logger{"whatsapp"})
		loggedOut := make(chan struct{}, 1)
		client.AddEventHandler(func(evt any) { w.onEvent(ctx, client, loggedOut, evt) })

		if client.Store.ID == nil {
			if err := w.link(ctx, client); err != nil {
				client.Disconnect()
				logf("linking did not finish (%v), starting over", err)
				sleep(ctx, 5*time.Second)
				continue
			}
		} else if err := client.Connect(); err != nil {
			logf("connecting to WhatsApp failed: %v", err)
			sleep(ctx, 15*time.Second)
			continue
		}
		w.client = client

		select {
		case <-ctx.Done():
			client.Disconnect()
		case <-loggedOut:
			w.client = nil
			w.hub.setState(ctx, state{State: "offline"})
			client.Disconnect()
			_ = client.Store.Delete(ctx)
			logf("WhatsApp unlinked this device, link it again")
		}
	}
	return ctx.Err()
}

func (w *whatsapp) link(ctx context.Context, client *whatsmeow.Client) error {
	codes, err := client.GetQRChannel(ctx)
	if err != nil {
		return err
	}
	if err := client.Connect(); err != nil {
		return err
	}
	pairing := ""
	for item := range codes {
		switch item.Event {
		case "code":
			if w.linkPhone == "" {
				logf("scan this with WhatsApp, Linked devices")
				qrterminal.GenerateHalfBlock(item.Code, qrterminal.L, os.Stdout)
			} else if pairing == "" {
				pairing, err = client.PairPhone(ctx, w.linkPhone, true, whatsmeow.PairClientChrome, "Chrome (Linux)")
				if err != nil {
					return err
				}
				logf("pairing code: %s (WhatsApp, Linked devices, Link with phone number)", pairing)
			}
			w.hub.setState(ctx, state{State: "pairing", PairingCode: pairing, QR: item.Code})
		case "success":
			logf("linked")
			return nil
		default:
			if item.Error != nil {
				return item.Error
			}
			return errors.New(item.Event)
		}
	}
	return errors.New("linking was interrupted")
}

func (w *whatsapp) onEvent(ctx context.Context, client *whatsmeow.Client, loggedOut chan struct{}, evt any) {
	switch e := evt.(type) {
	case *events.Connected:
		logf("WhatsApp is online")
		w.hub.setState(ctx, state{State: "online", Number: client.Store.ID.User})
	case *events.Disconnected:
		w.hub.setState(ctx, state{State: "offline"}) // whatsmeow reconnects by itself
	case *events.LoggedOut:
		select {
		case loggedOut <- struct{}{}:
		default:
		}
	case *events.StreamReplaced:
		logf("another process is using this number's keys, stop one of them")
		w.hub.setState(ctx, state{State: "offline"})
	case *events.TemporaryBan:
		logf("WhatsApp restricted this number: %v", e)
	case *events.Message:
		go w.onMessage(ctx, client, e)
	}
}

// ── Incoming ────────────────────────────────────────────────────────────────

func (w *whatsapp) onMessage(ctx context.Context, client *whatsmeow.Client, e *events.Message) {
	info := e.Info
	if info.IsGroup || info.IsFromMe || time.Since(info.Timestamp) > staleAfter ||
		(info.Chat.Server != types.DefaultUserServer && info.Chat.Server != types.HiddenUserServer) {
		return
	}
	text := strings.TrimSpace(messageText(e.Message))
	from := senderPhone(ctx, client, info)
	if text == "" || from == "" {
		return
	}
	_ = client.MarkRead(ctx, []types.MessageID{info.ID}, time.Now(), info.Chat, info.Sender)
	w.hub.write(ctx, map[string]string{"type": "message", "chat": info.Chat.ToNonAD().String(), "from": from, "text": text})
}

func messageText(m *waE2E.Message) string {
	if t := m.GetConversation(); t != "" {
		return t
	}
	if t := m.GetExtendedTextMessage().GetText(); t != "" {
		return t
	}
	return m.GetImageMessage().GetCaption()
}

// senderPhone resolves WhatsApp's privacy IDs (LIDs) to the phone number.
func senderPhone(ctx context.Context, client *whatsmeow.Client, info types.MessageInfo) string {
	for _, j := range []types.JID{info.Sender, info.SenderAlt} {
		if j.Server == types.DefaultUserServer {
			return j.User
		}
	}
	if pn, err := client.Store.LIDs.GetPNForLID(ctx, info.Sender.ToNonAD()); err == nil {
		return pn.User
	}
	return ""
}

// ── Outgoing: one at a time, with the pace of a person typing ───────────────

func (w *whatsapp) enqueue(m outgoing) {
	select {
	case w.outbox <- m:
	default:
		w.report(context.Background(), m, errors.New("too many messages waiting"))
	}
}

func (w *whatsapp) sendLoop(ctx context.Context) {
	for {
		select {
		case <-ctx.Done():
			return
		case m := <-w.outbox:
			sendCtx, cancel := context.WithTimeout(ctx, 35*time.Second)
			w.report(ctx, m, w.send(sendCtx, m))
			cancel()
			sleep(ctx, 800*time.Millisecond+time.Duration(rand.IntN(1200))*time.Millisecond)
		}
	}
}

func (w *whatsapp) report(ctx context.Context, m outgoing, err error) {
	result := map[string]any{"type": "sent", "id": m.ID, "ok": err == nil}
	if err != nil {
		logf("sending failed: %v", err)
		result["error"] = err.Error()
	}
	w.hub.write(ctx, result)
}

func (w *whatsapp) send(ctx context.Context, m outgoing) error {
	client := w.client
	if client == nil || !client.IsLoggedIn() {
		return errors.New("WhatsApp is offline")
	}
	to, err := resolve(ctx, client, m.To)
	if err != nil {
		return err
	}
	typing := min(800*time.Millisecond+time.Duration(utf8.RuneCountInString(m.Text))*15*time.Millisecond, 4*time.Second)
	_ = client.SendPresence(ctx, types.PresenceAvailable)
	_ = client.SendChatPresence(ctx, to, types.ChatPresenceComposing, types.ChatPresenceMediaText)
	sleep(ctx, typing)
	_ = client.SendChatPresence(ctx, to, types.ChatPresencePaused, types.ChatPresenceMediaText)
	_, err = client.SendMessage(ctx, to, &waE2E.Message{Conversation: proto.String(m.Text)})
	return err
}

func resolve(ctx context.Context, client *whatsmeow.Client, to string) (types.JID, error) {
	if strings.Contains(to, "@") {
		return types.ParseJID(to)
	}
	found, err := client.IsOnWhatsApp(ctx, []string{"+" + to})
	if err != nil {
		return types.EmptyJID, err
	}
	if len(found) == 0 || !found[0].IsIn {
		return types.EmptyJID, errors.New("this number is not on WhatsApp")
	}
	return found[0].JID, nil
}
