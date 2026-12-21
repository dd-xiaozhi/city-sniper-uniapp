package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os/exec"
	"reflect"
	"sync"
	"testing"
)

func TestAllLevels(t *testing.T) {
	out, err := exec.Command("node", "--input-type=module", "-e", `import {wins} from './tests/contract.mjs'; console.log(JSON.stringify(wins()))`).Output()
	if err != nil {
		t.Fatal(err)
	}
	var rows []struct {
		Win struct {
			Player string
			stats
		}
		Receipt  receipt
		Progress progress
	}
	if err := json.Unmarshal(out, &rows); err != nil {
		t.Fatal(err)
	}
	if len(rows) != 5*len(levels) {
		t.Fatal(len(rows))
	}
	s := newService()
	for _, row := range rows {
		player, win := row.Win.Player, row.Win.stats
		for range 2 {
			got, err := s.settleVerifiedWin(player, win)
			if err != nil || got != row.Receipt {
				t.Fatalf("%+v: %+v %v, want %+v", win, got, err, row.Receipt)
			}
		}
		win.Shots++
		if _, err := s.settleVerifiedWin(player, win); err != errConflict {
			t.Fatal(win, err)
		}
		if p := s.progress(player); !reflect.DeepEqual(p, row.Progress) {
			t.Fatal(win, p, row.Progress)
		}
	}
}

func TestReject(t *testing.T) {
	s := newService()
	for _, w := range []stats{
		{" ", 0, 1, 3}, {"x", -1, 1, 3}, {"x", len(levels), 1, 3}, {"x", 0, -1, 3},
		{"x", 0, levels[0].Seconds * 1000, 3}, {"x", 0, 1, 2}, {"x", 0, 1, 1 << 53},
	} {
		if _, err := s.settleVerifiedWin("demo", w); err != errInvalid {
			t.Fatal(w, err)
		}
	}
	if _, err := s.settleVerifiedWin(" ", stats{"x", 0, 0, 3}); err != errInvalid {
		t.Fatal(err)
	}
	if _, err := s.settleVerifiedWin("demo", stats{"x", 1, 0, int64(levels[1].Count)}); err != errLocked {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(s.progress("demo"), initial()) {
		t.Fatal("progress changed")
	}
}

func TestConcurrentRetry(t *testing.T) {
	s := newService()
	win := stats{"same", 0, 0, 3}
	want := receipt{win, 3, levels[0].Reward + 75}
	var wg sync.WaitGroup
	for range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			got, err := s.settleVerifiedWin("demo", win)
			if err != nil || got != want {
				t.Error(got, err)
			}
			s.progress("demo").Best[0] = 0
		}()
	}
	wg.Wait()
	for _, other := range []stats{{"same", 0, 1, 3}, {"same", 1, 0, int64(levels[1].Count)}} {
		if _, err := s.settleVerifiedWin("demo", other); err != errConflict {
			t.Fatal(err)
		}
	}
	if s.progress("other").Coins != 0 {
		t.Fatal("player leak")
	}
	if _, err := s.settleVerifiedWin("other", win); err != nil || s.progress("other").Coins != want.Coins {
		t.Fatal(err)
	}
	res := httptest.NewRecorder()
	api(s).ServeHTTP(res, httptest.NewRequest(http.MethodGet, "/progress", nil))
	var p progress
	if err := json.Unmarshal(res.Body.Bytes(), &p); err != nil || p.Coins != want.Coins || p.Best[0] != 3 || p.Unlocked != 1 {
		t.Fatal(p, err)
	}
}
