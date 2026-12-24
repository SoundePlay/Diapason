package main

import (
	"flag"
	"fmt"
	"log"
	"os"
	"path/filepath"

	"github.com/soundeplay/diapason/backend/internal/audiomanifest"
	"github.com/soundeplay/diapason/backend/internal/freesound"
)

type options struct {
	query, filter, outDir, manifestPath string
	limit                               int
}

func parseOptions() options {
	var o options
	flag.StringVar(&o.query, "query", "", "Freesound search query (required), e.g. \"choir soprano solo\"")
	flag.StringVar(&o.filter, "filter", `license:"Creative Commons 0"`, "Freesound filter query, see https://freesound.org/docs/api/resources_apiv2.html#search-resources")
	flag.IntVar(&o.limit, "limit", 10, "max number of results to download")
	flag.StringVar(&o.outDir, "out", "./imports/freesound", "directory to save downloaded previews into")
	flag.StringVar(&o.manifestPath, "manifest", "../frontend/public/audio/SOURCES.json", "path to the provenance manifest to append to")
	flag.Parse()
	if o.query == "" {
		fmt.Fprintln(os.Stderr, "error: -query is required")
		flag.Usage()
		os.Exit(2)
	}
	return o
}

func main() {
	o := parseOptions()
	apiKey := os.Getenv("FREESOUND_API_KEY")
	if apiKey == "" {
		log.Fatal("FREESOUND_API_KEY environment variable is not set — get one at https://freesound.org/apiv2/apply/")
	}
	if err := run(o, freesound.Client{APIKey: apiKey}); err != nil {
		log.Fatal(err)
	}
}

func run(o options, client freesound.Client) error {
	if err := os.MkdirAll(o.outDir, 0o755); err != nil {
		return fmt.Errorf("mkdir %s: %w", o.outDir, err)
	}
	sounds, err := client.Search(o.query, o.filter, o.limit)
	if err != nil {
		return fmt.Errorf("search: %w", err)
	}
	fmt.Printf("found %d candidate(s) for query %q\n", len(sounds), o.query)
	return record(o.manifestPath, importAll(client, sounds, o.outDir))
}

func importAll(client freesound.Client, sounds []freesound.Sound, outDir string) []audiomanifest.Entry {
	var entries []audiomanifest.Entry
	for _, sound := range sounds {
		if entry, ok := importSound(client, sound, outDir); ok {
			entries = append(entries, entry)
		}
	}
	return entries
}

func importSound(client freesound.Client, sound freesound.Sound, outDir string) (audiomanifest.Entry, bool) {
	previewURL := sound.PreviewURL()
	if previewURL == "" {
		fmt.Printf("  skip %d (%s): no mp3 preview available\n", sound.ID, sound.Name)
		return audiomanifest.Entry{}, false
	}
	destPath := filepath.Join(outDir, fmt.Sprintf("%d.mp3", sound.ID))
	if err := client.Download(previewURL, destPath); err != nil {
		fmt.Printf("  FAILED %d (%s): %v\n", sound.ID, sound.Name, err)
		return audiomanifest.Entry{}, false
	}
	fmt.Printf("  saved %s <- %q by %s (%s)\n", destPath, sound.Name, sound.Username, sound.License)
	return sound.ManifestEntry(destPath), true
}

func record(manifestPath string, entries []audiomanifest.Entry) error {
	if len(entries) == 0 {
		fmt.Println("nothing downloaded, manifest unchanged")
		return nil
	}
	if err := audiomanifest.Append(manifestPath, entries...); err != nil {
		return fmt.Errorf("append manifest: %w", err)
	}
	fmt.Printf("appended %d entr%s to %s\n", len(entries), plural(len(entries)), manifestPath)
	fmt.Println("Next: listen to each file, then hand-author entries in frontend/src/data/exercises/<module>.json referencing it (see docs/METADATA_SCHEMA.md). Mark \"reviewed\": true in SOURCES.json once done.")
	return nil
}

func plural(n int) string {
	if n == 1 {
		return "y"
	}
	return "ies"
}
