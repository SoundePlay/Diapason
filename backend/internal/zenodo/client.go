package zenodo

import (
	"errors"
	"fmt"
	"net/url"

	"github.com/soundeplay/diapason/backend/internal/audiomanifest"
	"github.com/soundeplay/diapason/backend/internal/httpx"
)

type Record struct {
	Metadata struct {
		Title   string `json:"title"`
		License struct {
			ID string `json:"id"`
		} `json:"license"`
	} `json:"metadata"`
	Files []File `json:"files"`
}

type File struct {
	Key  string `json:"key"`
	Size int64  `json:"size"`
}

type Client struct {
	Token string
}

func (c Client) authorization() string {
	if c.Token == "" {
		return ""
	}
	return "Bearer " + c.Token
}

func (c Client) Record(id string) (*Record, error) {
	var record Record
	err := httpx.GetJSON("https://zenodo.org/api/records/"+url.PathEscape(id), c.authorization(), &record)
	if errors.Is(err, httpx.ErrStatus) {
		return nil, fmt.Errorf("%w (if this record is access-restricted, request access on its Zenodo page first, then set ZENODO_ACCESS_TOKEN)", err)
	}
	if err != nil {
		return nil, err
	}
	return &record, nil
}

func (c Client) Download(recordID, key, destPath string) error {
	fileURL := fmt.Sprintf("%s/files/%s?download=1", recordURL(recordID), url.PathEscape(key))
	return httpx.Download(fileURL, c.authorization(), destPath)
}

func ManifestEntry(sourceLabel, recordID, filePath, license string) audiomanifest.Entry {
	return audiomanifest.Entry{
		File:         audiomanifest.RelativePath(filePath),
		Source:       sourceLabel,
		SourceID:     recordID,
		SourceURL:    recordURL(recordID),
		License:      license,
		DownloadedAt: audiomanifest.Timestamp(),
	}
}

func recordURL(id string) string {
	return "https://zenodo.org/records/" + url.PathEscape(id)
}
