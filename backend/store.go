package main

import (
	"encoding/json"
	"errors"
	"net/url"
	"path/filepath"

	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"gorm.io/gorm/logger"
	_ "modernc.org/sqlite"
)

type store struct{ db *gorm.DB }

var errMissing = gorm.ErrRecordNotFound

type progressRow struct {
	Player string `gorm:"primaryKey"`
	State  []byte
}

type receiptRow struct {
	Player  string `gorm:"primaryKey"`
	RoundID string `gorm:"primaryKey"`
	Result  []byte
}

type backupRow struct {
	Player string `gorm:"primaryKey"`
	Mode   string `gorm:"primaryKey"`
	State  []byte
}

type playerRow struct {
	ID        string
	TokenHash []byte
}

func openService(path string) (*service, error) {
	abs, err := filepath.Abs(path)
	if err != nil {
		return nil, err
	}
	// Acquire the SQLite writer lock before reading progress, including across processes.
	dsn := "file:" + (&url.URL{Path: filepath.ToSlash(abs)}).EscapedPath() +
		"?_txlock=immediate&_pragma=busy_timeout(5000)&_pragma=foreign_keys(1)"
	db, err := gorm.Open(sqlite.New(sqlite.Config{DriverName: "sqlite", DSN: dsn}),
		&gorm.Config{Logger: logger.Discard})
	if err != nil {
		return nil, err
	}
	pool, err := db.DB()
	if err != nil {
		return nil, err
	}
	pool.SetMaxOpenConns(1)
	// Keep the exact R01 schema without rebuilding existing tables or their constraints.
	err = db.Exec(`
		CREATE TABLE IF NOT EXISTS progress (
			player TEXT PRIMARY KEY, state BLOB NOT NULL
		);
		CREATE TABLE IF NOT EXISTS receipts (
			player TEXT NOT NULL, round_id TEXT NOT NULL, result BLOB NOT NULL,
			PRIMARY KEY (player, round_id)
		);
		CREATE TABLE IF NOT EXISTS local_players (
			id TEXT PRIMARY KEY, token_hash BLOB UNIQUE NOT NULL
		);
		CREATE TABLE IF NOT EXISTS backups (
			player TEXT NOT NULL REFERENCES local_players(id), mode TEXT NOT NULL,
			state BLOB NOT NULL, PRIMARY KEY (player, mode)
		);`).Error
	if err != nil {
		pool.Close()
		return nil, err
	}
	return &service{store{db}}, nil
}

func (s store) close() error {
	pool, err := s.db.DB()
	if err != nil {
		return err
	}
	return pool.Close()
}

func (s store) progress(player string) (progress, error) {
	var row progressRow
	err := s.db.Table("progress").Take(&row, "player = ?", player).Error
	if errors.Is(err, errMissing) {
		return initial(), nil
	}
	if err != nil {
		return progress{}, err
	}
	var p progress
	if err := json.Unmarshal(row.State, &p); err != nil || p.Version != 1 || len(p.Best) != len(levels) {
		return progress{}, errors.New("invalid stored progress")
	}
	return p, nil
}

func (s store) recordWin(player string, r receipt) (receipt, error) {
	err := s.db.Transaction(func(tx *gorm.DB) error {
		p, err := (store{tx}).progress(player)
		if err != nil {
			return err
		}
		if r.Index > p.Unlocked {
			return errLocked
		}
		var row receiptRow
		err = tx.Table("receipts").Take(&row, "player = ? AND round_id = ?", player, r.RoundID).Error
		if err == nil {
			var prev receipt
			if err := json.Unmarshal(row.Result, &prev); err != nil {
				return err
			}
			if prev.stats != r.stats {
				return errConflict
			}
			r = prev
			return nil
		}
		if !errors.Is(err, errMissing) {
			return err
		}
		p.apply(r)
		state, err := json.Marshal(p)
		if err != nil {
			return err
		}
		result, err := json.Marshal(r)
		if err != nil {
			return err
		}
		if err := tx.Table("progress").Clauses(clause.OnConflict{UpdateAll: true}).Create(&progressRow{player, state}).Error; err != nil {
			return err
		}
		return tx.Table("receipts").Create(&receiptRow{player, r.RoundID, result}).Error
	})
	if err != nil {
		return receipt{}, err
	}
	return r, nil
}

func (s store) insertPlayer(id string, hash []byte) error {
	return s.db.Table("local_players").Create(&playerRow{id, hash}).Error
}

func (s store) findPlayer(hash []byte) (string, error) {
	var row playerRow
	err := s.db.Table("local_players").Select("id").Take(&row, "token_hash = ?", hash).Error
	return row.ID, err
}

func (s store) loadBackup(player, mode string) (json.RawMessage, error) {
	var row backupRow
	err := s.db.Table("backups").Take(&row, "player = ? AND mode = ?", player, mode).Error
	return row.State, err
}

func (s store) saveBackup(player, mode string, raw []byte) error {
	return s.db.Table("backups").Clauses(clause.OnConflict{UpdateAll: true}).Create(&backupRow{player, mode, raw}).Error
}
