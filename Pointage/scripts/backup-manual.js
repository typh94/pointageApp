const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Script de backup manuel
const dbPath = path.join(__dirname, '..', 'data', 'pointage.db');
const backupDir = path.join(__dirname, '..', 'backups');

if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
}

if (!fs.existsSync(dbPath)) {
    console.error('❌ La base de données n\'existe pas:', dbPath);
    process.exit(1);
}

const db = new Database(dbPath);

const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupPath = path.join(backupDir, `pointage_manual_backup_${timestamp}.db`);

try {
    console.log('🔄 Backup en cours...');

    // Utiliser la fonction backup de better-sqlite3
    db.backup(backupPath);

    const stats = fs.statSync(backupPath);

    // Enregistrer dans la table backups
    db.prepare(`
        INSERT INTO backups (backup_path, backup_type, size_bytes)
        VALUES (?, 'manual', ?)
    `).run(backupPath, stats.size);

    console.log('✅ Backup créé avec succès!');
    console.log(`📍 Emplacement: ${backupPath}`);
    console.log(`📦 Taille: ${(stats.size / 1024).toFixed(2)} KB`);

} catch (error) {
    console.error('❌ Erreur lors du backup:', error);
    process.exit(1);
} finally {
    db.close();
}
