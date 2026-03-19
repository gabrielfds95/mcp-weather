Objet : Refactorisation Architecture Propre (Clean Architecture) pour un Serveur MCP Météo

Tu es un expert en développement Node.js et en architecture logicielle. J'ai un serveur MCP fonctionnel (Model Context Protocol) qui récupère la météo, mais tout est dans un seul fichier index.js.

L'objectif : Refactoriser le projet pour suivre les bonnes pratiques de séparation des responsabilités et ajouter le support du transport HTTP.

Contraintes techniques :

Séparation des fichiers : >    - Créer un dossier src/services pour la logique de l'API Open-Meteo (WeatherService).

Créer un dossier src/tools pour la définition et l'enregistrement des outils MCP.

Créer un fichier src/index.js comme point d'entrée.

Double Transport : Le serveur doit pouvoir démarrer soit en mode stdio (par défaut), soit en mode http (via SSE) en fonction d'un argument ou d'une variable d'environnement.

Modularité : Utiliser les modules ESM (import/export).

Propreté : Typage avec Zod maintenu, gestion d'erreurs robuste, et code commenté.

Structure de dossiers visée :


├── src/
│   ├── services/
│   │   └── weatherService.js (Logique fetch, mapping des codes météo)
│   ├── tools/
│   │   └── weatherTools.js (Enregistrement des outils get_weather et get_forecast)
│   ├── server.js (Initialisation de la classe McpServer)
│   └── index.js (Logique de démarrage et choix du transport)
├── package.json


Peux-tu générer les fichiers nécessaires pour cette nouvelle architecture ?

---

# 📖 Documentation du projet — MCP Weather Server

## Qu'est-ce que MCP (Model Context Protocol) ?

**MCP** est un protocole standardisé créé par Anthropic qui permet à un **LLM** (Large Language Model, comme Claude, GPT, etc.) de communiquer avec des **serveurs d'outils externes**. C'est un pont entre l'IA et le monde réel.

### Le problème que MCP résout

Un LLM, par défaut, ne peut que générer du texte. Il ne peut pas :
- Consulter la météo en temps réel
- Lire une base de données
- Appeler une API externe
- Interagir avec un système de fichiers

**MCP permet au LLM d'appeler des "outils" (tools)** que toi, développeur, tu définis sur un serveur. Le LLM découvre les outils disponibles, choisit lequel utiliser en fonction de la question de l'utilisateur, et envoie les bons paramètres.

### Schéma de fonctionnement

```
Utilisateur                LLM (Claude)              Serveur MCP             API externe
    |                          |                          |                       |
    |  "Quelle météo à Paris?" |                          |                       |
    |------------------------->|                          |                       |
    |                          |  Liste les outils dispo  |                       |
    |                          |------------------------->|                       |
    |                          |  [get_weather,            |                       |
    |                          |   get_forecast]           |                       |
    |                          |<-------------------------|                       |
    |                          |                          |                       |
    |                          |  Appelle get_weather      |                       |
    |                          |  {lat: 48.85, lon: 2.35} |                       |
    |                          |------------------------->|                       |
    |                          |                          |  fetch(open-meteo.com) |
    |                          |                          |----------------------->|
    |                          |                          |  { temperature: 18°C } |
    |                          |                          |<-----------------------|
    |                          |  "🌡️ 18°C, vent 12km/h" |                       |
    |                          |<-------------------------|                       |
    |                          |                          |                       |
    |  "Il fait 18°C à Paris   |                          |                       |
    |   avec un vent de 12km/h"|                          |                       |
    |<-------------------------|                          |                       |
```

### Les 3 acteurs clés

| Acteur | Rôle | Exemple dans ce projet |
|--------|------|----------------------|
| **Client MCP** | Envoie les requêtes au serveur (c'est le LLM ou un outil comme l'Inspector) | Claude Desktop, MCP Inspector |
| **Serveur MCP** | Expose les outils et exécute la logique | Notre serveur Node.js |
| **API externe** | Source de données réelle | Open-Meteo (météo gratuite) |

---

## Ce que fait ce projet

Ce projet est un **serveur MCP météo** qui expose **2 outils** :

### 🌤️ `get_weather` — Météo actuelle
Récupère les conditions météo **en temps réel** pour un lieu donné :
- Température (réelle et ressentie)
- Humidité
- Vitesse du vent
- Conditions (ciel dégagé, pluie, neige, etc.)

### 📅 `get_forecast` — Prévisions 5 jours
Récupère les prévisions **jour par jour sur 5 jours** :
- Températures min/max
- Ressenti min/max
- Cumul de précipitations
- Vent maximum
- Conditions météo

Les deux outils utilisent l'**API Open-Meteo** (gratuite, sans clé API) et nécessitent des coordonnées GPS (latitude/longitude). Le LLM déduit automatiquement les coordonnées à partir d'un nom de ville.

---

## Architecture du projet

```
mcp-weather/
├── src/
│   ├── services/
│   │   └── weatherService.js   ← Couche SERVICE (logique métier)
│   ├── tools/
│   │   └── weatherTools.js     ← Couche TOOLS (interface MCP)
│   ├── server.js               ← Fabrique du serveur
│   └── index.js                ← Point d'entrée + transport
├── package.json
└── prompt.md                   ← Ce fichier
```

### Séparation des responsabilités

| Fichier | Responsabilité | Dépend de |
|---------|---------------|-----------|
| `weatherService.js` | Appels HTTP vers Open-Meteo + mapping des codes météo | Rien (pur métier) |
| `weatherTools.js` | Définition et enregistrement des outils MCP (schéma Zod, formatage des réponses) | `weatherService.js` |
| `server.js` | Création de l'instance `McpServer` et branchement des outils | `weatherTools.js` |
| `index.js` | Démarrage du serveur avec le bon transport (stdio ou HTTP) | `server.js` |

### Flux de données

```
index.js  →  server.js  →  weatherTools.js  →  weatherService.js  →  API Open-Meteo
(transport)   (fabrique)    (outils MCP)        (fetch + mapping)     (données réelles)
```

---

## Les deux modes de transport

### 1. Mode STDIO (par défaut)

Le serveur communique via **stdin/stdout**. C'est le mode utilisé par :
- **Claude Desktop** (via la config MCP)
- **MCP Inspector** en mode local
- Tout client qui lance le serveur comme un processus fils

```bash
npm start
# ou
node src/index.js
```

### 2. Mode HTTP/SSE

Le serveur démarre un **serveur Express** et communique via **Server-Sent Events (SSE)**. C'est le mode utilisé pour :
- Les clients web distants
- Les architectures où le serveur tourne en permanence
- Le déploiement sur un serveur cloud

```bash
npm run start:http
# ou
TRANSPORT=http node src/index.js
# ou avec un port personnalisé
TRANSPORT=http PORT=8080 node src/index.js
```

Le serveur expose alors :
- `GET /sse` → le client s'y connecte pour recevoir les événements
- `POST /messages?sessionId=xxx` → le client y envoie ses requêtes

---

## Technologies utilisées

| Technologie | Usage |
|-------------|-------|
| **Node.js** | Runtime JavaScript côté serveur |
| **@modelcontextprotocol/sdk** | SDK officiel MCP (serveur + transports) |
| **Zod** | Validation et typage des paramètres d'entrée des outils |
| **Express** | Serveur HTTP pour le transport SSE |
| **Open-Meteo API** | API météo gratuite (sans clé API) |
| **ESM** | Modules ECMAScript (`import`/`export`) |

---

## Comment tester

### Avec l'Inspector MCP (mode stdio)
```bash
npx @modelcontextprotocol/inspector node src/index.js
```
→ Ouvre le navigateur, tu verras les 2 outils listés, tu peux les appeler avec des coordonnées GPS.

### Avec l'Inspector MCP (mode HTTP)
```bash
# Terminal 1 : démarrer le serveur
npm run start:http

# Terminal 2 : ouvrir l'Inspector
npx @modelcontextprotocol/inspector
```
→ Dans l'interface web de l'Inspector, choisir le transport **"SSE"** et entrer l'URL `http://localhost:3001/sse`.

### Avec Claude Desktop
Ajouter dans la configuration MCP de Claude (`claude_desktop_config.json`) :
```json
{
  "mcpServers": {
    "weather": {
      "command": "node",
      "args": ["src/index.js"],
      "cwd": "/chemin/vers/mcp-weather"
    }
  }
}
```
Puis demander à Claude : *"Quelle est la météo à Paris ?"* — il appellera automatiquement l'outil `get_weather`.