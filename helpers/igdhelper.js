const axios = require("axios");

const TWITCH_CLIENT_ID = process.env.TWITCH_CLIENT_ID;
const TWITCH_CLIENT_SECRET = process.env.TWITCH_CLIENT_SECRET;

// ✅ GENRE MAP
const genreMap = {
    "Point-and-click": [2],
    "Fighting": [4],
    "Shooter": [5],
    "Music": [7],
    "Platform": [8],
    "Puzzle": [9],
    "Racing": [10],
    "Real Time Strategy (RTS)": [11],
    "Role-playing (RPG)": [12],
    "Simulator": [13],
    "Sport": [14],
    "Strategy": [15],
    "Turn-based strategy (TBS)": [16],
    "Tactical": [24],
    "Hack and slash/Beat 'em up": [25],
    "Quiz/Trivia": [26],
    "Pinball": [30],
    "Adventure": [31],
    "Indie": [32],
    "Arcade": [33],
    "Visual Novel": [34],
    "Card & Board Game": [35],
    "MOBA": [36]
};

// ✅ THEME MAP
const themeMap = {
    "Drama": [31],
    "Non-fiction": [32],
    "Sandbox": [33],
    "Educational": [34],
    "Kids": [35],
    "Open world": [38],
    "Warfare": [39],
    "Party": [40],
    "4X (explore, expand, exploit, and exterminate)": [41],
    "Erotic": [42],
    "Mystery": [43],
    "Action": [1],
    "Fantasy": [17],
    "Science fiction": [18],
    "Horror": [19],
    "Thriller": [20],
    "Survival": [21],
    "Historical": [22],
    "Stealth": [23],
    "Comedy": [27],
    "Business": [28],
    "Romance": [44]
};

let igdbAccessToken = null;
let tokenExpiresAt = 0;

/* ============================================================
 ✅ NORMALIZE ARRAY HELPER
============================================================ */
function normalizeToArray(val) {
    if (!val) return [];
    if (Array.isArray(val)) return val;
    return String(val).split(",").map(x => x.trim());
}

/* ============================================================
 ✅ GET IGDB TOKEN
============================================================ */
async function getIgdbToken() {
    const now = Date.now();
    if (igdbAccessToken && now < tokenExpiresAt) return igdbAccessToken;

    try {
        const response = await axios.post("https://id.twitch.tv/oauth2/token", null, {
            params: {
                client_id: TWITCH_CLIENT_ID,
                client_secret: TWITCH_CLIENT_SECRET,
                grant_type: "client_credentials",
            }
        });

        igdbAccessToken = response.data.access_token;
        tokenExpiresAt = now + response.data.expires_in * 1000;
        return igdbAccessToken;

    } catch (err) {
        console.error("Failed to get IGDB token:", err.response?.data || err.message);
        throw err;
    }
}

/* ============================================================
 ✅ IGDB CORE REQUEST
============================================================ */
async function fetchFromIGDB(body) {
    const token = await getIgdbToken();

    const response = await axios({
        url: "https://api.igdb.com/v4/games",
        method: "POST",
        headers: {
            "Client-ID": TWITCH_CLIENT_ID,
            Authorization: `Bearer ${token}`,
        },
        data: body,
    });

    return response.data.map(game => ({
        ...game,
        cover: game.cover ? { url: `https:${game.cover.url.replace("t_thumb", "t_cover_big")}` } : null,
        artworks: game.artworks ? game.artworks.map(a => ({ url: `https:${a.url.replace("t_thumb", "t_screenshot_huge")}` })) : [],
        screenshots: game.screenshots ? game.screenshots.map(s => ({ url: `https:${s.url.replace("t_thumb", "t_screenshot_huge")}` })) : [],
        videos: game.videos ? game.videos.map(v => `https://www.youtube.com/watch?v=${v.video_id}`) : [],
        genres: game.genres ? game.genres.map(g => g.name) : [],
        platforms: game.platforms ? game.platforms.map(p => p.name) : [],
        developers: game.involved_companies ? game.involved_companies.map(c => c.company?.name) : [],
        themes: game.themes ? game.themes.map(t => t.name) : [],
    }));
}

/* ============================================================
 ✅ TRENDING
============================================================ */
async function getTrendingGames(limit = 20) {
    const body = `
        fields id,name,rating,first_release_date,summary,
               cover.url,artworks.url,screenshots.url,
               genres.name,platforms.name,themes.name,
               involved_companies.company.name,videos.video_id;
        sort rating desc;
        limit ${limit};
    `;
    return await fetchFromIGDB(body);
}

/* ============================================================
 ✅ SEARCH TEXT
============================================================ */
async function searchGames(query = "", limit = 20) {
    const body = `
        search "${query}";
        fields id,name,rating,first_release_date,summary,
               cover.url,artworks.url,screenshots.url,
               genres.name,platforms.name,
               involved_companies.company.name,videos.video_id;
        limit ${limit};
    `;
    return await fetchFromIGDB(body);
}

/* ============================================================
 ✅ SEARCH BY GENRE/THEME
============================================================ */
async function searchByGenreOrTheme({ genres = [], themes = [], limit = 20 }) {
    genres = normalizeToArray(genres);
    themes = normalizeToArray(themes);

    let filters = [];

    // ✅ GENRES
    const genreIds = genres.map(g => {
        if (!isNaN(g)) return Number(g);
        const mapped = genreMap[g.trim()];
        if (!mapped) console.warn(`⚠️ Genre not found: "${g}"`);
        return mapped;
    }).flat().filter(Boolean);

    if (genreIds.length > 0) {
        filters.push(`genres = (${[...new Set(genreIds)].join(",")})`);
    }

    // ✅ THEMES
    const themeIds = themes.map(t => {
        if (!isNaN(t)) return Number(t);
        const mapped = themeMap[t.trim()];
        if (!mapped) console.warn(`⚠️ Theme not found: "${t}"`);
        return mapped;
    }).flat().filter(Boolean);

    if (themeIds.length > 0) {
        filters.push(`themes = (${[...new Set(themeIds)].join(",")})`);
    }

    const whereClause = filters.length > 0 ? `where ${filters.join(" & ")};` : "";

    const body = `
        fields id,name,rating,first_release_date,summary,
               cover.url,artworks.url,screenshots.url,
               genres.name,platforms.name,themes.name,
               involved_companies.company.name,videos.video_id;
        ${whereClause}
        sort rating desc;
        limit ${limit};
    `;

    return await fetchFromIGDB(body);
}

/* ============================================================
 ✅ GET GAME BY ID
============================================================ */
async function getGameById(id) {
    const body = `
        fields id,name,rating,first_release_date,summary,
               cover.url,artworks.url,screenshots.url,
               genres.name,platforms.name,themes.name,
               involved_companies.company.name,videos.video_id;
        where id = ${id};
    `;

    const data = await fetchFromIGDB(body);
    if (!data.length) throw new Error("Game not found");
    return data[0];
}

/* ============================================================
 ✅ EXPORTS
============================================================ */
module.exports = {
    getIgdbToken,
    fetchFromIGDB,
    getTrendingGames,
    searchGames,
    getGameById,
    searchByGenreOrTheme,
};