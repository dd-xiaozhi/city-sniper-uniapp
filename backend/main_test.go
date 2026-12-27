package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os/exec"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func TestHTTP(t *testing.T) {
	server := httptest.NewServer(api(testService(t, "")))
	defer server.Close()
	cmd := exec.Command("node", "--input-type=module", "-e", `import {checkHTTP} from './tests/contract.mjs'; await checkHTTP(process.argv[1])`, server.URL)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("%v: %s", err, out)
	}
}

func TestLocalPlayer(t *testing.T) {
	server := httptest.NewServer(api(testService(t, "")))
	defer server.Close()
	res, err := http.Post(server.URL+"/local/players", "application/json", nil)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusCreated {
		t.Fatalf("create local player: got %d, want 201", res.StatusCode)
	}
}

const snapshot = `{"version":1,"current":0,"unlocked":1,"coins":777,"best":[3,0,0,0,0,0,0,0,0,0]}`

func localRequest(t *testing.T, h http.Handler, method, path, token, body string, want int) string {
	t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.RemoteAddr, req.Host = "127.0.0.1:50123", "127.0.0.1:8091"
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	res := httptest.NewRecorder()
	h.ServeHTTP(res, req)
	if res.Code != want || res.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("%s %s: got %d, want %d with no-store", method, path, res.Code, want)
	}
	return strings.TrimSpace(res.Body.String())
}

func newLocalPlayer(t *testing.T, h http.Handler) localPlayer {
	t.Helper()
	body := localRequest(t, h, "POST", "/local/players", "", "", 201)
	var p localPlayer
	if json.Unmarshal([]byte(body), &p) != nil || len(p.ID) != 32 || len(p.Token) != 64 {
		t.Fatal("invalid local credentials")
	}
	return p
}

func TestBackupRestartAndIsolation(t *testing.T) {
	path := filepath.Join(t.TempDir(), "players.sqlite")
	s := testService(t, path)
	h := api(s)
	a, b := newLocalPlayer(t, h), newLocalPlayer(t, h)
	if a.ID == b.ID || a.Token == b.Token {
		t.Fatal("credentials reused")
	}
	const web = "/local/backups/webgl"
	const classic = "/local/backups/classic"
	other := strings.Replace(snapshot, "777", "42", 1)
	localRequest(t, h, "PUT", web, a.Token, snapshot, 204)
	localRequest(t, h, "GET", web, b.Token, "", 404)
	localRequest(t, h, "GET", classic, a.Token, "", 404)
	localRequest(t, h, "PUT", web, b.Token, other, 204)
	localRequest(t, h, "PUT", classic, a.Token, other, 204)
	if err := s.close(); err != nil {
		t.Fatal(err)
	}
	s = testService(t, path)
	h = api(s)
	if localRequest(t, h, "GET", web, a.Token, "", 200) != snapshot ||
		localRequest(t, h, "GET", web, b.Token, "", 200) != other ||
		localRequest(t, h, "GET", classic, a.Token, "", 200) != other {
		t.Fatal("backup lost or mixed across players or modes")
	}
	if !reflect.DeepEqual(mustProgress(t, s, a.ID), initial()) {
		t.Fatal("backup altered verified progress")
	}
	if _, err := s.settleVerifiedWin(a.ID, stats{"r", 1, 1000, 7}); err != errLocked {
		t.Fatalf("backup unlocked verified level: %v", err)
	}
}

func TestRejectedBackupPreservesSnapshot(t *testing.T) {
	h := api(testService(t, ""))
	token := newLocalPlayer(t, h).Token
	const path = "/local/backups/webgl"
	localRequest(t, h, "PUT", path, token, snapshot, 204)
	for _, bad := range []string{"", strings.Repeat("0", 64)} {
		localRequest(t, h, "GET", path, bad, "", 401)
		localRequest(t, h, "PUT", path, bad, snapshot, 401)
	}
	localRequest(t, h, "POST", "/local/players", "", "{}", 400)
	localRequest(t, h, "PUT", "/local/backups/unknown", token, snapshot, 400)
	for _, bad := range []string{
		"{}", "null", snapshot + "{}", strings.Repeat(" ", 4096) + snapshot,
		`{"player":"demo",` + snapshot[1:], `{"coins":99,` + snapshot[1:],
		strings.Replace(snapshot, `"current":0`, `"current":2`, 1),
		strings.Replace(snapshot, `"unlocked":1`, `"unlocked":10`, 1),
		strings.Replace(snapshot, "777", "9007199254740992", 1),
		strings.Replace(snapshot, "777", "-1", 1),
		strings.Replace(snapshot, "777", "null", 1),
		strings.Replace(snapshot, "[3", "[4", 1),
		strings.Replace(snapshot, "[3", "[null", 1),
		strings.Replace(snapshot, "[3,0,0", "[3,0,1", 1),
		strings.Replace(snapshot, "[3,0", "[3", 1),
	} {
		localRequest(t, h, "PUT", path, token, bad, 400)
	}
	if localRequest(t, h, "GET", path, token, "", 200) != snapshot {
		t.Fatal("invalid write replaced backup")
	}
}

func TestLocalOnly(t *testing.T) {
	h := api(testService(t, ""))
	for _, tc := range []struct{ peer, host, origin string }{
		{"192.0.2.1:1234", "127.0.0.1:8091", ""},
		{"127.0.0.1:1234", "example.org", ""},
		{"127.0.0.1:1234", "127.0.0.1:8091", "https://example.org"},
	} {
		req := httptest.NewRequest("POST", "/local/players", nil)
		req.RemoteAddr, req.Host = tc.peer, tc.host
		req.Header.Set("Origin", tc.origin)
		res := httptest.NewRecorder()
		h.ServeHTTP(res, req)
		if res.Code != 403 {
			t.Fatalf("expected local-only rejection, got %d", res.Code)
		}
	}
}

func TestExactRoutesAndStorageErrors(t *testing.T) {
	s := testService(t, "")
	h := api(s)
	player := newLocalPlayer(t, h)
	const path = "/local/backups/webgl"
	for _, uri := range []string{path + "/", path + "?", "/local/backups/%77ebgl", "/local//backups/webgl"} {
		localRequest(t, h, "GET", uri, player.Token, "", 404)
		localRequest(t, h, "PUT", uri, player.Token, snapshot, 405)
	}
	localRequest(t, h, "GET", path, player.Token, "", 404)
	localRequest(t, h, "PUT", path, player.Token, snapshot, 204)
	updated := strings.Replace(snapshot, "777", "18", 1)
	localRequest(t, h, "PUT", path, player.Token, updated, 204)
	if localRequest(t, h, "GET", path, player.Token, "", 200) != updated {
		t.Fatal("backup replacement failed")
	}
	if err := s.close(); err != nil {
		t.Fatal(err)
	}
	if localRequest(t, h, "GET", path, player.Token, "", 500) != `{"error":"storage error"}` {
		t.Fatal("unexpected storage error detail")
	}
}
