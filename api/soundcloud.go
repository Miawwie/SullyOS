package handler

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	scapi "github.com/zackradisic/soundcloud-api"
)

type trackResponse struct {
	ID           int64  `json:"id"`
	Title        string `json:"title"`
	Artist       string `json:"artist"`
	ArtworkURL   string `json:"artworkUrl"`
	DurationMS   int64  `json:"durationMs"`
	PermalinkURL string `json:"permalinkUrl"`
	Streamable   bool   `json:"streamable"`
}

var (
	apiMu     sync.Mutex
	apiClient *scapi.API
)

func fetchSoundCloudClientID(client *http.Client) (string, error) {
	if configured := strings.TrimSpace(os.Getenv("SOUNDCLOUD_CLIENT_ID")); configured != "" {
		return configured, nil
	}

	home, err := client.Get("https://soundcloud.com")
	if err != nil {
		return "", err
	}
	defer home.Body.Close()
	if home.StatusCode < 200 || home.StatusCode >= 300 {
		return "", errors.New("SoundCloud homepage request failed")
	}

	homeHTML, err := io.ReadAll(home.Body)
	if err != nil {
		return "", err
	}

	assetPattern := regexp.MustCompile(`https://a-v2\.sndcdn\.com/assets/[^"'\s]+\.js`)
	assets := assetPattern.FindAllString(string(homeHTML), -1)
	if len(assets) == 0 {
		return "", errors.New("SoundCloud client script was not found")
	}

	script, err := client.Get(assets[len(assets)-1])
	if err != nil {
		return "", err
	}
	defer script.Body.Close()
	if script.StatusCode < 200 || script.StatusCode >= 300 {
		return "", errors.New("SoundCloud client script request failed")
	}

	scriptBody, err := io.ReadAll(script.Body)
	if err != nil {
		return "", err
	}

	match := regexp.MustCompile(`,client_id:"([^"]+)"`).FindSubmatch(scriptBody)
	if len(match) != 2 {
		return "", errors.New("SoundCloud client ID was not found")
	}
	return string(match[1]), nil
}

func getSoundCloudAPI() (*scapi.API, error) {
	apiMu.Lock()
	defer apiMu.Unlock()

	if apiClient != nil {
		return apiClient, nil
	}

	httpClient := &http.Client{Timeout: 7 * time.Second}
	clientID, err := fetchSoundCloudClientID(httpClient)
	if err != nil {
		return nil, err
	}

	client, err := scapi.New(scapi.APIOptions{
		ClientID:   clientID,
		HTTPClient: httpClient,
	})
	if err != nil {
		return nil, err
	}

	apiClient = client
	return apiClient, nil
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}

func Handler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "method not allowed"})
		return
	}

	switch r.URL.Query().Get("action") {
	case "search":
		query := strings.TrimSpace(r.URL.Query().Get("q"))
		if query == "" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "q is required"})
			return
		}
		api, err := getSoundCloudAPI()
		if err != nil {
			writeJSON(w, http.StatusBadGateway, map[string]string{"error": "SoundCloud client initialization failed"})
			return
		}

		limit := 30
		if raw := r.URL.Query().Get("limit"); raw != "" {
			if n, parseErr := strconv.Atoi(raw); parseErr == nil {
				if n < 1 {
					n = 1
				}
				if n > 30 {
					n = 30
				}
				limit = n
			}
		}

		result, searchErr := api.Search(scapi.SearchOptions{
			Query: query,
			Limit: limit,
			Kind:  scapi.KindTrack,
		})
		if searchErr != nil {
			writeJSON(w, http.StatusBadGateway, map[string]string{"error": "SoundCloud search failed"})
			return
		}

		tracks, tracksErr := result.GetTracks()
		if tracksErr != nil {
			writeJSON(w, http.StatusBadGateway, map[string]string{"error": "Invalid SoundCloud search response"})
			return
		}

		items := make([]trackResponse, 0, len(tracks))
		for _, track := range tracks {
			if track.ID == 0 || strings.TrimSpace(track.Title) == "" || track.PermalinkURL == "" || !track.Streamable {
				continue
			}
			items = append(items, trackResponse{
				ID:           track.ID,
				Title:        track.Title,
				Artist:       track.User.Username,
				ArtworkURL:   track.ArtworkURL,
				DurationMS:   track.DurationMS,
				PermalinkURL: track.PermalinkURL,
				Streamable:   track.Streamable,
			})
			if len(items) >= limit {
				break
			}
		}

		writeJSON(w, http.StatusOK, map[string]any{"tracks": items})

	case "resolve":
		trackURL := strings.TrimSpace(r.URL.Query().Get("url"))
		parsed, parseErr := url.Parse(trackURL)
		if parseErr != nil || parsed.Scheme != "https" || parsed.Hostname() == "" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "a public SoundCloud track URL is required"})
			return
		}

		host := strings.ToLower(parsed.Hostname())
		if host != "soundcloud.com" && !strings.HasSuffix(host, ".soundcloud.com") {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "only SoundCloud URLs are supported"})
			return
		}

		api, err := getSoundCloudAPI()
		if err != nil {
			writeJSON(w, http.StatusBadGateway, map[string]string{"error": "SoundCloud client initialization failed"})
			return
		}
		streamURL, resolveErr := api.GetDownloadURL(trackURL, "progressive")
		if resolveErr != nil || streamURL == "" {
			writeJSON(w, http.StatusBadGateway, map[string]string{"error": "This SoundCloud track has no available playable stream"})
			return
		}

		writeJSON(w, http.StatusOK, map[string]string{"url": streamURL})

	default:
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "action must be search or resolve"})
	}
}
