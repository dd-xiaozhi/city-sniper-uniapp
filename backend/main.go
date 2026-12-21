package main

import (
	"encoding/json"
	"log"
	"net/http"
)

func api(s *service) http.Handler {
	public := make([]metadata, len(levels))
	for i, l := range levels {
		public[i] = l.metadata
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		var body any
		switch {
		case r.Method != http.MethodGet:
			w.Header().Set("Allow", "GET")
			w.WriteHeader(http.StatusMethodNotAllowed)
			body = map[string]string{"error": "read only"}
		case r.RequestURI == "/health":
			body = map[string]bool{"ok": true}
		case r.RequestURI == "/levels":
			body = public
		case r.RequestURI == "/progress":
			body = s.progress("demo")
		default:
			w.WriteHeader(http.StatusNotFound)
			body = map[string]string{"error": "not found"}
		}
		if r.Method != http.MethodHead {
			json.NewEncoder(w).Encode(body)
		}
	})
}

func main() {
	log.Fatal(http.ListenAndServe("127.0.0.1:8091", api(newService())))
}
