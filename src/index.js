#!/usr/bin/env node

/**
 * index.js — Point d'entrée du serveur MCP météo.
 *
 * Supporte deux modes de transport :
 *   • stdio  (défaut)  → communication via stdin/stdout
 *   • http             → serveur Express avec SSE
 *
 * Usage :
 *   node src/index.js                     # mode stdio
 *   TRANSPORT=http node src/index.js      # mode HTTP (port 3001 par défaut)
 *   TRANSPORT=http PORT=8080 node src/index.js
 */

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import express from "express";
import { createServer } from "./server.js";

/**
 * Détermine le mode de transport souhaité.
 * Priorité : argument CLI (--http) > variable d'environnement TRANSPORT > "stdio"
 */
function getTransportMode() {
    if (process.argv.includes("--http")) return "http";
    return (process.env.TRANSPORT || "stdio").toLowerCase();
}

// ─── Mode STDIO ─────────────────────────────────────────────────────────────

async function startStdio() {
    const server = createServer();
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("✅ Serveur MCP météo démarré (transport stdio)");
}

// ─── Mode HTTP / SSE ────────────────────────────────────────────────────────

async function startHttp() {
    const app = express();
    app.use(express.json());

    // Stockage des transports SSE actifs par session
    const sessions = {};

    // GET /sse → établir la connexion SSE
    app.get("/sse", async (_req, res) => {
        console.error("📡 Nouvelle connexion SSE établie");

        const transport = new SSEServerTransport("/messages", res);
        sessions[transport.sessionId] = transport;

        // Nettoyage à la déconnexion du client
        res.on("close", () => {
            console.error(`🔌 Session SSE ${transport.sessionId} fermée`);
            delete sessions[transport.sessionId];
        });

        // Connecter un nouveau serveur MCP à ce transport
        const server = createServer();
        await server.connect(transport);
    });

    // POST /messages?sessionId=xxx → recevoir les messages du client
    app.post("/messages", async (req, res) => {
        const sessionId = req.query.sessionId;
        const transport = sessions[sessionId];

        if (!transport) {
            res.status(400).json({
                jsonrpc: "2.0",
                error: {
                    code: -32000,
                    message: `Session SSE introuvable : ${sessionId}`,
                },
                id: null,
            });
            return;
        }

        await transport.handlePostMessage(req, res, req.body);
    });

    // Démarrage du serveur HTTP
    const port = parseInt(process.env.PORT || "3001", 10);
    app.listen(port, () => {
        console.error(
            `✅ Serveur MCP météo démarré (transport HTTP/SSE sur le port ${port})`
        );
        console.error(`   SSE endpoint : http://localhost:${port}/sse`);
        console.error(`   Messages     : http://localhost:${port}/messages`);
    });
}

// ─── Main ───────────────────────────────────────────────────────────────────

const mode = getTransportMode();

if (mode === "http") {
    startHttp().catch((error) => {
        console.error("❌ Erreur fatale (HTTP) :", error);
        process.exit(1);
    });
} else {
    startStdio().catch((error) => {
        console.error("❌ Erreur fatale (stdio) :", error);
        process.exit(1);
    });
}
