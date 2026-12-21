package main

import (
	"net/http/httptest"
	"os/exec"
	"testing"
)

func TestHTTP(t *testing.T) {
	server := httptest.NewServer(api(newService()))
	defer server.Close()
	cmd := exec.Command("node", "--input-type=module", "-e", `import {checkHTTP} from './tests/contract.mjs'; await checkHTTP(process.argv[1])`, server.URL)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("%v: %s", err, out)
	}
}
