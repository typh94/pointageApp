const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

// Middleware pour vérifier l'authentification
function requireAuth(req, res, next) {
    if (!req.session.userId && !req.session.isSuperAdmin) {
        return res.status(401).json({ error: 'Non authentifié' });
    }
    next();
}

// Login utilisateur standard
router.post('/login', (req, res) => {
    const { name, entity, costCenter, password } = req.body;
    const db = req.app.locals.db;

    try {
        // Validation des entrées
        if (!name || !entity || !costCenter || !password) {
            return res.status(400).json({ error: 'Tous les champs sont requis' });
        }

        // Vérifier l'entité et le mot de passe
        const entityRecord = db.prepare(`
            SELECT id, password_hash FROM entities WHERE code = ?
        `).get(entity);

        if (!entityRecord) {
            return res.status(401).json({ error: 'Entité invalide' });
        }

        if (!bcrypt.compareSync(password, entityRecord.password_hash)) {
            return res.status(401).json({ error: 'Mot de passe incorrect' });
        }

        // Vérifier le centre de coût
        const costCenterRecord = db.prepare(`
            SELECT id FROM cost_centers WHERE code = ? AND entity_id = ?
        `).get(costCenter, entityRecord.id);

        if (!costCenterRecord) {
            return res.status(401).json({ error: 'Centre de coût invalide pour cette entité' });
        }

        // Créer ou récupérer l'utilisateur
        let user = db.prepare(`
            SELECT id FROM users WHERE name = ? AND cost_center_id = ?
        `).get(name, costCenterRecord.id);

        if (!user) {
            const result = db.prepare(`
                INSERT INTO users (name, entity_id, cost_center_id, last_login)
                VALUES (?, ?, ?, CURRENT_TIMESTAMP)
            `).run(name, entityRecord.id, costCenterRecord.id);

            user = { id: result.lastInsertRowid };
        } else {
            // Mettre à jour last_login
            db.prepare(`
                UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?
            `).run(user.id);
        }

        // Créer une session
        const sessionId = crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(); // 8h

        db.prepare(`
            INSERT INTO sessions (id, user_id, entity_id, is_superadmin, expires_at)
            VALUES (?, ?, ?, 0, ?)
        `).run(sessionId, user.id, entityRecord.id, expiresAt);

        // Stocker dans la session Express
        req.session.userId = user.id;
        req.session.entityId = entityRecord.id;
        req.session.costCenter = costCenter;
        req.session.userName = name;
        req.session.sessionId = sessionId;

        res.json({
            success: true,
            user: {
                id: user.id,
                name: name,
                entity: entity,
                costCenter: costCenter
            }
        });

    } catch (error) {
        console.error('Erreur login:', error);
        res.status(500).json({ error: 'Erreur lors de la connexion' });
    }
});

// Login Super Admin
router.post('/login-admin', (req, res) => {
    const { entity, password } = req.body;
    const db = req.app.locals.db;

    try {
        if (!entity || !password) {
            return res.status(400).json({ error: 'Tous les champs sont requis' });
        }

        // Vérifier l'entité et le mot de passe super admin
        const entityRecord = db.prepare(`
            SELECT id, name, superadmin_password_hash FROM entities WHERE code = ?
        `).get(entity);

        if (!entityRecord) {
            return res.status(401).json({ error: 'Entité invalide' });
        }

        if (!bcrypt.compareSync(password, entityRecord.superadmin_password_hash)) {
            return res.status(401).json({ error: 'Mot de passe incorrect' });
        }

        // Créer une session admin
        const sessionId = crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();

        db.prepare(`
            INSERT INTO sessions (id, entity_id, is_superadmin, expires_at)
            VALUES (?, ?, 1, ?)
        `).run(sessionId, entityRecord.id, expiresAt);

        req.session.isSuperAdmin = true;
        req.session.entityId = entityRecord.id;
        req.session.entityName = entityRecord.name;
        req.session.entityCode = entity;
        req.session.sessionId = sessionId;

        res.json({
            success: true,
            admin: {
                entity: entity,
                entityName: entityRecord.name
            }
        });

    } catch (error) {
        console.error('Erreur login admin:', error);
        res.status(500).json({ error: 'Erreur lors de la connexion' });
    }
});

// Vérifier la session
router.get('/check-session', (req, res) => {
    if (req.session.isSuperAdmin) {
        return res.json({
            authenticated: true,
            type: 'superadmin',
            entity: req.session.entityCode,
            entityName: req.session.entityName
        });
    }

    if (req.session.userId) {
        return res.json({
            authenticated: true,
            type: 'user',
            userId: req.session.userId,
            userName: req.session.userName,
            costCenter: req.session.costCenter
        });
    }

    res.json({ authenticated: false });
});

// Logout
router.post('/logout', (req, res) => {
    const db = req.app.locals.db;

    try {
        if (req.session.sessionId) {
            db.prepare('DELETE FROM sessions WHERE id = ?').run(req.session.sessionId);
        }

        req.session.destroy((err) => {
            if (err) {
                console.error('Erreur lors de la destruction de session:', err);
                return res.status(500).json({ error: 'Erreur lors de la déconnexion' });
            }
            res.json({ success: true });
        });
    } catch (error) {
        console.error('Erreur logout:', error);
        res.status(500).json({ error: 'Erreur lors de la déconnexion' });
    }
});

// Obtenir les entités et centres de coût (public)
router.get('/entities', (req, res) => {
    const db = req.app.locals.db;

    try {
        const entities = db.prepare(`
            SELECT e.id, e.code, e.name, e.color,
                   GROUP_CONCAT(cc.code) as cost_centers
            FROM entities e
            LEFT JOIN cost_centers cc ON cc.entity_id = e.id
            GROUP BY e.id
        `).all();

        const result = entities.map(e => ({
            id: e.id,
            code: e.code,
            name: e.name,
            color: e.color,
            costCenters: e.cost_centers ? e.cost_centers.split(',') : []
        }));

        res.json(result);
    } catch (error) {
        console.error('Erreur récupération entités:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

module.exports = router;
module.exports.requireAuth = requireAuth;
