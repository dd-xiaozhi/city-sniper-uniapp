package main

import (
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"strings"
)

type service struct{ store }

type localPlayer struct {
	ID    string `json:"playerId"`
	Token string `json:"token"`
}

func (s *service) createPlayer() (localPlayer, error) {
	var b [48]byte
	if _, err := rand.Read(b[:]); err != nil {
		return localPlayer{}, err
	}
	p := localPlayer{hex.EncodeToString(b[:16]), hex.EncodeToString(b[16:])}
	hash := sha256.Sum256([]byte(p.Token))
	return p, s.insertPlayer(p.ID, hash[:])
}

func (s *service) playerForToken(token string) (string, error) {
	hash := sha256.Sum256([]byte(token))
	return s.findPlayer(hash[:])
}

// Backups are unverified snapshots. Reject duplicate keys, nulls and extra fields.
func validBackup(raw []byte) bool {
	if !json.Valid(raw) {
		return false
	}
	d := json.NewDecoder(bytes.NewReader(raw))
	if first, _ := d.Token(); first != json.Delim('{') {
		return false
	}
	fields := make(map[string]int64)
	var best []*int
	for d.More() {
		key, err := d.Token()
		if err != nil {
			return false
		}
		if key == "best" {
			if best != nil || d.Decode(&best) != nil || len(best) != len(levels) {
				return false
			}
			continue
		}
		switch key {
		case "version", "unlocked", "current", "coins":
			name := key.(string)
			var n *int64
			if _, seen := fields[name]; seen || d.Decode(&n) != nil || n == nil || *n < 0 {
				return false
			}
			fields[name] = *n
		default:
			return false
		}
	}
	unlocked, hasLevel := fields["unlocked"]
	coins, hasCoins := fields["coins"]
	if fields["version"] != 1 || !hasLevel || unlocked >= int64(len(levels)) || fields["current"] > unlocked ||
		!hasCoins || coins > 1<<53-1 || best == nil {
		return false
	}
	for i, stars := range best {
		if stars == nil || *stars < 0 || *stars > 3 || (int64(i) > unlocked && *stars != 0) {
			return false
		}
	}
	return true
}

type stats struct {
	RoundID   string `json:"roundId"`
	Index     int    `json:"index"`
	ElapsedMS int    `json:"elapsedMs"`
	Shots     int64  `json:"shots"`
}

type receipt struct {
	stats
	Stars int `json:"stars"`
	Coins int `json:"coins"`
}

type progress struct {
	Version  int   `json:"version"`
	Unlocked int   `json:"unlocked"`
	Coins    int   `json:"coins"`
	Best     []int `json:"best"`
}

func initial() progress {
	return progress{Version: 1, Best: make([]int, len(levels))}
}

func (p *progress) apply(r receipt) {
	p.Coins += r.Coins
	p.Best[r.Index] = max(p.Best[r.Index], r.Stars)
	p.Unlocked = max(p.Unlocked, min(r.Index+1, len(levels)-1))
}

var (
	errInvalid  = errors.New("invalid win")
	errLocked   = errors.New("level locked")
	errConflict = errors.New("round conflict")
)

// Only for an internal caller that has already verified the win.
func (s *service) settleVerifiedWin(player string, win stats) (receipt, error) {
	if strings.TrimSpace(player) == "" || strings.TrimSpace(win.RoundID) == "" || win.Index < 0 || win.Index >= len(levels) {
		return receipt{}, errInvalid
	}
	l := levels[win.Index]
	if win.ElapsedMS < 0 || win.ElapsedMS >= l.Seconds*1000 || win.Shots < int64(l.Count) || win.Shots > 1<<53-1 {
		return receipt{}, errInvalid
	}
	stars := 1
	if win.ElapsedMS <= l.Par*1000 {
		stars++
	}
	if float64(l.Count)/float64(win.Shots) >= l.Accuracy {
		stars++
	}
	return s.recordWin(player, receipt{win, stars, l.Reward + stars*25})
}
