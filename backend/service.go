package main

import (
	"errors"
	"slices"
	"strings"
	"sync"
)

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

type playerState struct {
	progress progress
	receipts map[string]receipt
}

type service struct {
	mu      sync.Mutex
	players map[string]*playerState
}

func newService() *service { return &service{players: make(map[string]*playerState)} }

func (s *service) progress(player string) progress {
	s.mu.Lock()
	defer s.mu.Unlock()
	state := s.players[player]
	if state == nil {
		return initial()
	}
	p := state.progress
	p.Best = slices.Clone(p.Best)
	return p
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
	s.mu.Lock()
	defer s.mu.Unlock()
	state := s.players[player]
	if state == nil {
		state = &playerState{initial(), make(map[string]receipt)}
	}
	p := &state.progress
	if win.Index > p.Unlocked {
		return receipt{}, errLocked
	}
	if prev, ok := state.receipts[win.RoundID]; ok {
		if prev.stats != win {
			return receipt{}, errConflict
		}
		return prev, nil
	}
	stars := 1
	if win.ElapsedMS <= l.Par*1000 {
		stars++
	}
	if float64(l.Count)/float64(win.Shots) >= l.Accuracy {
		stars++
	}
	r := receipt{win, stars, l.Reward + stars*25}
	p.Coins += r.Coins
	p.Best[win.Index] = max(p.Best[win.Index], stars)
	p.Unlocked = max(p.Unlocked, min(win.Index+1, len(levels)-1))
	state.receipts[win.RoundID] = r
	s.players[player] = state
	return r, nil
}
