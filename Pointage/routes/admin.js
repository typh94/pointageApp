const express = require('express');
const router = express.Router();

// Middleware pour vérifier que c'est un super admin
function requireSuperAdmin(req, res, next) {
    if (!req.session.isSuperAdmin) {
        return res.status(403).json({ error: 'Accès réservé aux super administrateurs' });
    }
    next();
}

router.use(requireSuperAdmin);

// Statistiques globales de l'entité pour un mois
router.get('/stats/:year/:month', (req, res) => {
    const db = req.app.locals.db;
    const { year, month } = req.params;
    const entityId = req.session.entityId;

    try {
        // Nombre total d'utilisateurs de l'entité
        const totalUsers = db.prepare(`
            SELECT COUNT(DISTINCT id) as count
            FROM users
            WHERE entity_id = ?
        `).get(entityId);

        // Utilisateurs actifs ce mois
        const activeUsers = db.prepare(`
            SELECT COUNT(DISTINCT te.user_id) as count
            FROM timesheet_entries te
            JOIN users u ON u.id = te.user_id
            WHERE u.entity_id = ?
            AND strftime('%Y', te.entry_date) = ?
            AND strftime('%m', te.entry_date) = ?
        `).get(entityId, year, month.padStart(2, '0'));

        // Total des heures
        const totalHours = db.prepare(`
            SELECT COALESCE(SUM(te.hours), 0) as total
            FROM timesheet_entries te
            JOIN users u ON u.id = te.user_id
            WHERE u.entity_id = ?
            AND strftime('%Y', te.entry_date) = ?
            AND strftime('%m', te.entry_date) = ?
        `).get(entityId, year, month.padStart(2, '0'));

        res.json({
            totalUsers: totalUsers.count,
            activeUsers: activeUsers.count,
            totalHours: totalHours.total
        });

    } catch (error) {
        console.error('Erreur stats admin:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Liste des utilisateurs avec leurs heures pour un mois
router.get('/users/:year/:month', (req, res) => {
    const db = req.app.locals.db;
    const { year, month } = req.params;
    const entityId = req.session.entityId;

    try {
        const users = db.prepare(`
            SELECT
                u.id,
                u.name,
                cc.code as cost_center,
                COALESCE(SUM(te.hours), 0) as total_hours,
                MAX(te.entry_date) as last_entry_date
            FROM users u
            JOIN cost_centers cc ON cc.id = u.cost_center_id
            LEFT JOIN timesheet_entries te ON te.user_id = u.id
                AND strftime('%Y', te.entry_date) = ?
                AND strftime('%m', te.entry_date) = ?
            WHERE u.entity_id = ?
            GROUP BY u.id
            ORDER BY u.name ASC
        `).all(year, month.padStart(2, '0'), entityId);

        res.json(users);

    } catch (error) {
        console.error('Erreur liste utilisateurs admin:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Détails d'un utilisateur pour un mois
router.get('/user/:userId/:year/:month', (req, res) => {
    const db = req.app.locals.db;
    const { userId, year, month } = req.params;
    const entityId = req.session.entityId;

    try {
        // Vérifier que l'utilisateur appartient à cette entité
        const user = db.prepare(`
            SELECT u.id, u.name, cc.code as cost_center
            FROM users u
            JOIN cost_centers cc ON cc.id = u.cost_center_id
            WHERE u.id = ? AND u.entity_id = ?
        `).get(userId, entityId);

        if (!user) {
            return res.status(404).json({ error: 'Utilisateur non trouvé' });
        }

        // Récupérer les entrées
        const entries = db.prepare(`
            SELECT
                te.entry_date,
                te.hours,
                te.comment,
                e.code as entity_code,
                e.name as entity_name,
                e.color as entity_color
            FROM timesheet_entries te
            JOIN entities e ON e.id = te.entity_id
            WHERE te.user_id = ?
            AND strftime('%Y', te.entry_date) = ?
            AND strftime('%m', te.entry_date) = ?
            ORDER BY te.entry_date ASC
        `).all(userId, year, month.padStart(2, '0'));

        // Grouper par date
        const grouped = {};
        entries.forEach(entry => {
            if (!grouped[entry.entry_date]) {
                grouped[entry.entry_date] = [];
            }
            grouped[entry.entry_date].push({
                entity: entry.entity_code,
                entityName: entry.entity_name,
                entityColor: entry.entity_color,
                hours: entry.hours,
                comment: entry.comment || ''
            });
        });

        res.json({
            user: user,
            timesheet: grouped
        });

    } catch (error) {
        console.error('Erreur détails utilisateur:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Statistiques détaillées par entité utilisatrice
router.get('/entity-breakdown/:year/:month', (req, res) => {
    const db = req.app.locals.db;
    const { year, month } = req.params;
    const entityId = req.session.entityId;

    try {
        const breakdown = db.prepare(`
            SELECT
                e.code as entity_code,
                e.name as entity_name,
                e.color as entity_color,
                COUNT(DISTINCT te.user_id) as user_count,
                SUM(te.hours) as total_hours
            FROM timesheet_entries te
            JOIN users u ON u.id = te.user_id
            JOIN entities e ON e.id = te.entity_id
            WHERE u.entity_id = ?
            AND strftime('%Y', te.entry_date) = ?
            AND strftime('%m', te.entry_date) = ?
            GROUP BY e.id
            ORDER BY total_hours DESC
        `).all(entityId, year, month.padStart(2, '0'));

        res.json(breakdown);

    } catch (error) {
        console.error('Erreur breakdown entités:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

module.exports = router;
