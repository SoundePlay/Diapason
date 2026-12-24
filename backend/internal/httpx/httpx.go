package httpx

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
)

var ErrStatus = errors.New("HTTP")

func get(url, authorization string) (*http.Response, error) {
	req, err := http.NewRequest(http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	if authorization != "" {
		req.Header.Set("Authorization", authorization)
	}
	return http.DefaultClient.Do(req)
}

func GetJSON(url, authorization string, into any) error {
	res, err := get(url, authorization)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(res.Body)
		return fmt.Errorf("%w %d: %s", ErrStatus, res.StatusCode, body)
	}
	return json.NewDecoder(res.Body).Decode(into)
}

func Download(url, authorization, destPath string) error {
	res, err := get(url, authorization)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("%w %d", ErrStatus, res.StatusCode)
	}
	return save(res.Body, destPath)
}

func save(source io.Reader, destPath string) error {
	out, err := os.Create(destPath)
	if err != nil {
		return err
	}
	defer out.Close()
	_, err = io.Copy(out, source)
	return err
}
