package main

import (
	"errors"
	"io"
	"mime"
	"net/http"
	"net/netip"
	"strings"

	"github.com/gin-gonic/gin"
)

func problem(c *gin.Context, status int, message string) {
	c.AbortWithStatusJSON(status, gin.H{"error": message})
}

func legacyError(c *gin.Context) {
	if c.Request.Method == http.MethodGet {
		problem(c, 404, "not found")
		return
	}
	c.Header("Allow", "GET")
	if c.Request.Method == http.MethodHead {
		c.AbortWithStatus(405)
	} else {
		problem(c, 405, "read only")
	}
}

func requestPolicy(c *gin.Context) {
	c.Header("Content-Type", "application/json; charset=utf-8")
	c.Header("Cache-Control", "no-store")
	r := c.Request
	// Gin routes on decoded paths. R01 also distinguishes escapes and query strings.
	if r.RequestURI != r.URL.Path {
		legacyError(c)
		return
	}
	if strings.HasPrefix(r.URL.Path, "/local/") {
		peer, err := netip.ParseAddrPort(r.RemoteAddr)
		host, _, _ := strings.Cut(r.Host, ":")
		if err != nil || !peer.Addr().IsLoopback() || host != "127.0.0.1" || len(r.Header.Values("Origin")) != 0 {
			problem(c, 403, "local only")
		}
	}
}

func api(s *service) http.Handler {
	public := make([]metadata, len(levels))
	for i, l := range levels {
		public[i] = l.metadata
	}
	gin.SetMode(gin.ReleaseMode)
	router := gin.New()
	router.RedirectTrailingSlash = false
	router.SetTrustedProxies(nil)
	router.Use(gin.CustomRecoveryWithWriter(nil, func(c *gin.Context, _ any) {
		problem(c, 500, "internal error")
	}), requestPolicy)
	router.NoRoute(legacyError)
	router.GET("/health", func(c *gin.Context) { c.JSON(200, gin.H{"ok": true}) })
	router.GET("/levels", func(c *gin.Context) { c.JSON(200, public) })
	router.GET("/progress", func(c *gin.Context) {
		p, err := s.progress("demo")
		if err != nil {
			problem(c, 500, "storage error")
			return
		}
		c.JSON(200, p)
	})
	router.POST("/local/players", func(c *gin.Context) {
		if c.Request.ContentLength != 0 {
			problem(c, 400, "expected empty body")
			return
		}
		p, err := s.createPlayer()
		if err != nil {
			problem(c, 500, "storage error")
			return
		}
		c.JSON(201, p)
	})
	router.GET("/local/backups/:mode", s.backup)
	router.PUT("/local/backups/:mode", s.backup)
	return router
}

func (s *service) backup(c *gin.Context) {
	r, mode := c.Request, c.Param("mode")
	if mode != "classic" && mode != "webgl" {
		problem(c, 400, "invalid mode")
		return
	}
	token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	if !ok || len(token) != 64 || len(r.Header.Values("Authorization")) != 1 {
		problem(c, 401, "invalid token")
		return
	}
	player, err := s.playerForToken(token)
	if errors.Is(err, errMissing) {
		problem(c, 401, "invalid token")
		return
	}
	if err != nil {
		problem(c, 500, "storage error")
		return
	}
	if r.Method == http.MethodGet {
		raw, err := s.loadBackup(player, mode)
		if errors.Is(err, errMissing) {
			problem(c, 404, "no backup")
		} else if err != nil {
			problem(c, 500, "storage error")
		} else {
			c.JSON(200, raw)
		}
		return
	}
	media, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || media != "application/json" {
		problem(c, 415, "expected application/json")
		return
	}
	raw, err := io.ReadAll(http.MaxBytesReader(c.Writer, r.Body, 4096))
	if err != nil {
		problem(c, 400, "invalid or oversized body")
		return
	}
	if !validBackup(raw) {
		problem(c, 400, "invalid backup")
		return
	}
	if err := s.saveBackup(player, mode, raw); err != nil {
		problem(c, 500, "storage error")
		return
	}
	c.Status(204)
}
