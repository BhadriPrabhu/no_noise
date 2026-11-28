const http = require("http");
const { execFile } = require("child_process");
const path = require("path");

const PORT = 4891;
const SCRIPT_PATH = path.join(__dirname, "build-rules.js");

const server = http.createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Content-Type", "application/json");

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
    }

    if (req.method === "POST" && req.url === "/refresh") {
        execFile(process.execPath, [SCRIPT_PATH, "--yt-only"], { cwd: __dirname }, (err, stdout, stderr) => {
            if (err) {
                res.writeHead(500);
                return res.end(JSON.stringify({ ok: false, error: stderr || err.message }));
            }
            const match = stdout.match(/Compiled (\d+) YouTube scriptlets/);
            const count = match ? Number(match[1]) : 0;
            res.writeHead(200);
            res.end(JSON.stringify({ ok: true, count }));
        });
        return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ ok: false, error: "Not found" }));
});

server.listen(PORT, "127.0.0.1", () => {
    console.log(`NoNoise refresh server running on http://127.0.0.1:${PORT}`);
});