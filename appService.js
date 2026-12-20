const oracledb = require('oracledb');
const loadEnvFile = require('./utils/envUtil');

const envVariables = loadEnvFile('./.env');

// Database configuration setup. Ensure your .env file has the required database credentials.
const dbConfig = {
    user: envVariables.ORACLE_USER,
    password: envVariables.ORACLE_PASS,
    connectString: `${envVariables.ORACLE_HOST}:${envVariables.ORACLE_PORT}/${envVariables.ORACLE_DBNAME}`,
    poolMin: 1,
    poolMax: 3,
    poolIncrement: 1,
    poolTimeout: 60
};

// initialize connection pool
async function initializeConnectionPool() {
    try {
        await oracledb.createPool(dbConfig);
        console.log('Connection pool started');
    } catch (err) {
        console.error('Initialization error: ' + err.message);
    }
}

async function closePoolAndExit() {
    console.log('\nTerminating');
    try {
        await oracledb.getPool().close(10); // 10 seconds grace period for connections to finish
        console.log('Pool closed');
        process.exit(0);
    } catch (err) {
        console.error(err.message);
        process.exit(1);
    }
}

initializeConnectionPool();

process
    .once('SIGTERM', closePoolAndExit)
    .once('SIGINT', closePoolAndExit);


// ----------------------------------------------------------
// Wrapper to manage OracleDB actions, simplifying connection handling.
async function withOracleDB(action) {
    let connection;
    try {
        connection = await oracledb.getConnection(); // Gets a connection from the default pool
        return await action(connection);
    } catch (err) {
        console.error(err);
        throw err;
    } finally {
        if (connection) {
            try {
                await connection.close();
            } catch (err) {
                console.error(err);
            }
        }
    }
}


// ----------------------------------------------------------
// Core functions for database operations
// Modify these functions, especially the SQL queries, based on your project's requirements and design.
async function testOracleConnection() {
    return await withOracleDB(async (connection) => {
        return true;
    }).catch(() => {
        return false;
    });
}

// delete later
async function fetchDemotableFromDb() {
    return await withOracleDB(async (connection) => {
        const result = await connection.execute('SELECT * FROM DEMOTABLE');
        return result.rows;
    }).catch(() => {
        return [];
    });
}

// delete later
async function initiateDemotable() {
    return await withOracleDB(async (connection) => {
        try {
            await connection.execute(`DROP TABLE DEMOTABLE`);
        } catch(err) {
            console.log('Table might not exist, proceeding to create...');
        }

        const result = await connection.execute(`
            CREATE TABLE DEMOTABLE (
                id NUMBER PRIMARY KEY,
                name VARCHAR2(20)
            )
        `);
        return true;
    }).catch(() => {
        return false;
    });
}

// delete later
async function insertDemotable(id, name) {
    return await withOracleDB(async (connection) => {
        const result = await connection.execute(
            `INSERT INTO DEMOTABLE (id, name) VALUES (:id, :name)`,
            [id, name],
            { autoCommit: true }
        );

        return result.rowsAffected && result.rowsAffected > 0;
    }).catch(() => {
        return false;
    });
}

// delete later
async function updateNameDemotable(oldName, newName) {
    return await withOracleDB(async (connection) => {
        const result = await connection.execute(
            `UPDATE DEMOTABLE SET name=:newName where name=:oldName`,
            [newName, oldName],
            { autoCommit: true }
        );

        return result.rowsAffected && result.rowsAffected > 0;
    }).catch(() => {
        return false;
    });
}

// delete later
async function countDemotable() {
    return await withOracleDB(async (connection) => {
        const result = await connection.execute('SELECT Count(*) FROM DEMOTABLE');
        return result.rows[0][0];
    }).catch(() => {
        return -1;
    });
}

// 1. INSERT
async function addStockItem(item) {
    return await withOracleDB(async (connection) => {
        const sql = `
            INSERT INTO StockItem (
                household_id, batch_num, quantity, exp_date,
                ingredient_name, location_name, location_type
            )
            VALUES (
                :householdID, :batchNum, :quantity,
                TO_DATE(:expDate, 'YYYY-MM-DD'),
                :ingredientName, :locationName, :locationType
            )
        `;

        const binds = {
            householdID: item.householdID,
            batchNum: item.batchNum,
            quantity: item.quantity,
            expDate: item.expDate,
            ingredientName: item.ingredientName,
            locationName: item.locationName,
            locationType: item.locationType
        };

        const result = await connection.execute(
            sql, binds, { autoCommit: true }
        );

        return result.rowsAffected > 0;
    }).catch((err) => {
        console.error("Error adding stock item:", err);
        throw err;
    });
}

// 2. UPDATE
async function editStockItem(householdID, batchNum, changes) {
    return await withOracleDB(async (connection) => {
        const allowedFields = {
            quantity: "quantity",
            expDate: "exp_date",
            ingredientName: "ingredient_name",
            locationName: "location_name",
            locationType: "location_type"
        };

        const updates = [];
        const binds = { householdID, batchNum };

        for (const [field, value] of Object.entries(changes)) {
            if (!allowedFields[field]) {
                throw new Error("Invalid field: " + field);
            }

            if (field === "expDate") {
                updates.push(
                    "exp_date = TO_DATE(:expDate, 'YYYY-MM-DD')"
                );
            } else {
                updates.push(`${allowedFields[field]} = :${field}`);
            }

            binds[field] = value;
        }

        if (updates.length === 0) {
            return false;
        }

        const sql = `
            UPDATE StockItem
            SET ${updates.join(", ")}
            WHERE household_id = :householdID
              AND batch_num = :batchNum
        `;

        const result = await connection.execute(
            sql, binds, { autoCommit: true }
        );

        return result.rowsAffected > 0;
    }).catch((err) => {
        console.error("Error editing stock item:", err);
        throw err;
    });
}

// 3. DELETE
async function deleteShoppingList(listID) {
    return await withOracleDB(async (connection) => {
        const sql = `
            DELETE FROM ShoppingList
            WHERE list_id = :listID
        `;

        const result = await connection.execute(
            sql,
            { listID },
            { autoCommit: true }
        );

        return result.rowsAffected > 0;
    }).catch((err) => {
        console.error("Error deleting shopping list:", err);
        throw err;
    });
}

// 4. SELECTION
async function searchStockItems(conditions) {
    return await withOracleDB(async (connection) => {
        const allowedColumns = [
            "household_id", "batch_num", "quantity",
            "exp_date", "ingredient_name",
            "location_name", "location_type"
        ];

        const allowedOperators = ["=", "!=", "<", "<=", ">", ">="];

        const searchs = [];
        const binds = {};

        for (let i = 0; i < conditions.length; i++) {
            const condition = conditions[i];

            if (!allowedColumns.includes(condition.column)) {
                throw new Error("Invalid column");
            }

            if (!allowedOperators.includes(condition.operator)) {
                throw new Error("Invalid operator");
            }

            const bindName = `value${i}`;
            let search;

            if (condition.column === "exp_date") {
                search = `${condition.column} ${condition.operator}
                          TO_DATE(:${bindName}, 'YYYY-MM-DD')`;
            } else {
                search = `${condition.column} ${condition.operator}
                          :${bindName}`;
            }

            if (i > 0) {
                const connector = condition.connector || "AND";

                if (!["AND", "OR"].includes(connector)) {
                    throw new Error("Invalid connector");
                }

                searchs.push(connector);
            }

            searchs.push(search);
            binds[bindName] = condition.value;
        }

        let sql = "SELECT * FROM StockItem";

        if (searchs.length > 0) {
            sql += " WHERE " + searchs.join(" ");
        }

        const result = await connection.execute(
            sql, binds,
            {outFormat: oracledb.OUT_FORMAT_OBJECT}
        );

        return result.rows;
    }).catch((err) => {
        console.error("Error searching stock items:", err);
        throw err;
    });
}

// 5. PROJECTION
async function customizeStockView(columns) {
    return await withOracleDB(async (connection) => {

        const allowedColumns = [
            "household_id", "batch_num", "quantity",
            "exp_date", "ingredient_name",
            "location_name", "location_type"
        ];

        if (!Array.isArray(columns) || columns.length === 0) {
            throw new Error("Select at least one column");
        }

        for (const column of columns) {
            if (!allowedColumns.includes(column)) {
                throw new Error("Invalid column: " + column);
            }
        }

        const selectedColumns = columns.join(", ");

        const sql = `
            SELECT DISTINCT ${selectedColumns}
            FROM StockItem
        `;

        const result = await connection.execute(
            sql,
            [],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        return result.rows;
    }).catch((err) => {
        console.error("Error customizing stock view:", err);
        throw err;
    });
}

// 6. JOIN
async function viewRecipeDetails(recipeID) {
    return await withOracleDB(async (connection) => {
        const sql = `
            SELECT req.ingredient_name, req.required_quantity, i.unit
            FROM (Recipe rec JOIN Require req ON rec.recipe_id = req.recipe_id)
                JOIN Ingredient i ON req.ingredient_name = i.name
            WHERE rec.recipe_id = :recipeID
        `;

        const result = await connection.execute(
            sql,
            { recipeID },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        return result.rows;
    }).catch((err) => {
        console.error("Error viewing recipe details:", err);
        throw err;
    });
}

// 7. GROUP BY
async function getStockStatus(householdID) {
    return await withOracleDB(async (connection) => {
        const sql = `
            SELECT si.ingredient_name, SUM(si.quantity) AS total_quantity, i.unit, MIN(si.exp_date) AS earliest_exp_date
            FROM StockItem si JOIN Ingredient i ON si.ingredient_name = i.name
            WHERE household_id = :householdID
            GROUP BY si.ingredient_name, unit
        `;

        const result = await connection.execute(
            sql,
            { householdID },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        return result.rows;
    }).catch((err) => {
        console.error("Error getting stock status:", err);
        throw err;
    });
}

// 8. HAVING
async function getFrequentPurchases(householdID) {

    return await withOracleDB(async (connection) => {
        const sql = `
            SELECT si.ingredient_name, COUNT(si.list_id) AS times_appeared
            FROM ShoppingItem si JOIN ShoppingList sl ON si.list_id = sl.list_id
            WHERE sl.household_id = :householdID
            GROUP BY si.ingredient_name
            HAVING COUNT(si.list_id) >= 2
        `;

        const result = await connection.execute(
            sql,
            { householdID },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        return result.rows;
    }).catch((err) => {
        console.error("Error getting frequent purchases:", err);
        throw err;
    });
}

// 9. Nested Aggregation
async function findPopularRecipes() {
    return await withOracleDB(async (connection) => {
        const sql = `
            SELECT r.name, r.recipe_id, COUNT(r.recipe_id) AS times_used
            FROM Meal m JOIN Recipe r ON m.recipe_id = r.recipe_id
            GROUP BY r.name, r.recipe_id
            HAVING COUNT(r.recipe_id) >= ALL(SELECT COUNT(recipe_id)
                                              FROM Meal GROUP BY recipe_id)
            ORDER BY r.name
        `;

        const result = await connection.execute(
            sql,
            {},
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        return result.rows;
    }).catch((err) => {
        console.error("Error finding popular recipes:", err);
        throw err;
    });
}

// 10. Division
async function findAvailableRecipes(householdID) {
    return await withOracleDB(async (connection) => {
        const sql = `
            SELECT rec.recipe_id, rec.name
            FROM Recipe rec
            WHERE NOT EXISTS (
                SELECT ingredient_name FROM Require req WHERE req.recipe_id = rec.recipe_id
                MINUS
                SELECT ingredient_name FROM StockItem WHERE household_id = :householdID
            )
        `;

        const result = await connection.execute(
            sql,
            { householdID },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        return result.rows;
    }).catch((err) => {
        console.error("Error finding matching recipe:", err);
        throw err;
    });
}

// Dropdown options: households
async function getHouseholds() {
    return await withOracleDB(async (connection) => {
        const sql = `
            SELECT id AS household_id, name
            FROM Household
            ORDER BY name, id
        `;

        const result = await connection.execute(
            sql,
            [],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        return result.rows;
    });
}

// Dropdown options: recipes
async function getRecipes() {
    return await withOracleDB(async (connection) => {
        const sql = `
            SELECT recipe_id, name
            FROM Recipe
            ORDER BY name, recipe_id
        `;

        const result = await connection.execute(
            sql,
            [],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        return result.rows;
    });
}

// Supporting lookups for the stock forms and shopping-list browser.
async function getIngredients() {
    return await withOracleDB(async (connection) => {
        const sql = `
            SELECT name, unit
            FROM Ingredient
            ORDER BY name
        `;
        const result = await connection.execute(
            sql, [], { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        return result.rows;
    });
}

async function getStorageLocations(householdID) {
    return await withOracleDB(async (connection) => {
        const sql = `
            SELECT name, type
            FROM StorageLocation
            WHERE household_id = :householdID
            ORDER BY name, type
        `;
        const result = await connection.execute(
            sql, { householdID }, { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        return result.rows;
    });
}

async function getShoppingLists(householdID) {
    return await withOracleDB(async (connection) => {
        const sql = `
            SELECT list_id, name, create_date, status, household_id
            FROM ShoppingList
            WHERE household_id = :householdID
            ORDER BY list_id
        `;
        const result = await connection.execute(
            sql, { householdID }, { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        return result.rows;
    });
}

// Q5: discover projection tables and columns from Oracle.
function projectionInputError(message) {
    const err = new Error(message);
    err.statusCode = 400;
    return err;
}

async function getProjectionTables() {
    return await withOracleDB(async (connection) => {
        const result = await connection.execute(
            `SELECT table_name
             FROM user_tables
             ORDER BY table_name`,
            [],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        return result.rows;
    });
}

async function getProjectionColumns(tableName) {
    if (typeof tableName !== 'string' || tableName.length === 0) {
        throw projectionInputError('Invalid table name');
    }

    return await withOracleDB(async (connection) => {
        const result = await connection.execute(
            `SELECT c.column_name, c.data_type
             FROM user_tab_columns c
             JOIN user_tables t
               ON t.table_name = c.table_name
             WHERE c.table_name = :tableName
             ORDER BY c.column_id`,
            { tableName },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        if (result.rows.length === 0) {
            throw projectionInputError('Table not found');
        }

        return result.rows;
    });
}
async function projectTable(tableName, columns) {
    if (
        !Array.isArray(columns) ||
        columns.length === 0 ||
        !columns.every(column => typeof column === 'string') ||
        new Set(columns).size !== columns.length
    ) {
        throw projectionInputError(
            'Select at least one column without duplicates'
        );
    }

    const availableColumns = await getProjectionColumns(tableName);
    const allowedColumns = new Set(
        availableColumns.map(column => column.COLUMN_NAME)
    );

    if (!columns.every(column => allowedColumns.has(column))) {
        throw projectionInputError('Invalid projection column');
    }

    // Quote identifiers after validating them against Oracle metadata.
    const quoteIdentifier = name =>
        '"' + name.replace(/"/g, '""') + '"';

    const selectedColumns = columns.map(quoteIdentifier).join(', ');

    return await withOracleDB(async (connection) => {
        const sql = `
            SELECT DISTINCT ${selectedColumns}
            FROM ${quoteIdentifier(tableName)}
        `;

        const result = await connection.execute(
            sql,
            [],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        return result.rows;
    });
}

module.exports = {
    testOracleConnection,

    // delete later
    fetchDemotableFromDb,
    initiateDemotable,
    insertDemotable,
    updateNameDemotable,
    countDemotable,

    // Queries
    addStockItem,
    editStockItem,
    deleteShoppingList,
    searchStockItems,
    customizeStockView,
    viewRecipeDetails,
    getStockStatus,
    getFrequentPurchases,
    findPopularRecipes,
    findAvailableRecipes,
    getHouseholds,
    getRecipes,
    getIngredients,
    getStorageLocations,
    getShoppingLists,
    getProjectionTables,
    getProjectionColumns,
    projectTable
};
