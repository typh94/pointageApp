const express = require('express');
const router = express.Router();
const { requireAuth } = require('./auth');

// Toutes les routes nécessitent une authentification
router.use(requireAuth);

// Récupérer les pointages d'un mois pour l'utilisateur connecté
router.get('/month/:year/:month', (req, res) => {
    const db = req.app.locals.db;
    const { year, month } = req.params;
    const userId = req.session.userId;

    if (!userId) {
        return res.status(401).json({ error: 'Utilisateur non authentifié' });
    }

    try {
        const entries = db.prepare(`
            SELECT
                te.id,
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
            ORDER BY te.entry_date ASC, te.id ASC
        `).all(userId, year, month.padStart(2, '0'));

        // Grouper par date
        const grouped = {};
        entries.forEach(entry => {
            if (!grouped[entry.entry_date]) {
                grouped[entry.entry_date] = {
                    date: entry.entry_date,
                    tasks: []
                };
            }
            grouped[entry.entry_date].tasks.push({
                id: entry.id,
                entity: entry.entity_code,
                entityName: entry.entity_name,
                entityColor: entry.entity_color,
                hours: entry.hours,
                comment: entry.comment || ''
            });
        });

        res.json(grouped);
    } catch (error) {
        console.error('Erreur récupération pointages:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Sauvegarder les pointages d'une journée
router.post('/day', (req, res) => {
    const db = req.app.locals.db;
    const userId = req.session.userId;
    const { date, tasks } = req.body;

    if (!userId) {
        return res.status(401).json({ error: 'Utilisateur non authentifié' });
    }

    if (!date || !tasks || !Array.isArray(tasks)) {
        return res.status(400).json({ error: 'Données invalides' });
    }

    try {
        // Transaction pour assurer la cohérence
        db.transaction(() => {
            // Supprimer les anciennes entrées pour cette date
            db.prepare(`
                DELETE FROM timesheet_entries WHERE user_id = ? AND entry_date = ?
            `).run(userId, date);

            // Insérer les nouvelles entrées
            const insertStmt = db.prepare(`
                INSERT INTO timesheet_entries (user_id, entry_date, entity_id, hours, comment)
                VALUES (?, ?, (SELECT id FROM entities WHERE code = ?), ?, ?)
            `);

            tasks.forEach(task => {
                if (task.entity && task.hours) {
                    insertStmt.run(
                        userId,
                        date,
                        task.entity,
                        parseFloat(task.hours),
                        task.comment || null
                    );
                }
            });
        })();

        res.json({ success: true, message: 'Pointages enregistrés' });
    } catch (error) {
        console.error('Erreur sauvegarde pointages:', error);
        res.status(500).json({ error: 'Erreur lors de la sauvegarde' });
    }
});

// Supprimer toutes les tâches d'un jour
router.delete('/day/:date', (req, res) => {
    const db = req.app.locals.db;
    const userId = req.session.userId;
    const { date } = req.params;

    if (!userId) {
        return res.status(401).json({ error: 'Utilisateur non authentifié' });
    }

    try {
        const result = db.prepare(`
            DELETE FROM timesheet_entries WHERE user_id = ? AND entry_date = ?
        `).run(userId, date);

        res.json({
            success: true,
            message: 'Tâches supprimées',
            deletedCount: result.changes
        });
    } catch (error) {
        console.error('Erreur suppression tâches:', error);
        res.status(500).json({ error: 'Erreur lors de la suppression' });
    }
});

// Supprimer toutes les tâches d'un mois
router.delete('/month/:year/:month', (req, res) => {
    const db = req.app.locals.db;
    const userId = req.session.userId;
    const { year, month } = req.params;

    if (!userId) {
        return res.status(401).json({ error: 'Utilisateur non authentifié' });
    }

    try {
        const result = db.prepare(`
            DELETE FROM timesheet_entries
            WHERE user_id = ?
            AND strftime('%Y', entry_date) = ?
            AND strftime('%m', entry_date) = ?
        `).run(userId, year, month.padStart(2, '0'));

        res.json({
            success: true,
            message: 'Mois effacé',
            deletedCount: result.changes
        });
    } catch (error) {
        console.error('Erreur suppression mois:', error);
        res.status(500).json({ error: 'Erreur lors de la suppression' });
    }
});

// Statistiques du mois pour l'utilisateur
router.get('/stats/:year/:month', (req, res) => {
    const db = req.app.locals.db;
    const userId = req.session.userId;
    const { year, month } = req.params;

    if (!userId) {
        return res.status(401).json({ error: 'Utilisateur non authentifié' });
    }

    try {
        const stats = db.prepare(`
            SELECT
                e.code as entity_code,
                e.name as entity_name,
                e.color as entity_color,
                SUM(te.hours) as total_hours
            FROM timesheet_entries te
            JOIN entities e ON e.id = te.entity_id
            WHERE te.user_id = ?
            AND strftime('%Y', te.entry_date) = ?
            AND strftime('%m', te.entry_date) = ?
            GROUP BY e.id
            ORDER BY total_hours DESC
        `).all(userId, year, month.padStart(2, '0'));

        const totalHours = stats.reduce((sum, s) => sum + s.total_hours, 0);

        res.json({
            byEntity: stats,
            totalHours: totalHours
        });
    } catch (error) {
        console.error('Erreur récupération stats:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

module.exports = router;
