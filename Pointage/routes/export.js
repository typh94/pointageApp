const express = require('express');
const router = express.Router();
const ExcelJS = require('exceljs');
const path = require('path');
const fs = require('fs');
const { requireAuth } = require('./auth');

router.use(requireAuth);

// Export utilisateur individuel
router.get('/user/:year/:month', async (req, res) => {
    const db = req.app.locals.db;
    const { year, month } = req.params;
    const userId = req.session.userId;

    if (!userId) {
        return res.status(401).json({ error: 'Utilisateur non authentifié' });
    }

    try {
        // Récupérer les infos utilisateur
        const user = db.prepare(`
            SELECT u.name, e.name as entity_name, e.code as entity_code, cc.code as cost_center
            FROM users u
            JOIN entities e ON e.id = u.entity_id
            JOIN cost_centers cc ON cc.id = u.cost_center_id
            WHERE u.id = ?
        `).get(userId);

        // Récupérer les entrées du mois
        const entries = db.prepare(`
            SELECT
                te.entry_date,
                te.hours,
                te.comment,
                e.name as task_entity_name,
                e.code as task_entity_code,
                e.color as task_entity_color
            FROM timesheet_entries te
            JOIN entities e ON e.id = te.entity_id
            WHERE te.user_id = ?
            AND strftime('%Y', te.entry_date) = ?
            AND strftime('%m', te.entry_date) = ?
            ORDER BY te.entry_date ASC
        `).all(userId, year, month.padStart(2, '0'));

        if (entries.length === 0) {
            return res.status(404).json({ error: 'Aucune donnée pour cette période' });
        }

        // Créer le workbook Excel
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Pointage');

        // En-tête
        const monthName = new Date(year, parseInt(month) - 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });

        worksheet.mergeCells('A1:I1');
        worksheet.getCell('A1').value = `FEUILLE DE POINTAGE - ${user.entity_name}`;
        worksheet.getCell('A1').font = { bold: true, size: 16 };
        worksheet.getCell('A1').alignment = { horizontal: 'center' };

        worksheet.getCell('A2').value = 'Période:';
        worksheet.getCell('B2').value = monthName.charAt(0).toUpperCase() + monthName.slice(1);
        worksheet.getCell('A3').value = 'Salarié:';
        worksheet.getCell('B3').value = user.name;
        worksheet.getCell('A4').value = 'Centre de Coût:';
        worksheet.getCell('B4').value = user.cost_center;

        worksheet.addRow([]);

        // Tableau détaillé
        const headerRow = worksheet.addRow([
            'Date', 'Nom Salarié', 'Entité Salarié', 'CC Salarié',
            'Mois', 'Entité Utilisatrice', 'Heures', 'Commentaire'
        ]);

        headerRow.font = { bold: true };
        headerRow.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF667EEA' }
        };
        headerRow.eachCell((cell) => {
            cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
            cell.alignment = { horizontal: 'center' };
        });

        // Données
        const synthByEntity = {};
        let totalHours = 0;

        entries.forEach(entry => {
            worksheet.addRow([
                entry.entry_date,
                user.name,
                user.entity_name,
                user.cost_center,
                month.padStart(2, '0'),
                entry.task_entity_name,
                entry.hours,
                entry.comment || ''
            ]);

            if (!synthByEntity[entry.task_entity_name]) {
                synthByEntity[entry.task_entity_name] = 0;
            }
            synthByEntity[entry.task_entity_name] += entry.hours;
            totalHours += entry.hours;
        });

        worksheet.addRow([]);
        worksheet.addRow([]);

        // Synthèse
        const synthHeader = worksheet.addRow(['SYNTHÈSE PAR ENTITÉ UTILISATRICE']);
        synthHeader.font = { bold: true, size: 12 };
        worksheet.addRow(['Entité Utilisatrice', 'Total Heures']);

        Object.keys(synthByEntity).forEach(entityName => {
            worksheet.addRow([entityName, synthByEntity[entityName].toFixed(1) + 'h']);
        });

        worksheet.addRow([]);
        const totalRow = worksheet.addRow(['TOTAL GÉNÉRAL', totalHours.toFixed(1) + 'h']);
        totalRow.font = { bold: true };
        totalRow.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFD4EDDA' }
        };

        // Ajuster les largeurs de colonnes
        worksheet.columns = [
            { width: 12 }, { width: 20 }, { width: 20 }, { width: 18 },
            { width: 8 }, { width: 25 }, { width: 10 }, { width: 40 }
        ];

        // Enregistrer le fichier
        const exportDir = path.join(__dirname, '..', 'exports');
        if (!fs.existsSync(exportDir)) {
            fs.mkdirSync(exportDir, { recursive: true });
        }

        const filename = `pointage_${user.name.replace(/\s+/g, '_')}_${year}-${month.padStart(2, '0')}.xlsx`;
        const filepath = path.join(exportDir, filename);

        await workbook.xlsx.writeFile(filepath);

        // Enregistrer dans la base de données
        db.prepare(`
            INSERT INTO exports (entity_id, user_id, export_type, file_path, period_month, period_year)
            VALUES (?, ?, 'user', ?, ?, ?)
        `).run(req.session.entityId, userId, filepath, parseInt(month), parseInt(year));

        // Envoyer le fichier
        res.download(filepath, filename, (err) => {
            if (err) {
                console.error('Erreur téléchargement:', err);
            }
        });

    } catch (error) {
        console.error('Erreur export utilisateur:', error);
        res.status(500).json({ error: 'Erreur lors de l\'export' });
    }
});

// Export admin - tous les utilisateurs d'une entité
router.get('/admin/:year/:month', async (req, res) => {
    const db = req.app.locals.db;
    const { year, month } = req.params;
    const entityId = req.session.entityId;

    if (!req.session.isSuperAdmin) {
        return res.status(403).json({ error: 'Accès réservé aux super administrateurs' });
    }

    try {
        const entity = db.prepare('SELECT name, code FROM entities WHERE id = ?').get(entityId);

        // Récupérer tous les utilisateurs de l'entité
        const users = db.prepare(`
            SELECT u.id, u.name, cc.code as cost_center
            FROM users u
            JOIN cost_centers cc ON cc.id = u.cost_center_id
            WHERE u.entity_id = ?
            ORDER BY u.name
        `).all(entityId);

        const workbook = new ExcelJS.Workbook();
        const monthName = new Date(year, parseInt(month) - 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });

        // Structures pour la synthèse globale
        const allEntities = db.prepare('SELECT name FROM entities').all().map(e => e.name);
        const globalSynthesis = {};

        // Créer un onglet par utilisateur
        for (const user of users) {
            const entries = db.prepare(`
                SELECT
                    te.entry_date,
                    te.hours,
                    te.comment,
                    e.name as task_entity_name,
                    e.code as task_entity_code
                FROM timesheet_entries te
                JOIN entities e ON e.id = te.entity_id
                WHERE te.user_id = ?
                AND strftime('%Y', te.entry_date) = ?
                AND strftime('%m', te.entry_date) = ?
                ORDER BY te.entry_date ASC
            `).all(user.id, year, month.padStart(2, '0'));

            if (entries.length === 0) continue;

            const worksheet = workbook.addWorksheet(user.name.substring(0, 31));

            // En-tête
            worksheet.mergeCells('A1:H1');
            worksheet.getCell('A1').value = `FEUILLE DE POINTAGE - ${entity.name}`;
            worksheet.getCell('A1').font = { bold: true, size: 14 };
            worksheet.getCell('A1').alignment = { horizontal: 'center' };

            worksheet.getCell('A2').value = 'Période:';
            worksheet.getCell('B2').value = monthName.charAt(0).toUpperCase() + monthName.slice(1);
            worksheet.getCell('A3').value = 'Salarié:';
            worksheet.getCell('B3').value = user.name;
            worksheet.getCell('A4').value = 'Centre de Coût:';
            worksheet.getCell('B4').value = user.cost_center;

            worksheet.addRow([]);

            // Tableau détaillé
            const headerRow = worksheet.addRow([
                'Date', 'Nom Salarié', 'Entité Salarié', 'CC Salarié',
                'Mois', 'Entité Utilisatrice', 'Heures', 'Commentaire'
            ]);

            headerRow.font = { bold: true };
            headerRow.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFFF6B6B' }
            };
            headerRow.eachCell((cell) => {
                cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
            });

            const synthByEntity = {};
            let totalHours = 0;

            // Initialiser pour la synthèse globale
            if (!globalSynthesis[user.name]) {
                globalSynthesis[user.name] = { costCenter: user.cost_center };
                allEntities.forEach(entityName => {
                    globalSynthesis[user.name][entityName] = 0;
                });
            }

            entries.forEach(entry => {
                worksheet.addRow([
                    entry.entry_date,
                    user.name,
                    entity.name,
                    user.cost_center,
                    month.padStart(2, '0'),
                    entry.task_entity_name,
                    entry.hours,
                    entry.comment || ''
                ]);

                if (!synthByEntity[entry.task_entity_name]) {
                    synthByEntity[entry.task_entity_name] = 0;
                }
                synthByEntity[entry.task_entity_name] += entry.hours;
                globalSynthesis[user.name][entry.task_entity_name] += entry.hours;
                totalHours += entry.hours;
            });

            worksheet.addRow([]);
            worksheet.addRow([]);

            // Synthèse par entité
            worksheet.addRow(['SYNTHÈSE PAR ENTITÉ UTILISATRICE']).font = { bold: true };
            worksheet.addRow(['Entité', 'Heures']);

            Object.keys(synthByEntity).forEach(entityName => {
                worksheet.addRow([entityName, synthByEntity[entityName].toFixed(1) + 'h']);
            });

            worksheet.addRow([]);
            const totalRow = worksheet.addRow(['TOTAL', totalHours.toFixed(1) + 'h']);
            totalRow.font = { bold: true };

            worksheet.columns = [
                { width: 12 }, { width: 20 }, { width: 20 }, { width: 18 },
                { width: 8 }, { width: 25 }, { width: 10 }, { width: 40 }
            ];
        }

        // Créer l'onglet de synthèse globale
        const synthSheet = workbook.addWorksheet('📊 SYNTHÈSE');

        synthSheet.mergeCells('A1:' + String.fromCharCode(66 + allEntities.length) + '1');
        synthSheet.getCell('A1').value = `SYNTHÈSE GLOBALE - ${entity.name}`;
        synthSheet.getCell('A1').font = { bold: true, size: 16 };
        synthSheet.getCell('A1').alignment = { horizontal: 'center' };

        synthSheet.getCell('A2').value = 'Période:';
        synthSheet.getCell('B2').value = monthName.charAt(0).toUpperCase() + monthName.slice(1);
        synthSheet.getCell('A3').value = 'Date d\'export:';
        synthSheet.getCell('B3').value = new Date().toLocaleDateString('fr-FR');

        synthSheet.addRow([]);
        synthSheet.addRow([]);

        // Tableau croisé
        const synthHeaderRow = ['Salarié', 'Centre de Coût', ...allEntities, 'TOTAL'];
        const synthHeader = synthSheet.addRow(synthHeaderRow);
        synthHeader.font = { bold: true };
        synthHeader.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF667EEA' }
        };
        synthHeader.eachCell((cell) => {
            cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        });

        let grandTotal = 0;
        const entityTotals = {};
        allEntities.forEach(e => entityTotals[e] = 0);

        Object.keys(globalSynthesis).forEach(userName => {
            const userData = globalSynthesis[userName];
            const row = [userName, userData.costCenter];
            let userTotal = 0;

            allEntities.forEach(entityName => {
                const hours = userData[entityName] || 0;
                row.push(hours > 0 ? hours.toFixed(1) + 'h' : '-');
                userTotal += hours;
                entityTotals[entityName] += hours;
            });

            row.push(userTotal.toFixed(1) + 'h');
            grandTotal += userTotal;
            synthSheet.addRow(row);
        });

        synthSheet.addRow([]);

        // Ligne de totaux
        const totalRow = ['TOTAL PAR ENTITÉ', ''];
        allEntities.forEach(entityName => {
            totalRow.push(entityTotals[entityName] > 0 ? entityTotals[entityName].toFixed(1) + 'h' : '-');
        });
        totalRow.push(grandTotal.toFixed(1) + 'h');

        const totalRowExcel = synthSheet.addRow(totalRow);
        totalRowExcel.font = { bold: true };
        totalRowExcel.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFD4EDDA' }
        };

        // Ajuster les colonnes
        synthSheet.columns = [
            { width: 25 }, { width: 18 },
            ...allEntities.map(() => ({ width: 15 })),
            { width: 15 }
        ];

        // Déplacer la synthèse en premier
        workbook.worksheets.unshift(workbook.worksheets.pop());

        // Enregistrer
        const exportDir = path.join(__dirname, '..', 'exports');
        const filename = `EXPORT_${entity.name.replace(/\s+/g, '_')}_${year}-${month.padStart(2, '0')}.xlsx`;
        const filepath = path.join(exportDir, filename);

        await workbook.xlsx.writeFile(filepath);

        // Enregistrer dans la BDD
        db.prepare(`
            INSERT INTO exports (entity_id, export_type, file_path, period_month, period_year)
            VALUES (?, 'admin', ?, ?, ?)
        `).run(entityId, filepath, parseInt(month), parseInt(year));

        res.download(filepath, filename);

    } catch (error) {
        console.error('Erreur export admin:', error);
        res.status(500).json({ error: 'Erreur lors de l\'export' });
    }
});

module.exports = router;
