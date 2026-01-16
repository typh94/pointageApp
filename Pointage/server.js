require('dotenv').config();
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');

// Import des modules
const Database = require('better-sqlite3');
const authRoutes = require('./routes/auth');
const timesheetRoutes = require('./routes/timesheet');
const exportRoutes = require('./routes/export');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.SERVER_HOST || '0.0.0.0';

// Créer les dossiers nécessaires
['data', 'exports', 'backups', 'logs'].forEach(dir => {
    const dirPath = path.join(__dirname, dir);
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
});

// Initialiser la base de données
const dbPath = process.env.DB_PATH || './data/pointage.db';
const db = new Database(dbPath);
db.pragma('foreign_keys = ON');

// Rendre la base de données accessible globalement
app.locals.db = db;

// Middleware de sécurité
app.use(helmet({
    contentSecurityPolicy: false, // Désactiver pour permettre les styles inline
}));

// Compression des réponses
app.use(compression());

// CORS pour réseau local
app.use(cors({
    origin: true,
    credentials: true
}));

// Parser JSON et URL-encoded
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Configuration des sessions
app.use(session({
    secret: process.env.SESSION_SECRET || 'ChangeMeInProduction!',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false, // Mettre à true en HTTPS
        httpOnly: true,
        maxAge: 8 * 60 * 60 * 1000 // 8 heures
    }
}));

// Rate limiting pour éviter les abus
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Max 100 requêtes par IP
    message: 'Trop de requêtes, veuillez réessayer plus tard.'
});

app.use('/api/', limiter);

// Servir les fichiers statiques
app.use(express.static(path.join(__dirname, 'public')));

// Middleware de logging
app.use((req, res, next) => {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] ${req.method} ${req.path} - IP: ${req.ip}`);
    next();
});

// Routes API
app.use('/api/auth', authRoutes);
app.use('/api/timesheet', timesheetRoutes);
app.use('/api/export', exportRoutes);
app.use('/api/admin', adminRoutes);

// Endpoint de santé
app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        database: db.open ? 'connected' : 'disconnected'
    });
});

// Route par défaut - servir l'application
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Gestion des erreurs 404
app.use((req, res) => {
    res.status(404).json({
        error: 'Route non trouvée',
        path: req.path
    });
});

// Gestion globale des erreurs
app.use((err, req, res, next) => {
    console.error('❌ Erreur serveur:', err);
    res.status(err.status || 500).json({
        error: process.env.NODE_ENV === 'production'
            ? 'Erreur interne du serveur'
            : err.message,
        ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
    });
});

// Nettoyage des sessions expirées (toutes les heures)
setInterval(() => {
    try {
        const now = new Date().toISOString();
        const result = db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
        if (result.changes > 0) {
            console.log(`🧹 ${result.changes} session(s) expirée(s) supprimée(s)`);
        }
    } catch (error) {
        console.error('Erreur lors du nettoyage des sessions:', error);
    }
}, 60 * 60 * 1000);

// Backup automatique quotidien à 2h du matin
const scheduleBackup = () => {
    const now = new Date();
    const nextBackup = new Date();
    nextBackup.setHours(2, 0, 0, 0);

    if (now > nextBackup) {
        nextBackup.setDate(nextBackup.getDate() + 1);
    }

    const timeUntilBackup = nextBackup - now;

    setTimeout(() => {
        performBackup();
        // Reprogrammer pour le lendemain
        setInterval(performBackup, 24 * 60 * 60 * 1000);
    }, timeUntilBackup);
};

function performBackup() {
    try {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const backupDir = path.join(__dirname, 'backups');
        const backupPath = path.join(backupDir, `pointage_backup_${timestamp}.db`);

        // Copier la base de données
        db.backup(backupPath);

        const stats = fs.statSync(backupPath);

        // Enregistrer dans la table backups
        db.prepare(`
            INSERT INTO backups (backup_path, backup_type, size_bytes)
            VALUES (?, 'auto', ?)
        `).run(backupPath, stats.size);

        console.log(`✅ Backup automatique créé: ${backupPath}`);

        // Supprimer les backups de plus de 30 jours
        const oldBackups = db.prepare(`
            SELECT backup_path FROM backups
            WHERE created_at < datetime('now', '-30 days')
        `).all();

        oldBackups.forEach(backup => {
            if (fs.existsSync(backup.backup_path)) {
                fs.unlinkSync(backup.backup_path);
            }
        });

        db.prepare(`
            DELETE FROM backups WHERE created_at < datetime('now', '-30 days')
        `).run();

    } catch (error) {
        console.error('❌ Erreur lors du backup:', error);
    }
}

scheduleBackup();

// Démarrage du serveur
const server = app.listen(PORT, HOST, () => {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('🚀 SERVEUR POINTAGE BYHUMENS DÉMARRÉ');
    console.log('═══════════════════════════════════════════════════════════');
    console.log(`📍 URL locale:        http://localhost:${PORT}`);
    console.log(`🌐 URL réseau local:  http://${getLocalIP()}:${PORT}`);
    console.log(`🗄️  Base de données:   ${dbPath}`);
    console.log(`📦 Exports:           ${path.join(__dirname, 'exports')}`);
    console.log(`💾 Backups:           ${path.join(__dirname, 'backups')}`);
    console.log(`⏰ Backup auto:       Quotidien à 2h00`);
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
});

// Fonction pour obtenir l'IP locale
function getLocalIP() {
    const { networkInterfaces } = require('os');
    const nets = networkInterfaces();

    for (const name of Object.keys(nets)) {
        for (const net of nets[name]) {
            // IPv4 et pas loopback
            if (net.family === 'IPv4' && !net.internal) {
                return net.address;
            }
        }
    }
    return HOST;
}

// Gestion propre de l'arrêt
process.on('SIGINT', () => {
    console.log('\n🛑 Arrêt du serveur...');
    db.close();
    server.close(() => {
        console.log('✅ Serveur arrêté proprement');
        process.exit(0);
    });
});

process.on('SIGTERM', () => {
    console.log('\n🛑 Signal SIGTERM reçu, arrêt du serveur...');
    db.close();
    server.close(() => {
        console.log('✅ Serveur arrêté proprement');
        process.exit(0);
    });
});

module.exports = app;
