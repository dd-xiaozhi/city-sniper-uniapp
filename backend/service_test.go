package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os/exec"
	"path/filepath"
	"reflect"
	"sync"
	"testing"
)

func testService(t *testing.T, path string) *service {
	t.Helper()
	if path == "" {
		path = filepath.Join(t.TempDir(), "game.sqlite")
	}
	s, err := openService(path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { s.close() })
	return s
}

func mustProgress(t *testing.T, s *service, player string) progress {
	t.Helper()
	p, err := s.progress(player)
	if err != nil {
		t.Fatal(err)
	}
	return p
}

func TestReceiptRestart(t *testing.T) {
	path := filepath.Join(t.TempDir(), "重启 test.sqlite")
	s := testService(t, path)
	win := stats{"r1", 0, 90000, 4}
	want := receipt{win, 3, 125}
	if got, err := s.settleVerifiedWin("a", win); err != nil || got != want {
		t.Fatal(got, err)
	}
	if err := s.close(); err != nil {
		t.Fatal(err)
	}
	s = testService(t, path)
	if got, err := s.settleVerifiedWin("a", win); err != nil || got != want {
		t.Fatal(got, err)
	}
	win.Shots++
	if _, err := s.settleVerifiedWin("a", win); err != errConflict {
		t.Fatalf("changed replay: %v", err)
	}
	if got, err := s.settleVerifiedWin("b", win); err != nil || got.Coins != 100 {
		t.Fatal(got, err)
	}
	p := mustProgress(t, s, "a")
	if p.Coins != 125 || p.Unlocked != 1 || p.Best[0] != 3 || mustProgress(t, s, "b").Coins != 100 {
		t.Fatal("progress duplicated or mixed across players", p)
	}
}

func TestReceiptRollback(t *testing.T) {
	s := testService(t, "")
	// Force the second write to fail after progress has been updated.
	if err := s.db.Exec(`CREATE TRIGGER interrupt_receipt BEFORE INSERT ON receipts
		BEGIN SELECT RAISE(ABORT, 'test rollback'); END`).Error; err != nil {
		t.Fatal(err)
	}
	win := stats{"r", 0, 100, 3}
	if _, err := s.settleVerifiedWin("a", win); err == nil {
		t.Fatal("missing receipt write error")
	}
	if !reflect.DeepEqual(mustProgress(t, s, "a"), initial()) {
		t.Fatal("partial progress committed")
	}
	if err := s.db.Exec("DROP TRIGGER interrupt_receipt").Error; err != nil {
		t.Fatal(err)
	}
	if _, err := s.settleVerifiedWin("a", win); err != nil || mustProgress(t, s, "a").Coins != 125 {
		t.Fatal("retry after rollback", err)
	}
}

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
	s := testService(t, "")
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
		if p := mustProgress(t, s, player); !reflect.DeepEqual(p, row.Progress) {
			t.Fatal(win, p, row.Progress)
		}
	}
}

func TestReject(t *testing.T) {
	s := testService(t, "")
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
	if !reflect.DeepEqual(mustProgress(t, s, "demo"), initial()) {
		t.Fatal("progress changed")
	}
}

func TestConcurrentRetry(t *testing.T) {
	path := filepath.Join(t.TempDir(), "shared.sqlite")
	s := testService(t, path)
	second := testService(t, path)
	win := stats{"same", 0, 0, 3}
	want := receipt{win, 3, levels[0].Reward + 75}
	var wg sync.WaitGroup
	for i := range 100 {
		writer := []*service{s, second}[i%2]
		wg.Add(1)
		go func() {
			defer wg.Done()
			got, err := writer.settleVerifiedWin("demo", win)
			if err != nil || got != want {
				t.Error(got, err)
			}
			p, err := writer.progress("demo")
			if err != nil {
				t.Error(err)
				return
			}
			p.Best[0] = 0
		}()
	}
	wg.Wait()
	for _, other := range []stats{{"same", 0, 1, 3}, {"same", 1, 0, int64(levels[1].Count)}} {
		if _, err := s.settleVerifiedWin("demo", other); err != errConflict {
			t.Fatal(err)
		}
	}
	if mustProgress(t, s, "other").Coins != 0 {
		t.Fatal("player leak")
	}
	if _, err := s.settleVerifiedWin("other", win); err != nil || mustProgress(t, s, "other").Coins != want.Coins {
		t.Fatal(err)
	}
	res := httptest.NewRecorder()
	api(s).ServeHTTP(res, httptest.NewRequest(http.MethodGet, "/progress", nil))
	var p progress
	if err := json.Unmarshal(res.Body.Bytes(), &p); err != nil || p.Coins != want.Coins || p.Best[0] != 3 || p.Unlocked != 1 {
		t.Fatal(p, err)
	}
}
