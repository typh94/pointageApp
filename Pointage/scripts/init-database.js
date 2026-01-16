const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');

// Créer le dossier data s'il n'existe pas
const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'pointage.db');
const db = new Database(dbPath);

console.log('🔧 Initialisation de la base de données SQLite...');

// Activer les clés étrangères
db.pragma('foreign_keys = ON');

// Créer les tables
db.exec(`
    -- Table des entités
    CREATE TABLE IF NOT EXISTS entities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        superadmin_password_hash TEXT NOT NULL,
        color TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Table des centres de coût
    CREATE TABLE IF NOT EXISTS cost_centers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entity_id INTEGER NOT NULL,
        code TEXT UNIQUE NOT NULL,
        FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE
    );

    -- Table des utilisateurs
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        entity_id INTEGER NOT NULL,
        cost_center_id INTEGER NOT NULL,
        last_login DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE,
        FOREIGN KEY (cost_center_id) REFERENCES cost_centers(id) ON DELETE CASCADE,
        UNIQUE(name, cost_center_id)
    );

    -- Table des sessions (pour traquer les connexions actives)
    CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id INTEGER,
        entity_id INTEGER,
        is_superadmin BOOLEAN DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        expires_at DATETIME NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE
    );

    -- Table des pointages (timesheet entries)
    CREATE TABLE IF NOT EXISTS timesheet_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        entry_date DATE NOT NULL,
        entity_id INTEGER NOT NULL,
        hours REAL NOT NULL,
        comment TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE
    );

    -- Table des exports (pour historique)
    CREATE TABLE IF NOT EXISTS exports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entity_id INTEGER,
        user_id INTEGER,
        export_type TEXT NOT NULL, -- 'user' ou 'admin'
        file_path TEXT NOT NULL,
        period_month INTEGER NOT NULL,
        period_year INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE SET NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    -- Table des backups automatiques
    CREATE TABLE IF NOT EXISTS backups (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        backup_path TEXT NOT NULL,
        backup_type TEXT NOT NULL, -- 'auto' ou 'manual'
        size_bytes INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Index pour performances
    CREATE INDEX IF NOT EXISTS idx_timesheet_user_date ON timesheet_entries(user_id, entry_date);
    CREATE INDEX IF NOT EXISTS idx_timesheet_entity ON timesheet_entries(entity_id);
    CREATE INDEX IF NOT EXISTS idx_timesheet_date ON timesheet_entries(entry_date);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
`);

console.log('✅ Tables créées avec succès');

// Configuration des entités
const entities = [
    {
        code: 'versantad',
        name: 'Versant Accès Difficile',
        password: 'VAD@92',
        superadminPassword: 'SUPER_VAD@92!',
        color: '#FF0000',
        costCenters: ['80120000SG000', '90120000SG000', '90220000SG000', '90520000SG000']
    },
    {
        code: 'amont',
        name: 'Amont',
        password: '@Mont92',
        superadminPassword: 'SUPER_@Mont92!',
        color: '#0066CC',
        costCenters: ['90720000SG000']
    },
    {
        code: 'adequat',
        name: 'Adequat',
        password: '94@dequat',
        superadminPassword: 'SUPER_94@dequat!',
        color: '#00FF00',
        costCenters: ['90420000SG000']
    },
    {
        code: 'versantevent',
        name: 'VersantEvent',
        password: 'Event@77.com',
        superadminPassword: 'SUPER_Event@77!',
        color: '#FF1493',
        costCenters: ['90920000SG000']
    },
    {
        code: 'mae',
        name: 'M.A.E',
        password: 'M@e2025.com',
        superadminPassword: 'SUPER_M@e2025!',
        color: '#FFD700',
        costCenters: ['90320000SG000']
    },
    {
        code: 'byhumens',
        name: 'Byhumens (Holding)',
        password: 'Byh@92000',
        superadminPassword: 'SUPER_Byh@92000!',
        color: '#808080',
        costCenters: ['80520000SG000', '80320000SG000', '80220000SG000', '80620000SG000']
    }
];

console.log('🔐 Hashage des mots de passe et insertion des entités...');

const insertEntity = db.prepare(`
    INSERT OR REPLACE INTO entities (code, name, password_hash, superadmin_password_hash, color)
    VALUES (?, ?, ?, ?, ?)
`);

const insertCostCenter = db.prepare(`
    INSERT OR IGNORE INTO cost_centers (entity_id, code)
    VALUES (?, ?)
`);

const getEntityId = db.prepare('SELECT id FROM entities WHERE code = ?');

entities.forEach(entity => {
    const passwordHash = bcrypt.hashSync(entity.password, 10);
    const superadminPasswordHash = bcrypt.hashSync(entity.superadminPassword, 10);

    insertEntity.run(
        entity.code,
        entity.name,
        passwordHash,
        superadminPasswordHash,
        entity.color
    );

    const entityRecord = getEntityId.get(entity.code);

    entity.costCenters.forEach(cc => {
        insertCostCenter.run(entityRecord.id, cc);
    });

    console.log(`  ✓ ${entity.name} - ${entity.costCenters.length} centre(s) de coût`);
});

console.log('✅ Base de données initialisée avec succès !');
console.log(`📍 Emplacement: ${dbPath}`);
console.log('');
console.log('📋 Entités configurées :');
entities.forEach(e => {
    console.log(`   - ${e.name} (${e.code})`);
    console.log(`     Mot de passe user: ${e.password}`);
    console.log(`     Mot de passe admin: ${e.superadminPassword}`);
});

db.close();
