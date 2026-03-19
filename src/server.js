/**
 * server.js — Fabrique du serveur MCP météo.
 * Crée et configure une instance McpServer avec tous les outils enregistrés.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerWeatherTools } from "./tools/weatherTools.js";

/**
 * Crée une nouvelle instance McpServer avec les outils météo enregistrés.
 * @returns {McpServer}
 */
export function createServer() {
    const server = new McpServer({
        name: "weather-mcp-server",
        version: "1.0.0",
    });

    // Enregistrer tous les outils météo
    registerWeatherTools(server);

    return server;
}
