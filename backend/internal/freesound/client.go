package freesound

import (
	"fmt"
	"net/url"

	"github.com/soundeplay/diapason/backend/internal/audiomanifest"
	"github.com/soundeplay/diapason/backend/internal/httpx"
)

const searchURL = "https://freesound.org/apiv2/search/text/"

type Sound struct {
	ID          int               `json:"id"`
	Name        string            `json:"name"`
	Username    string            `json:"username"`
	License     string            `json:"license"`
	Duration    float64           `json:"duration"`
	Tags        []string          `json:"tags"`
	Previews    map[string]string `json:"previews"`
	Description string            `json:"description"`
}

func (s Sound) PreviewURL() string {
	if hq := s.Previews["preview-hq-mp3"]; hq != "" {
		return hq
	}
	return s.Previews["preview-lq-mp3"]
}

func (s Sound) ManifestEntry(filePath string) audiomanifest.Entry {
	return audiomanifest.Entry{
		File:         audiomanifest.RelativePath(filePath),
		Source:       "freesound",
		SourceID:     fmt.Sprintf("%d", s.ID),
		SourceURL:    fmt.Sprintf("https://freesound.org/s/%d/", s.ID),
		License:      s.License,
		Author:       s.Username,
		Tags:         s.Tags,
		DurationSec:  s.Duration,
		DownloadedAt: audiomanifest.Timestamp(),
	}
}

type Client struct {
	APIKey string
}

func (c Client) authorization() string {
	return "Token " + c.APIKey
}

func (c Client) Search(query, filter string, limit int) ([]Sound, error) {
	var found struct {
		Results []Sound `json:"results"`
	}
	if err := httpx.GetJSON(searchURL+"?"+searchParams(query, filter, limit), c.authorization(), &found); err != nil {
		return nil, err
	}
	return found.Results[:min(limit, len(found.Results))], nil
}

func (c Client) Download(url, destPath string) error {
	return httpx.Download(url, c.authorization(), destPath)
}

func searchParams(query, filter string, limit int) string {
	params := url.Values{}
	params.Set("query", query)
	if filter != "" {
		params.Set("filter", filter)
	}
	params.Set("fields", "id,name,username,license,duration,tags,previews,description")
	params.Set("page_size", fmt.Sprintf("%d", limit))
	return params.Encode()
}
