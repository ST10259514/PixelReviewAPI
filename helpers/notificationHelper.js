const admin = require('../utils/firebase');

async function sendNotificationToTopic(topic, title, body, data = {}) {
    const message = {
        notification: { title, body },
        data,
        topic,
    };

    try {
        await admin.messaging().send(message);
        console.log(`✅ Notification sent to topic: ${topic}`);
    } catch (err) {
        console.error('❌ Error sending notification:', err);
    }
}

module.exports = { sendNotificationToTopic };