/*freeCodeCamp.org. (2025, June 10). MERN Stack Tutorial for Beginners with Deployment – 2025 [Video]. 
YouTube. https://www.youtube.com/watch?v=F9gB5b4jgOI*/
/*https://api-docs.igdb.com/#getting-started
Endpoints, how to retrieve */

const express = require('express');
const router = express.Router();
const {
    getTrendingGames,
    searchGames,
    getGameById,
    fetchFromIGDB,
    searchByGenreOrTheme
} = require('../helpers/igdhelper');
const { sendNotificationToTopic } = require('../helpers/notificationHelper');

// ✅ Trending games
router.get('/trending', async (req, res) => {
    try {
        const games = await getTrendingGames();
        res.json(games);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Failed to fetch trending games' });
    }
});

// ✅ Name search
router.get('/search', async (req, res) => {
    try {
        const query = req.query.q || '';
        const limit = parseInt(req.query.limit) || 20;
        const games = await searchGames(query, limit);
        res.json(games);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Failed to search games' });
    }
});

/* ----------------------------------------------------
 ✅ NEW: SEARCH BY GENRE AND/OR THEME
----------------------------------------------------*/
router.get('/search/filter', async (req, res) => {
    try {
        let { genres, themes, limit } = req.query;

        // Convert comma-separated values into array
        genres = genres ? genres.split(',') : [];
        themes = themes ? themes.split(',') : [];
        limit = parseInt(limit) || 20;

        const games = await searchByGenreOrTheme({
            genres,
            themes,
            limit
        });

        res.json(games);

    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Failed to search by genre/theme' });
    }
});

/* ----------------------------------------------------
 ✅ UPCOMING RELEASES
----------------------------------------------------*/
router.get('/upcoming', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 10;
        const body = `
            fields id,name,first_release_date,cover.url,genres.name,platforms.name,involved_companies.company.name,videos.video_id;
            where first_release_date > ${Math.floor(Date.now() / 1000)};
            sort first_release_date asc;
            limit ${limit};
        `;
        const games = await fetchFromIGDB(body);
        res.json(games);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Failed to fetch upcoming games' });
    }
});

/* ----------------------------------------------------
 ✅ NEW RELEASES
----------------------------------------------------*/
router.get('/new-releases', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 10;
        const body = `
            fields id,name,first_release_date,cover.url,genres.name,platforms.name,involved_companies.company.name,videos.video_id;
            where first_release_date <= ${Math.floor(Date.now() / 1000)};
            sort first_release_date desc;
            limit ${limit};
        `;
        const games = await fetchFromIGDB(body);
        res.json(games);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Failed to fetch new releases' });
    }
});

/* ----------------------------------------------------
 ✅ ALL GAMES
----------------------------------------------------*/
router.get('/all-games', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 50;
        const offset = parseInt(req.query.offset) || 0;
        const body = `
            fields id,name,first_release_date,cover.url,genres.name,platforms.name,involved_companies.company.name,rating;
            sort first_release_date desc;
            limit ${limit};
            offset ${offset};
        `;
        const games = await fetchFromIGDB(body);
        res.json(games);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Failed to fetch all games' });
    }
});

/* ----------------------------------------------------
 ✅ POPULAR
----------------------------------------------------*/
router.get('/popular', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 10;
        const offset = parseInt(req.query.offset) || 0;

        const body = `
            fields id,name,first_release_date,cover.url,genres.name,platforms.name,involved_companies.company.name,rating,total_rating,total_rating_count;
            sort total_rating desc;
            limit ${limit};
            offset ${offset};
        `;
        const games = await fetchFromIGDB(body);
        res.json(games);

    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Failed to fetch popular games' });
    }
});

/* ----------------------------------------------------
 ✅ TEST NOTIFICATION
----------------------------------------------------*/
router.get('/test-notification', async (req, res) => {
    await sendNotificationToTopic(
        'new_games',
        '🎮 Pixel Review Test',
        'Your push notification setup is working!'
    );
    res.json({ success: true });
});

//------------------------------------------------------
// 🔔 AUTO NOTIFICATION LOGIC FOR NEW GAME RELEASES
//------------------------------------------------------

let lastKnownGameIds = new Set();

// Function to fetch latest released games and compare with previous list
async function checkForNewReleases() {
    try {
        const body = `
      fields id, name, first_release_date, cover.url;
      where first_release_date <= ${Math.floor(Date.now() / 1000)};
      sort first_release_date desc;
      limit 5;
    `;
        const games = await fetchFromIGDB(body);

        if (!games || games.length === 0) return;

        // Find new games not in cache
        const newOnes = games.filter(game => !lastKnownGameIds.has(game.id));

        if (newOnes.length > 0) {
            console.log(`🎮 Found ${newOnes.length} new release(s):`, newOnes.map(g => g.name));

            // Notify users about the first new game (or all if you want)
            const latest = newOnes[0];
            await sendNotificationToTopic(
                'new_games',
                '🔥 New Game Released!',
                `${latest.name} is now available!`,
                { game_id: latest.id.toString() }
            );

            // Update cached IDs
            newOnes.forEach(game => lastKnownGameIds.add(game.id));
        } else {
            console.log("No new games since last check.");
        }

    } catch (err) {
        console.error("Error checking for new releases:", err);
    }
}

// Run immediately when API starts
checkForNewReleases();

// Check every 15 minutes
setInterval(checkForNewReleases, 15 * 60 * 1000);

/* ----------------------------------------------------
 ✅ GAME BY ID
----------------------------------------------------*/
router.get('/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const game = await getGameById(id);
        res.json(game);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Failed to fetch game by ID' });
    }
});

module.exports = router;