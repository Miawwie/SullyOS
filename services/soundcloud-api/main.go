package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	scapi "github.com/zackradisic/soundcloud-api"
)

type trackResponse struct {
	ID int64 `json:"id"`
	Title string `json:"title"`
	Artist string `json:"artist"`
	ArtworkURL string `json:"artworkUrl"`
	DurationMS int64 `json:"durationMs"`
	PermalinkURL string `json:"permalinkUrl"`
	Streamable bool `json:"streamable"`
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}

func main() {
	mux := http.NewServeMux()
	client := &http.Client{Timeout: 20 * time.Second}
	api, err := scapi.New(scapi.APIOptions{HTTPClient: client})
	if err != nil {
		log.Fatalf("initialize SoundCloud client: %v", err)
	}

	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status":"ok", "provider":"soundcloud"})
	})

	mux.HandleFunc("/search", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet { writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error":"method not allowed"}); return }
		query := strings.TrimSpace(r.URL.Query().Get("q"))
		if query == "" { writeJSON(w, http.StatusBadRequest, map[string]string{"error":"q is required"}); return }
		result, err := api.Search(scapi.SearchOptions{Query: query})
		if err != nil { writeJSON(w, http.StatusBadGateway, map[string]string{"error":err.Error()}); return }
		tracks, err := result.GetTracks()
		if err != nil { writeJSON(w, http.StatusBadGateway, map[string]string{"error":err.Error()}); return }
		limit := 30
		if raw := r.URL.Query().Get("limit"); raw != "" { if n,e := strconv.Atoi(raw); e == nil && n > 0 && n < limit { limit = n } }
		out := make([]trackResponse, 0, limit)
		for _, t := range tracks {
			if len(out) >= limit { break }
			if t.ID == 0 || t.Title == "" { continue }
			artist := t.User.Username
			out = append(out, trackResponse{ID:t.ID, Title:t.Title, Artist:artist, ArtworkURL:t.ArtworkURL, DurationMS:t.DurationMS, PermalinkURL:t.PermalinkURL, Streamable:t.Streamable})
		}
		writeJSON(w, http.StatusOK, map[string]any{"tracks":out})
	})

	mux.HandleFunc("/resolve", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet { writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error":"method not allowed"}); return }
		trackURL := strings.TrimSpace(r.URL.Query().Get("url"))
		if !strings.HasPrefix(trackURL, "https://soundcloud.com/") { writeJSON(w, http.StatusBadRequest, map[string]string{"error":"a public SoundCloud track URL is required"}); return }
		streamURL, err := api.GetDownloadURL(trackURL, "progressive")
		if err != nil { writeJSON(w, http.StatusBadGateway, map[string]string{"error":err.Error()}); return }
		writeJSON(w, http.StatusOK, map[string]string{"url":streamURL})
	})

	addr := ":" + os.Getenv("PORT")
	if addr == ":" { addr = ":8080" }
	log.Printf("SoundCloud API service listening on %s", addr)
	log.Fatal(http.ListenAndServe(addr, mux))
}
