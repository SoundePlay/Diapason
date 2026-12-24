package audiomanifest

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"
)

type Entry struct {
	File         string   `json:"file"`
	Source       string   `json:"source"`
	SourceID     string   `json:"sourceId"`
	SourceURL    string   `json:"sourceUrl"`
	License      string   `json:"license"`
	Author       string   `json:"author"`
	Tags         []string `json:"tags,omitempty"`
	DurationSec  float64  `json:"durationSec,omitempty"`
	DownloadedAt string   `json:"downloadedAt"`
	Reviewed     bool     `json:"reviewed"`
}

func RelativePath(path string) string {
	marker := "public" + string(filepath.Separator) + "audio" + string(filepath.Separator)
	if _, after, found := strings.Cut(path, marker); found {
		return after
	}
	return path
}

func Timestamp() string {
	return time.Now().UTC().Format(time.RFC3339)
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
