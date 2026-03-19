/**
 * weatherTools — Enregistrement des outils MCP météo sur le serveur.
 */

import { z } from "zod";
import {
    fetchCurrentWeather,
    fetchForecast,
    weatherCodeToDescription,
} from "../services/weatherService.js";

/**
 * Enregistre tous les outils météo sur l'instance McpServer donnée.
 * @param {import("@modelcontextprotocol/sdk/server/mcp.js").McpServer} server
 */
export function registerWeatherTools(server) {
    // ── get_weather : météo actuelle ────────────────────────────────────────

    server.registerTool(
        "get_weather",
        {
            title: "Météo actuelle",
            description:
                "Récupère les conditions météorologiques actuelles pour un lieu donné " +
                "(température, humidité, vent, conditions). " +
                "Nécessite les coordonnées GPS (latitude/longitude). " +
                "Le LLM peut déduire les coordonnées à partir d'un nom de ville.",
            inputSchema: {
                latitude: z
                    .number()
                    .min(-90)
                    .max(90)
                    .describe("Latitude du lieu (ex: 48.85 pour Paris)"),
                longitude: z
                    .number()
                    .min(-180)
                    .max(180)
                    .describe("Longitude du lieu (ex: 2.35 pour Paris)"),
            },
        },
        async ({ latitude, longitude }) => {
            try {
                const data = await fetchCurrentWeather(latitude, longitude);
                const current = data.current;

                const result = [
                    `🌡️ Température : ${current.temperature_2m}°C`,
                    `🤔 Ressenti : ${current.apparent_temperature}°C`,
                    `💧 Humidité : ${current.relative_humidity_2m}%`,
                    `💨 Vent : ${current.wind_speed_10m} km/h`,
                    `☁️ Conditions : ${weatherCodeToDescription(current.weather_code)}`,
                    `📍 Coordonnées : ${latitude}, ${longitude}`,
                    `🕐 Fuseau horaire : ${data.timezone}`,
                ].join("\n");

                return {
                    content: [{ type: "text", text: result }],
                };
            } catch (error) {
                return {
                    content: [
                        {
                            type: "text",
                            text: `Erreur lors de la récupération météo : ${error.message}`,
                        },
                    ],
                };
            }
        }
    );

    // ── get_forecast : prévisions 5 jours ───────────────────────────────────

    server.registerTool(
        "get_forecast",
        {
            title: "Prévisions météo 5 jours",
            description:
                "Récupère les prévisions météorologiques sur 5 jours pour un lieu donné " +
                "(températures min/max, précipitations, vent, conditions). " +
                "Nécessite les coordonnées GPS (latitude/longitude). " +
                "Le LLM peut déduire les coordonnées à partir d'un nom de ville.",
            inputSchema: {
                latitude: z
                    .number()
                    .min(-90)
                    .max(90)
                    .describe("Latitude du lieu (ex: 48.85 pour Paris)"),
                longitude: z
                    .number()
                    .min(-180)
                    .max(180)
                    .describe("Longitude du lieu (ex: 2.35 pour Paris)"),
            },
        },
        async ({ latitude, longitude }) => {
            try {
                const data = await fetchForecast(latitude, longitude);
                const daily = data.daily;

                const days = daily.time.map((date, i) => {
                    return [
                        `📅 ${date}`,
                        `  🌡️ Température : ${daily.temperature_2m_min[i]}°C → ${daily.temperature_2m_max[i]}°C`,
                        `  🤔 Ressenti : ${daily.apparent_temperature_min[i]}°C → ${daily.apparent_temperature_max[i]}°C`,
                        `  🌧️ Précipitations : ${daily.precipitation_sum[i]} mm`,
                        `  💨 Vent max : ${daily.wind_speed_10m_max[i]} km/h`,
                        `  ☁️ Conditions : ${weatherCodeToDescription(daily.weather_code[i])}`,
                    ].join("\n");
                });

                const result = [
                    `📍 Coordonnées : ${latitude}, ${longitude}`,
                    `🕐 Fuseau horaire : ${data.timezone}`,
                    ``,
                    ...days,
                ].join("\n");

                return {
                    content: [{ type: "text", text: result }],
                };
            } catch (error) {
                return {
                    content: [
                        {
                            type: "text",
                            text: `Erreur lors de la récupération des prévisions : ${error.message}`,
                        },
                    ],
                };
            }
        }
    );
}
