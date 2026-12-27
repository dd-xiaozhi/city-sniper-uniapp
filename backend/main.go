package main

import (
	"log"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

func main() {
	dir := filepath.Join("..", "output", "r01", "backend", "data")
	if err := os.MkdirAll(dir, 0700); err != nil {
		log.Fatal(err)
	}
	s, err := openService(filepath.Join(dir, "city-sniper.sqlite"))
	if err != nil {
		log.Fatal(err)
	}
	server := &http.Server{Addr: "127.0.0.1:8091", Handler: api(s), ReadTimeout: 10 * time.Second, WriteTimeout: 15 * time.Second}
	err = server.ListenAndServe()
	s.close()
	log.Fatal(err)
}
