/**
 * WeatherService — Logique d'appel à l'API Open-Meteo
 * et mapping des codes météo WMO vers des descriptions en français.
 */

// ─── Mapping des codes météo WMO ────────────────────────────────────────────

const WEATHER_DESCRIPTIONS = {
    0: "Ciel dégagé",
    1: "Principalement dégagé",
    2: "Partiellement nuageux",
    3: "Couvert",
    45: "Brouillard",
    48: "Brouillard givrant",
    51: "Bruine légère",
    53: "Bruine modérée",
    55: "Bruine dense",
    61: "Pluie légère",
    63: "Pluie modérée",
    65: "Pluie forte",
    71: "Neige légère",
    73: "Neige modérée",
    75: "Neige forte",
    80: "Averses légères",
    81: "Averses modérées",
    82: "Averses violentes",
    95: "Orage",
    96: "Orage avec grêle légère",
    99: "Orage avec grêle forte",
};

/**
 * Convertit un code météo WMO en description lisible (FR).
 * @param {number} code — Code WMO (0–99)
 * @returns {string}
 */
export function weatherCodeToDescription(code) {
    return WEATHER_DESCRIPTIONS[code] || `Code météo inconnu (${code})`;
}

// ─── Appels API Open-Meteo ──────────────────────────────────────────────────

const BASE_URL = "https://api.open-meteo.com/v1/forecast";

/**
 * Récupère les conditions météorologiques **actuelles** pour un lieu.
 * @param {number} latitude
 * @param {number} longitude
 * @returns {Promise<object>} Réponse brute de l'API Open-Meteo
 */
export async function fetchCurrentWeather(latitude, longitude) {
    const url = new URL(BASE_URL);
    url.searchParams.set("latitude", latitude.toString());
    url.searchParams.set("longitude", longitude.toString());
    url.searchParams.set(
        "current",
        "temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code"
    );
    url.searchParams.set("timezone", "auto");

    const response = await fetch(url.toString());
    if (!response.ok) {
        throw new Error(`Erreur API Open-Meteo : ${response.status}`);
    }
    return response.json();
}

/**
 * Récupère les **prévisions sur 5 jours** pour un lieu.
 * @param {number} latitude
 * @param {number} longitude
 * @returns {Promise<object>} Réponse brute de l'API Open-Meteo
 */
export async function fetchForecast(latitude, longitude) {
    const url = new URL(BASE_URL);
    url.searchParams.set("latitude", latitude.toString());
    url.searchParams.set("longitude", longitude.toString());
    url.searchParams.set(
        "daily",
        "temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_sum,wind_speed_10m_max,weather_code"
    );
    url.searchParams.set("timezone", "auto");
    url.searchParams.set("forecast_days", "5");

    const response = await fetch(url.toString());
    if (!response.ok) {
        throw new Error(`Erreur API Open-Meteo : ${response.status}`);
    }
    return response.json();
}
