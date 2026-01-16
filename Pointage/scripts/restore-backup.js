const fs = require('fs');
const path = require('path');

// Script de restauration de backup
const backupDir = path.join(__dirname, '..', 'backups');
const dataDir = path.join(__dirname, '..', 'data');
const currentDbPath = path.join(dataDir, 'pointage.db');

// Lister les backups disponibles
if (!fs.existsSync(backupDir)) {
    console.error('❌ Aucun dossier de backup trouvé');
    process.exit(1);
}

const backups = fs.readdirSync(backupDir)
    .filter(f => f.endsWith('.db'))
    .map(f => {
        const stats = fs.statSync(path.join(backupDir, f));
        return {
            name: f,
            path: path.join(backupDir, f),
            size: stats.size,
            date: stats.mtime
        };
    })
    .sort((a, b) => b.date - a.date);

if (backups.length === 0) {
    console.error('❌ Aucun backup disponible');
    process.exit(1);
}

console.log('📋 Backups disponibles:');
console.log('');
backups.forEach((backup, index) => {
    console.log(`${index + 1}. ${backup.name}`);
    console.log(`   Date: ${backup.date.toLocaleString('fr-FR')}`);
    console.log(`   Taille: ${(backup.size / 1024).toFixed(2)} KB`);
    console.log('');
});

// Pour restaurer automatiquement le dernier backup (usage en ligne de commande)
const backupIndex = process.argv[2] ? parseInt(process.argv[2]) - 1 : 0;

if (backupIndex < 0 || backupIndex >= backups.length) {
    console.error('❌ Index de backup invalide');
    console.log(`Usage: node restore-backup.js [1-${backups.length}]`);
    console.log('Sans argument, restaure le backup le plus récent');
    process.exit(1);
}

const selectedBackup = backups[backupIndex];

console.log(`🔄 Restauration du backup: ${selectedBackup.name}`);
console.log('');

// Créer un backup de la base actuelle avant restauration
if (fs.existsSync(currentDbPath)) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const preRestoreBackup = path.join(backupDir, `pointage_pre_restore_${timestamp}.db`);

    console.log('⚠️  Création d\'un backup de sécurité avant restauration...');
    fs.copyFileSync(currentDbPath, preRestoreBackup);
    console.log(`✅ Backup de sécurité créé: ${preRestoreBackup}`);
    console.log('');
}

try {
    // Restaurer le backup
    fs.copyFileSync(selectedBackup.path, currentDbPath);

    console.log('✅ Backup restauré avec succès!');
    console.log(`📍 Base de données: ${currentDbPath}`);
    console.log('');
    console.log('⚠️  Redémarrez le serveur pour prendre en compte les changements');

} catch (error) {
    console.error('❌ Erreur lors de la restauration:', error);
    process.exit(1);
}
