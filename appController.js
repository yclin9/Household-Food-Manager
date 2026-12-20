const express = require('express');
const appService = require('./appService');

const router = express.Router();

function isValidDateString(value) {
    if (
        typeof value !== 'string' ||
        !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return false;
    }

    const date = new Date(`${value}T00:00:00Z`);

    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
}

function sendDatabaseError(res, err, fallbackMessage) {
    if (err.errorNum === 1) {
        return res.status(409).json({
            success: false,
            message: 'A record with the same key already exists'
        });
    }

    if (err.errorNum === 2291) {
        return res.status(400).json({
            success: false,
            message: 'Referenced household, ingredient or storage location does not exist'
        });
    }

    if (err.errorNum === 2292) {
        return res.status(409).json({
            success: false,
            message: 'This record is still referenced by other data'
        });
    }

    return res.status(500).json({
        success: false,
        message: fallbackMessage
    });
}

// ----------------------------------------------------------
// API endpoints
// Modify or extend these routes based on your project's needs.
router.get('/check-db-connection', async (req, res) => {
    const isConnect = await appService.testOracleConnection();
    if (isConnect) {
        res.send('connected');
    } else {
        res.send('unable to connect');
    }
});

router.get('/demotable', async (req, res) => {
    const tableContent = await appService.fetchDemotableFromDb();
    res.json({data: tableContent});
});

router.post("/initiate-demotable", async (req, res) => {
    const initiateResult = await appService.initiateDemotable();
    if (initiateResult) {
        res.json({ success: true });
    } else {
        res.status(500).json({ success: false });
    }
});

router.post("/insert-demotable", async (req, res) => {
    const { id, name } = req.body;
    const insertResult = await appService.insertDemotable(id, name);
    if (insertResult) {
        res.json({ success: true });
    } else {
        res.status(500).json({ success: false });
    }
});

router.post("/update-name-demotable", async (req, res) => {
    const { oldName, newName } = req.body;
    const updateResult = await appService.updateNameDemotable(oldName, newName);
    if (updateResult) {
        res.json({ success: true });
    } else {
        res.status(500).json({ success: false });
    }
});

router.get('/count-demotable', async (req, res) => {
    const tableCount = await appService.countDemotable();
    if (tableCount >= 0) {
        res.json({ 
            success: true,  
            count: tableCount
        });
    } else {
        res.status(500).json({ 
            success: false, 
            count: tableCount
        });
    }
});

router.get('/recipes/:recipeID/ingredients', async (req, res) => {
    const recipeID = Number(req.params.recipeID);

    if (!Number.isSafeInteger(recipeID) || recipeID <= 0) {
        return res.status(400).json({
            success: false,
            message: 'recipeID must be a positive integer'
        });
    }

    try {
        const ingredients = await appService.viewRecipeDetails(recipeID);

        return res.json({
            success: true,
            data: ingredients
        });
    } catch (err) {
        console.error('Failed to fetch recipe ingredients:', err);

        return res.status(500).json({
            success: false,
            message: 'Unable to fetch recipe ingredients'
        });
    }
});

router.get('/households/:householdID/stock-summary', async (req, res) => {
    const householdID = Number(req.params.householdID);

    if (!Number.isSafeInteger(householdID) || householdID <= 0) {
        return res.status(400).json({
            success: false,
            message: 'householdID must be a positive integer'
        });
    }

    try {
        const stockSummary = await appService.getStockStatus(householdID);

        return res.json({
            success: true,
            data: stockSummary
        });
    } catch (err) {
        console.error('Failed to fetch stock summary:', err);

        return res.status(500).json({
            success: false,
            message: 'Unable to fetch stock summary'
        });
    }
});

router.get('/households/:householdID/frequent-purchases', async (req, res) => {
    const householdID = Number(req.params.householdID);

    if (!Number.isSafeInteger(householdID) || householdID <= 0) {
        return res.status(400).json({
            success: false,
            message: 'householdID must be a positive integer'
        });
    }

    try {
        const purchases = await appService.getFrequentPurchases(householdID);

        return res.json({
            success: true,
            data: purchases
        });
    } catch (err) {
        console.error('Failed to fetch frequent purchases:', err);

        return res.status(500).json({
            success: false,
            message: 'Unable to fetch frequent purchases'
        });
    }
});

router.get('/recipes/popular', async (req, res) => {
    try {
        const recipes = await appService.findPopularRecipes();

        return res.json({
            success: true,
            data: recipes
        });
    } catch (err) {
        console.error('Failed to fetch popular recipes:', err);

        return res.status(500).json({
            success: false,
            message: 'Unable to fetch popular recipes'
        });
    }
});

router.get('/households/:householdID/available-recipes', async (req, res) => {
    const householdID = Number(req.params.householdID);

    if (!Number.isSafeInteger(householdID) || householdID <= 0) {
        return res.status(400).json({
            success: false,
            message: 'householdID must be a positive integer'
        });
    }

    try {
        const recipes = await appService.findAvailableRecipes(householdID);

        return res.json({
            success: true,
            data: recipes
        });
    } catch (err) {
        console.error('Failed to fetch available recipes:', err);

        return res.status(500).json({
            success: false,
            message: 'Unable to fetch available recipes'
        });
    }
});

router.post('/stock-items/search', async (req, res) => {
    const { conditions } = req.body || {};

    const allowedColumns = [
        'household_id', 'batch_num', 'quantity', 'exp_date',
        'ingredient_name', 'location_name', 'location_type'
    ];
    const allowedOperators = ['=', '!=', '<', '<=', '>', '>='];

    if (!Array.isArray(conditions)) {
        return res.status(400).json({
            success: false,
            message: 'conditions must be an array'
        });
    }

        const valid = conditions.every(condition => {
        if (
            !condition ||
            typeof condition !== 'object' ||
            Array.isArray(condition) ||
            !allowedColumns.includes(condition.column) ||
            !allowedOperators.includes(condition.operator) ||
            (
                condition.connector !== undefined &&
                !['AND', 'OR'].includes(condition.connector)
            )
        ) {
            return false;
        }

        const { column, value } = condition;

        if (['household_id', 'batch_num', 'quantity'].includes(column)) {
            return typeof value === 'number' &&
                Number.isFinite(value);
        }

        if (column === 'exp_date') {
            return isValidDateString(value);
        }

        return typeof value === 'string';
    });
    if (!valid) {
        return res.status(400).json({
            success: false,
            message: 'Invalid search condition'
        });
    }

    try {
        const items = await appService.searchStockItems(conditions);

        return res.json({
            success: true,
            data: items
        });
    } catch (err) {
        console.error('Failed to search stock items:', err);

        return res.status(500).json({
            success: false,
            message: 'Unable to search stock items'
        });
    }
});

router.post('/stock-items/view', async (req, res) => {
    const { columns } = req.body || {};

    const allowedColumns = [
        'household_id', 'batch_num', 'quantity', 'exp_date',
        'ingredient_name', 'location_name', 'location_type'
    ];

    if (
        !Array.isArray(columns) ||
        columns.length === 0 ||
        !columns.every(column => allowedColumns.includes(column))
    ) {
        return res.status(400).json({
            success: false,
            message: 'Select at least one valid stock item column'
        });
    }

    try {
        const items = await appService.customizeStockView(columns);

        return res.json({
            success: true,
            data: items
        });
    } catch (err) {
        console.error('Failed to customize stock view:', err);

        return res.status(500).json({
            success: false,
            message: 'Unable to customize stock view'
        });
    }
});

router.post('/stock-items', async (req, res) => {
    const item = req.body;

    if (!item || typeof item !== 'object' || Array.isArray(item)) {
        return res.status(400).json({
            success: false,
            message: 'Request body must be an object'
        });
    }

    if (
        !Number.isSafeInteger(item.householdID) ||
        item.householdID <= 0 ||
        !Number.isSafeInteger(item.batchNum) ||
        item.batchNum <= 0
    ) {
        return res.status(400).json({
            success: false,
            message: 'householdID and batchNum must be positive integers'
        });
    }

    if (
        typeof item.quantity !== 'number' ||
        !Number.isFinite(item.quantity) ||
        item.quantity < 0 ||
        item.quantity >= 100000000
    ) {
        return res.status(400).json({
            success: false,
            message: 'quantity must be a number from 0 to less than 100000000'
        });
    }

    const textFields = [
        ['ingredientName', 100],
        ['locationName', 100],
        ['locationType', 50]
    ];

    if (!textFields.every(([field, maxLength]) =>
        typeof item[field] === 'string' &&
        item[field].trim().length > 0 &&
        item[field].length <= maxLength
    )) {
        return res.status(400).json({
            success: false,
            message: 'Invalid ingredient or storage location fields'
        });
    }

    if (!isValidDateString(item.expDate)) {
        return res.status(400).json({
            success: false,
            message: 'expDate must be a valid date in YYYY-MM-DD format'
        });
    }

    try {
        const inserted = await appService.addStockItem(item);

        if (!inserted) {
            return res.status(500).json({
                success: false,
                message: 'Unable to add stock item'
            });
        }

        return res.status(201).json({
            success: true
        });
    } catch (err) {
        console.error('Failed to add stock item:', err);

        return sendDatabaseError(res, err, 'Unable to add stock item');
    }
});

router.patch('/stock-items/:householdID/:batchNum', async (req, res) => {
    const householdID = Number(req.params.householdID);
    const batchNum = Number(req.params.batchNum);
    const { changes } = req.body || {};

    if (
        !Number.isSafeInteger(householdID) || householdID <= 0 ||
        !Number.isSafeInteger(batchNum) || batchNum <= 0
    ) {
        return res.status(400).json({
            success: false,
            message: 'householdID and batchNum must be positive integers'
        });
    }

    if (
        !changes ||
        typeof changes !== 'object' ||
        Array.isArray(changes) ||
        Object.keys(changes).length === 0
    ) {
        return res.status(400).json({
            success: false,
            message: 'changes must be a non-empty object'
        });
    }

    const textLimits = {
        ingredientName: 100,
        locationName: 100,
        locationType: 50
    };

    const valid = Object.entries(changes).every(([field, value]) => {
        if (field === 'quantity') {
            return typeof value === 'number' &&
                Number.isFinite(value) &&
                value >= 0 &&
                value < 100000000;
        }

        if (field === 'expDate') {
            return isValidDateString(value);
        }

        if (!Object.prototype.hasOwnProperty.call(textLimits, field)) {
            return false;
        }

        return typeof value === 'string' &&
            value.trim().length > 0 &&
            value.length <= textLimits[field];
    });

    if (!valid) {
        return res.status(400).json({
            success: false,
            message: 'Invalid stock item changes'
        });
    }

    try {
        const updated = await appService.editStockItem(
            householdID, batchNum, changes
        );

        if (!updated) {
            return res.status(404).json({
                success: false,
                message: 'Stock item not found'
            });
        }

        return res.json({
            success: true
        });
    } catch (err) {
        console.error('Failed to update stock item:', err);

        return sendDatabaseError(res, err, 'Unable to update stock item');
    }
});

router.delete('/shopping-lists/:listID', async (req, res) => {
    const listID = Number(req.params.listID);

    if (!Number.isSafeInteger(listID) || listID <= 0) {
        return res.status(400).json({
            success: false,
            message: 'listID must be a positive integer'
        });
    }

    try {
        const deleted = await appService.deleteShoppingList(listID);

        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: 'Shopping list not found'
            });
        }

        return res.json({
            success: true
        });
    } catch (err) {
        console.error('Failed to delete shopping list:', err);

        return sendDatabaseError(res, err, 'Unable to delete shopping list');
    }
});

router.get('/households', async (req, res) => {
    try {
        const households = await appService.getHouseholds();

        return res.json({
            success: true,
            data: households
        });
    } catch (err) {
        console.error('Failed to fetch households:', err);

        return res.status(500).json({
            success: false,
            message: 'Unable to fetch households'
        });
    }
});

router.get('/recipes', async (req, res) => {
    try {
        const recipes = await appService.getRecipes();

        return res.json({
            success: true,
            data: recipes
        });
    } catch (err) {
        console.error('Failed to fetch recipes:', err);

        return res.status(500).json({
            success: false,
            message: 'Unable to fetch recipes'
        });
    }
});

router.get('/ingredients', async (req, res) => {
    try {
        const ingredients = await appService.getIngredients();
        return res.json({ success: true, data: ingredients });
    } catch (err) {
        console.error('Failed to fetch ingredients:', err);
        return res.status(500).json({
            success: false, message: 'Unable to fetch ingredients'
        });
    }
});

router.get('/households/:householdID/storage-locations', async (req, res) => {
    const householdID = Number(req.params.householdID);
    if (!Number.isSafeInteger(householdID) || householdID <= 0) {
        return res.status(400).json({
            success: false, message: 'householdID must be a positive integer'
        });
    }
    try {
        const locations = await appService.getStorageLocations(householdID);
        return res.json({ success: true, data: locations });
    } catch (err) {
        console.error('Failed to fetch storage locations:', err);
        return res.status(500).json({
            success: false, message: 'Unable to fetch storage locations'
        });
    }
});

router.get('/households/:householdID/shopping-lists', async (req, res) => {
    const householdID = Number(req.params.householdID);
    if (!Number.isSafeInteger(householdID) || householdID <= 0) {
        return res.status(400).json({
            success: false, message: 'householdID must be a positive integer'
        });
    }
    try {
        const lists = await appService.getShoppingLists(householdID);
        return res.json({ success: true, data: lists });
    } catch (err) {
        console.error('Failed to fetch shopping lists:', err);
        return res.status(500).json({
            success: false, message: 'Unable to fetch shopping lists'
        });
    }
});

router.get('/projection/tables', async (req, res) => {
    try {
        const tables = await appService.getProjectionTables();

        return res.json({
            success: true,
            data: tables
        });
    } catch (err) {
        console.error('Failed to fetch projection tables:', err);

        return res.status(500).json({
            success: false,
            message: 'Unable to fetch projection tables'
        });
    }
});

router.get('/projection/tables/:tableName/columns', async (req, res) => {
    try {
        const columns = await appService.getProjectionColumns(
            req.params.tableName
        );

        return res.json({
            success: true,
            data: columns
        });
    } catch (err) {
        if (err.statusCode === 400) {
            return res.status(400).json({
                success: false,
                message: err.message
            });
        }

        console.error('Failed to fetch projection columns:', err);

        return res.status(500).json({
            success: false,
            message: 'Unable to fetch projection columns'
        });
    }
});

router.post('/projection', async (req, res) => {
    const { tableName, columns } = req.body || {};

    try {
        const rows = await appService.projectTable(tableName, columns);

        return res.json({
            success: true,
            data: rows
        });
    } catch (err) {
        if (err.statusCode === 400) {
            return res.status(400).json({
                success: false,
                message: err.message
            });
        }

        console.error('Failed to execute projection:', err);

        return res.status(500).json({
            success: false,
            message: 'Unable to execute projection'
        });
    }
});

module.exports = router;
