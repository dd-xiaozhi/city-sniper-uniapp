package main

import (
	_ "embed"
	"encoding/json"
)

type metadata struct {
	Index   int    `json:"index"`
	Name    string `json:"name"`
	Seconds int    `json:"seconds"`
	Count   int    `json:"count"`
}

type level struct {
	metadata
	Par      int
	Accuracy float64
	Reward   int
}

//go:embed levels.json
var data []byte

var levels []level

func init() {
	if err := json.Unmarshal(data, &levels); err != nil {
		panic(err)
	}
}
