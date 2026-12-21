// Command importer-freesound searches Freesound and downloads preview
// audio + license metadata for candidate samples. It never writes exercise
// JSON directly — a human still has to listen to each download and decide
// what it's an exercise *for* (which tessiture, which instruments, what the
// correct answer is). This tool only gets license-safe candidates onto
// disk with their provenance recorded in frontend/public/audio/SOURCES.json.
//
// Requires a Freesound API key: https://freesound.org/apiv2/apply/
//
// Usage:
//
//	export FREESOUND_API_KEY=xxxx
//	go run ./cmd/importer-freesound \
//	  -query "choir soprano solo" \
//	  -filter 'license:"Creative Commons 0"' \
//	  -out ../frontend/public/audio/choir \
//	  -limit 10
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/soundeplay/diapason/backend/internal/audiomanifest"
)

const searchURL = "https://freesound.org/apiv2/search/text/"

type searchResponse struct {
	Count   int              `json:"count"`
	Results []freesoundSound `json:"results"`
}

type freesoundSound struct {
	ID          int               `json:"id"`
	Name        string            `json:"name"`
	Username    string            `json:"username"`
	License     string            `json:"license"`
	Duration    float64           `json:"duration"`
	Tags        []string          `json:"tags"`
	Previews    map[string]string `json:"previews"`
	Description string            `json:"description"`
}

func main() {
	query := flag.String("query", "", "Freesound search query (required), e.g. \"choir soprano solo\"")
	filter := flag.String("filter", `license:"Creative Commons 0"`, "Freesound filter query, see https://freesound.org/docs/api/resources_apiv2.html#search-resources")
	limit := flag.Int("limit", 10, "max number of results to download")
	outDir := flag.String("out", "./imports/freesound", "directory to save downloaded previews into")
	manifestPath := flag.String("manifest", "../frontend/public/audio/SOURCES.json", "path to the provenance manifest to append to")
	flag.Parse()

	if *query == "" {
		fmt.Fprintln(os.Stderr, "error: -query is required")
		flag.Usage()
		os.Exit(2)
	}
	apiKey := os.Getenv("FREESOUND_API_KEY")
	if apiKey == "" {
		log.Fatal("FREESOUND_API_KEY environment variable is not set — get one at https://freesound.org/apiv2/apply/")
	}

	if err := os.MkdirAll(*outDir, 0o755); err != nil {
		log.Fatalf("mkdir %s: %v", *outDir, err)
	}

	results, err := search(*query, *filter, *limit, apiKey)
	if err != nil {
		log.Fatalf("search: %v", err)
	}
	fmt.Printf("found %d candidate(s) for query %q\n", len(results), *query)

	var entries []audiomanifest.Entry
	for _, sound := range results {
		previewURL := sound.Previews["preview-hq-mp3"]
		if previewURL == "" {
			previewURL = sound.Previews["preview-lq-mp3"]
		}
		if previewURL == "" {
			fmt.Printf("  skip %d (%s): no mp3 preview available\n", sound.ID, sound.Name)
			continue
		}

		filename := fmt.Sprintf("%d.mp3", sound.ID)
		destPath := filepath.Join(*outDir, filename)
		if err := downloadFile(previewURL, apiKey, destPath); err != nil {
			fmt.Printf("  FAILED %d (%s): %v\n", sound.ID, sound.Name, err)
			continue
		}
		fmt.Printf("  saved %s <- %q by %s (%s)\n", destPath, sound.Name, sound.Username, sound.License)

		entries = append(entries, audiomanifest.Entry{
			File:         relativeToDataAudio(destPath),
			Source:       "freesound",
			SourceID:     fmt.Sprintf("%d", sound.ID),
			SourceURL:    fmt.Sprintf("https://freesound.org/s/%d/", sound.ID),
			License:      sound.License,
			Author:       sound.Username,
			Tags:         sound.Tags,
			DurationSec:  sound.Duration,
			DownloadedAt: time.Now().UTC().Format(time.RFC3339),
			Reviewed:     false,
		})
	}

	if len(entries) == 0 {
		fmt.Println("nothing downloaded, manifest unchanged")
		return
	}
	if err := audiomanifest.Append(*manifestPath, entries...); err != nil {
		log.Fatalf("append manifest: %v", err)
	}
	fmt.Printf("appended %d entr%s to %s\n", len(entries), plural(len(entries)), *manifestPath)
	fmt.Println("Next: listen to each file, then hand-author entries in frontend/src/data/exercises/<module>.json referencing it (see docs/METADATA_SCHEMA.md). Mark \"reviewed\": true in SOURCES.json once done.")
}

func search(query, filter string, limit int, apiKey string) ([]freesoundSound, error) {
	q := url.Values{}
	q.Set("query", query)
	if filter != "" {
		q.Set("filter", filter)
	}
	q.Set("fields", "id,name,username,license,duration,tags,previews,description")
	q.Set("page_size", fmt.Sprintf("%d", limit))
	req, err := http.NewRequest(http.MethodGet, searchURL+"?"+q.Encode(), nil)
	if err != nil {
		return nil, err
	}
	// Header rather than ?token=: keeps the key out of URLs and logs.
	req.Header.Set("Authorization", "Token "+apiKey)
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()

	if res.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(res.Body)
		return nil, fmt.Errorf("HTTP %d: %s", res.StatusCode, string(body))
	}

	var parsed searchResponse
	if err := json.NewDecoder(res.Body).Decode(&parsed); err != nil {
		return nil, err
	}
	if limit < len(parsed.Results) {
		return parsed.Results[:limit], nil
	}
	return parsed.Results, nil
}

func downloadFile(rawURL, apiKey, destPath string) error {
	req, err := http.NewRequest(http.MethodGet, rawURL, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Token "+apiKey)

	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("HTTP %d", res.StatusCode)
	}

	out, err := os.Create(destPath)
	if err != nil {
		return err
	}
	defer out.Close()
	_, err = io.Copy(out, res.Body)
	return err
}

// relativeToDataAudio best-effort strips everything up to and including a
// "public/audio/" path segment, so manifest entries store paths the way
// docs/METADATA_SCHEMA.md expects (relative to frontend/public/audio/), regardless of
// what -out was passed as.
func relativeToDataAudio(path string) string {
	marker := "public" + string(filepath.Separator) + "audio" + string(filepath.Separator)
	if idx := strings.Index(path, marker); idx != -1 {
		return path[idx+len(marker):]
	}
	return path
}

func plural(n int) string {
	if n == 1 {
		return "y"
	}
	return "ies"
}
