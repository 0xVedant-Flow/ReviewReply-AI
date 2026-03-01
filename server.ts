import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";

const db = new Database("reviews.db");

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    platform TEXT,
    review_text TEXT,
    rating INTEGER,
    response_text TEXT,
    tone TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );
  CREATE TABLE IF NOT EXISTS tokens (
    platform TEXT PRIMARY KEY,
    access_token TEXT,
    refresh_token TEXT,
    expires_at INTEGER
  );
  CREATE TABLE IF NOT EXISTS drafts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    platform TEXT,
    review_text TEXT,
    rating INTEGER,
    suggested_response TEXT,
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Default settings
const defaultSettings = [
  { key: 'auto_reply_enabled', value: 'false' },
  { key: 'auto_reply_delay', value: '30' }, // minutes
  { key: 'auto_reply_platforms', value: JSON.stringify(['google', 'facebook']) }
];

const insertSetting = db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)");
defaultSettings.forEach(s => insertSetting.run(s.key, s.value));

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/config-status", (req, res) => {
    res.json({
      google: !!process.env.GOOGLE_CLIENT_ID,
      facebook: !!process.env.FACEBOOK_CLIENT_ID,
      gemini: !!process.env.GEMINI_API_KEY,
      appUrl: !!process.env.APP_URL
    });
  });

  app.get("/api/drafts", (req, res) => {
    const drafts = db.prepare("SELECT * FROM drafts WHERE status = 'pending' ORDER BY created_at DESC").all();
    res.json(drafts);
  });

  app.post("/api/drafts", (req, res) => {
    const { platform, review_text, rating, suggested_response } = req.body;
    const info = db.prepare(
      "INSERT INTO drafts (platform, review_text, rating, suggested_response) VALUES (?, ?, ?, ?)"
    ).run(platform, review_text, rating, suggested_response);
    res.json({ id: info.lastInsertRowid });
  });

  app.post("/api/drafts/:id/approve", (req, res) => {
    const draft = db.prepare("SELECT * FROM drafts WHERE id = ?").get() as any;
    if (draft) {
      // Move to history
      db.prepare(
        "INSERT INTO history (platform, review_text, rating, response_text, tone) VALUES (?, ?, ?, ?, ?)"
      ).run(draft.platform, draft.review_text, draft.rating, draft.suggested_response, "auto");
      // Update status
      db.prepare("UPDATE drafts SET status = 'approved' WHERE id = ?").run(req.params.id);
    }
    res.json({ success: true });
  });

  app.delete("/api/drafts/:id", (req, res) => {
    db.prepare("DELETE FROM drafts WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.get("/api/history", (req, res) => {
    const history = db.prepare("SELECT * FROM history ORDER BY created_at DESC LIMIT 50").all();
    res.json(history);
  });

  app.post("/api/history", (req, res) => {
    const { platform, review_text, rating, response_text, tone } = req.body;
    const info = db.prepare(
      "INSERT INTO history (platform, review_text, rating, response_text, tone) VALUES (?, ?, ?, ?, ?)"
    ).run(platform, review_text, rating, response_text, tone);
    res.json({ id: info.lastInsertRowid });
  });

  app.delete("/api/history/:id", (req, res) => {
    db.prepare("DELETE FROM history WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.get("/api/settings", (req, res) => {
    const settings = db.prepare("SELECT * FROM settings").all();
    const settingsObj = settings.reduce((acc: any, curr: any) => {
      acc[curr.key] = curr.value;
      return acc;
    }, {});
    res.json(settingsObj);
  });

  app.post("/api/settings", (req, res) => {
    const { key, value } = req.body;
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run(key, value);
    res.json({ success: true });
  });

  app.get("/api/tokens", (req, res) => {
    const tokens = db.prepare("SELECT platform FROM tokens").all();
    res.json(tokens.map((t: any) => t.platform));
  });

  // OAuth Routes
  app.get("/api/auth/google/url", (req, res) => {
    const redirectUri = `${process.env.APP_URL}/auth/google/callback`;
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID || "",
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "https://www.googleapis.com/auth/business.manage",
      access_type: "offline",
      prompt: "consent",
    });
    res.json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params}` });
  });

  app.get("/auth/google/callback", async (req, res) => {
    const { code } = req.query;
    
    if (code) {
      try {
        const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code: code as string,
            client_id: process.env.GOOGLE_CLIENT_ID || "",
            client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
            redirect_uri: `${process.env.APP_URL}/auth/google/callback`,
            grant_type: "authorization_code",
          }),
        });

        const tokens = await tokenResponse.json();
        
        if (tokens.access_token) {
          db.prepare("INSERT OR REPLACE INTO tokens (platform, access_token, refresh_token, expires_at) VALUES (?, ?, ?, ?)")
            .run("google", tokens.access_token, tokens.refresh_token || null, Date.now() + (tokens.expires_in * 1000));
        }
      } catch (error) {
        console.error("Google Token Exchange Error:", error);
      }
    }

    res.send(`
      <html>
        <body>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS', platform: 'google' }, '*');
              window.close();
            } else {
              window.location.href = '/';
            }
          </script>
          <p>Google connected successfully. Closing window...</p>
        </body>
      </html>
    `);
  });

  app.get("/api/auth/facebook/url", (req, res) => {
    const redirectUri = `${process.env.APP_URL}/auth/facebook/callback`;
    const params = new URLSearchParams({
      client_id: process.env.FACEBOOK_CLIENT_ID || "",
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "pages_manage_posts,pages_read_engagement,pages_show_list",
    });
    res.json({ url: `https://www.facebook.com/v12.0/dialog/oauth?${params}` });
  });

  app.get("/auth/facebook/callback", async (req, res) => {
    const { code } = req.query;
    
    if (code) {
      try {
        const params = new URLSearchParams({
          client_id: process.env.FACEBOOK_CLIENT_ID || "",
          client_secret: process.env.FACEBOOK_CLIENT_SECRET || "",
          redirect_uri: `${process.env.APP_URL}/auth/facebook/callback`,
          code: code as string,
        });

        const tokenResponse = await fetch(`https://graph.facebook.com/v12.0/oauth/access_token?${params}`);
        const tokens = await tokenResponse.json();

        if (tokens.access_token) {
          db.prepare("INSERT OR REPLACE INTO tokens (platform, access_token, expires_at) VALUES (?, ?, ?)")
            .run("facebook", tokens.access_token, Date.now() + (tokens.expires_in * 1000));
        }
      } catch (error) {
        console.error("Facebook Token Exchange Error:", error);
      }
    }

    res.send(`
      <html>
        <body>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS', platform: 'facebook' }, '*');
              window.close();
            } else {
              window.location.href = '/';
            }
          </script>
          <p>Facebook connected successfully. Closing window...</p>
        </body>
      </html>
    `);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
