// Package audiomanifest reads/writes frontend/public/audio/SOURCES.json — the
// license/provenance ledger for every audio file in the sample bank,
// separate from the exercise JSON the site actually uses. Both import
// tools (importer-freesound, importer-zenodo) append to the same file so
// there is one place to check licensing before an exercise ships.
package audiomanifest

import (
	"encoding/json"
	"fmt"
	"os"
)

type Entry struct {
	File        string   `json:"file"`        // path relative to frontend/public/audio/, e.g. "choir/12345.mp3"
	Source      string   `json:"source"`      // "freesound" | "zenodo:musdb18" | "zenodo:medleydb" | ...
	SourceID    string   `json:"sourceId"`    // Freesound sound id, Zenodo record id, etc.
	SourceURL   string   `json:"sourceUrl"`   // permalink to the original page, for attribution
	License     string   `json:"license"`     // as reported by the source, verbatim
	Author      string   `json:"author"`      // username / artist credit, required for CC-BY attribution
	Tags        []string `json:"tags,omitempty"`
	DurationSec float64  `json:"durationSec,omitempty"`
	DownloadedAt string  `json:"downloadedAt"` // RFC3339
	Reviewed    bool     `json:"reviewed"`    // set true by a human once listened to and tagged for an exercise
}

func Load(path string) ([]Entry, error) {
	raw, err := os.ReadFile(path)
	if os.IsNotExist(err) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("read %s: %w", path, err)
	}
	var entries []Entry
	if err := json.Unmarshal(raw, &entries); err != nil {
		return nil, fmt.Errorf("parse %s: %w", path, err)
	}
	return entries, nil
}

func Append(path string, newEntries ...Entry) error {
	existing, err := Load(path)
	if err != nil {
		return err
	}
	existing = append(existing, newEntries...)
	out, err := json.MarshalIndent(existing, "", "  ")
	if err != nil {
		return fmt.Errorf("marshal manifest: %w", err)
	}
	if err := os.WriteFile(path, append(out, '\n'), 0o644); err != nil {
		return fmt.Errorf("write %s: %w", path, err)
	}
	return nil
}
