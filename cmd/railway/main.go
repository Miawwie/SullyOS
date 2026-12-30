package main

import (
	"log"
	"net/http"
	"os"
	"time"

	soundcloud "github.com/miawwie/sullyos/api"
)

func main() {
	addr := os.Getenv("SOUNDCLOUD_LISTEN_ADDR")
	if addr == "" {
		addr = "127.0.0.1:8081"
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})
	mux.HandleFunc("/api/soundcloud", soundcloud.Handler)

	server := &http.Server{
		Addr:              addr,
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}

	log.Printf("SoundCloud API listener started on %s", addr)
	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatal(err)
	}
}
