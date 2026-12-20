/*
 * These functions below are for various webpage functionalities. 
 * Each function serves to process data on the frontend:
 *      - Before sending requests to the backend.
 *      - After receiving responses from the backend.
 * 
 * To tailor them to your specific needs,
 * adjust or expand these functions to match both your 
 *   backend endpoints 
 * and 
 *   HTML structure.
 * 
 */


// This function checks the database connection and updates its status on the frontend.
async function checkDbConnection() {
    const statusElem = document.getElementById('dbStatus');
    const loadingGifElem = document.getElementById('loadingGif');
    const controller = new AbortController();
    const timeoutID = setTimeout(() => controller.abort(), 10000);

    try {
        const response = await fetch('/check-db-connection', {
            method: 'GET',
            signal: controller.signal
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        statusElem.textContent = await response.text();
    } catch (err) {
        console.error('Failed to check database connection:', err);

        statusElem.textContent = err.name === 'AbortError'
            ? 'Database connection check timed out.'
            : 'Unable to check database connection.';
    } finally {
        clearTimeout(timeoutID);
        loadingGifElem.style.display = 'none';
        statusElem.style.display = 'inline';
    }
}

// TO BE DELETED
// Fetches data from the demotable and displays it.
async function fetchAndDisplayUsers() {
    const tableElement = document.getElementById('demotable');
    const tableBody = tableElement.querySelector('tbody');

    const response = await fetch('/demotable', {
        method: 'GET'
    });

    const responseData = await response.json();
    const demotableContent = responseData.data;

    // Always clear old, already fetched data before new fetching process.
    if (tableBody) {
        tableBody.innerHTML = '';
    }

    demotableContent.forEach(user => {
        const row = tableBody.insertRow();
        user.forEach((field, index) => {
            const cell = row.insertCell(index);
            cell.textContent = field;
        });
    });
}

// TO BE DELETED
// This function resets or initializes the demotable.
async function resetDemotable() {
    const response = await fetch("/initiate-demotable", {
        method: 'POST'
    });
    const responseData = await response.json();

    if (responseData.success) {
        const messageElement = document.getElementById('resetResultMsg');
        messageElement.textContent = "demotable initiated successfully!";
        fetchTableData();
    } else {
        alert("Error initiating table!");
    }
}

// TO BE DELETED
// Inserts new records into the demotable.
async function insertDemotable(event) {
    event.preventDefault();

    const idValue = document.getElementById('insertId').value;
    const nameValue = document.getElementById('insertName').value;

    const response = await fetch('/insert-demotable', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            id: idValue,
            name: nameValue
        })
    });

    const responseData = await response.json();
    const messageElement = document.getElementById('insertResultMsg');

    if (responseData.success) {
        messageElement.textContent = "Data inserted successfully!";
        fetchTableData();
    } else {
        messageElement.textContent = "Error inserting data!";
    }
}

// TO BE DELETED
// Updates names in the demotable.
async function updateNameDemotable(event) {
    event.preventDefault();

    const oldNameValue = document.getElementById('updateOldName').value;
    const newNameValue = document.getElementById('updateNewName').value;

    const response = await fetch('/update-name-demotable', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            oldName: oldNameValue,
            newName: newNameValue
        })
    });

    const responseData = await response.json();
    const messageElement = document.getElementById('updateNameResultMsg');

    if (responseData.success) {
        messageElement.textContent = "Name updated successfully!";
        fetchTableData();
    } else {
        messageElement.textContent = "Error updating name!";
    }
}

// TO BE DELETED
// Counts rows in the demotable.
// Modify the function accordingly if using different aggregate functions or procedures.
async function countDemotable() {
    const response = await fetch("/count-demotable", {
        method: 'GET'
    });

    const responseData = await response.json();
    const messageElement = document.getElementById('countResultMsg');

    if (responseData.success) {
        const tupleCount = responseData.count;
        messageElement.textContent = `The number of tuples in demotable: ${tupleCount}`;
    } else {
        alert("Error in count demotable!");
    }
}

let notificationTimer = null;

function showNotification(message, isSuccess) {
    clearTimeout(notificationTimer);
    const messageElement = document.getElementById("notification");
    messageElement.textContent = message;
    messageElement.className = isSuccess ? 'success' : 'error';
    notificationTimer = setTimeout(() => {
        messageElement.textContent = '';
        messageElement.className = '';
        notificationTimer = null;
    }, 6000);
}
let householdSelectionVersion = 0;
let recipeSelectionVersion = 0;

function getSelectedHouseholdID() {
    const householdSelectElement = document.getElementById("householdSelect");
    return(Number(householdSelectElement.value));
}

function renderTable(containerID, rows, onAction, actionName) {
    const container = document.getElementById(containerID);
    container.innerHTML = '';
    if (rows.length === 0) {
        container.textContent = 'No results found.'
        return;
    }
    const table = document.createElement('table');
    const cols = Object.keys(rows[0]);
    const headerRow = table.insertRow();
    for (const col of cols) {
        const th = document.createElement('th');
        th.textContent = col;
        headerRow.appendChild(th)
    }
    if (onAction) {
        const th = document.createElement('th');
        th.textContent = 'Action';
        headerRow.appendChild(th);
    }
    for (const row of rows) {
        const tableRow = table.insertRow();
        const vals = Object.values(row);
        for (const val of vals) {
            const cell = tableRow.insertCell();
            cell.textContent = formatValue(val);
        }
        if (onAction) {
            const button = document.createElement('button');
            button.textContent = actionName;
            button.onclick = () => onAction(row);
            if (actionName === 'Delete') {
                button.className = 'delete-button';
            }
            tableRow.insertCell().appendChild(button);
        }
    }
    container.appendChild(table)
}

function formatValue(value) {
    if (value === null) return '-';
    if (typeof(value) === 'string' && value[10] === 'T') return value.substring(0, 10);
    return value;
}

async function fetchData(url, method = 'GET', body = undefined) {
    try {
        const options = { method };

        if (body !== undefined) {
            options.headers = {
                'Content-Type': 'application/json'
            };
            options.body = JSON.stringify(body);
        }

        const response = await fetch(url, options);
        const result = await response.json();

        if (!response.ok || !result.success) {
            showNotification(result.message || 'Request failed.', false);
            return null;
        }

        return result.data ?? true;

    } catch (err) {
        showNotification('Unable to connect to the server.', false);
        return null;
    }
}

async function loadDropdown(selectID, url, idField, buttonIDs, label) {
    const select = document.getElementById(selectID);
    const previousValue = select.value || '1';

    select.disabled = true;
    buttonIDs.forEach(id => {
        document.getElementById(id).disabled = true;
    });

    const rows = await fetchData(url);
    select.replaceChildren();

    if (!Array.isArray(rows) || rows.length === 0) {
        const option = document.createElement('option');
        option.value = '';
        option.textContent = Array.isArray(rows)
            ? `No ${label} available.`
            : `Unable to load ${label}.`;

        select.appendChild(option);
        return;
    }

    for (const row of rows) {
        const option = document.createElement('option');
        option.value = String(row[idField]);
        option.textContent = row.NAME;
        select.appendChild(option);
    }

    if ([...select.options].some(option => option.value === previousValue)) {
        select.value = previousValue;
    }

    select.disabled = false;
    buttonIDs.forEach(id => {
        document.getElementById(id).disabled = false;
    });
}

async function loadStockItems() {
    const householdID = getSelectedHouseholdID();
    const selectionVersion = householdSelectionVersion;
    const conditions = [
        {
            column: 'household_id',
            operator: '=',
            value: householdID
        }
    ];
    const data = await fetchData('/stock-items/search','POST',{ conditions });

    if (selectionVersion !== householdSelectionVersion || data === null) return;
    renderTable('stockItemsResult', data, showEditStockForm, 'Edit');
}

// Q1 INSERT
async function showAddStockForm() {
    hideEditStockForm();
    const form = document.getElementById('addStockForm');
    const householdID = getSelectedHouseholdID();
    const selectionVersion = householdSelectionVersion;

    const ingredientSelect = document.getElementById('addIngredientName');
    const locationSelect = document.getElementById('addStorageLocation');
    const submitButton = document.getElementById('submitAddStock');

    form.reset();
    form.hidden = false;
    submitButton.disabled = true;

    ingredientSelect.replaceChildren(new Option('Select an ingredient', ''));
    locationSelect.replaceChildren(new Option('Select a storage location', ''));

    const ingredients = await fetchData('/ingredients');
    const locations = await fetchData(`/households/${householdID}/storage-locations`);

    if (selectionVersion !== householdSelectionVersion || form.hidden) return;
    if (ingredients === null || locations === null) return;

    for (const ingredient of ingredients) {
        ingredientSelect.add(new Option(
            `${ingredient.NAME} (${ingredient.UNIT})`,
            ingredient.NAME
        ));
    }

    for (const location of locations) {
        locationSelect.add(new Option(
            `${location.NAME} (${location.TYPE})`,
            JSON.stringify([location.NAME, location.TYPE])
        ));
    }

    submitButton.disabled = ingredients.length === 0 || locations.length === 0;
}

function hideAddStockForm() {
    document.getElementById('addStockForm').hidden = true;
}

async function addStockItem(event) {
    event.preventDefault();

    const submitButton = document.getElementById('submitAddStock');
    const selectionVersion = householdSelectionVersion;

    if (submitButton.disabled) return;

    const [locationName, locationType] = JSON.parse(
        document.getElementById('addStorageLocation').value
    );

    const item = {
        householdID: getSelectedHouseholdID(),
        batchNum: Number(document.getElementById('addBatchNum').value),
        ingredientName: document.getElementById('addIngredientName').value,
        quantity: Number(document.getElementById('addQuantity').value),
        expDate: document.getElementById('addExpDate').value,
        locationName,
        locationType
    };

    submitButton.disabled = true;

    const result = await fetchData('/stock-items', 'POST', item);

    if (selectionVersion !== householdSelectionVersion) return;

    submitButton.disabled = false;

    if (result === null) return;

    showNotification('Stock item added successfully!', true);
    hideAddStockForm();
    hideEditStockForm();
    await loadStockItems();
}

// Q2 UPDATE
let editingItem = null;

async function showEditStockForm(row) {
    hideAddStockForm();
    editingItem = row;

    const form = document.getElementById('editStockForm');
    const submitButton = document.getElementById('submitEditStock');
    submitButton.disabled = true;
    const ingredient = document.getElementById('editIngredientName');
    const location = document.getElementById('editStorageLocation');

    document.getElementById('editQuantity').value = row.QUANTITY;
    document.getElementById('editExpDate').value = formatValue(row.EXP_DATE);

    const currentLocation = JSON.stringify([
        row.LOCATION_NAME, row.LOCATION_TYPE
    ]);

    ingredient.replaceChildren(
        new Option(row.INGREDIENT_NAME, row.INGREDIENT_NAME)
    );

    location.replaceChildren(
        new Option(row.LOCATION_NAME, currentLocation)
    );

    form.hidden = false;

    const ingredients = await fetchData('/ingredients');
    const locations = await fetchData(
        `/households/${row.HOUSEHOLD_ID}/storage-locations`
    );

    if (editingItem !== row) return;
    if (ingredients === null || locations === null) return;

    if (ingredients?.length) {
        ingredient.replaceChildren();

        for (const item of ingredients) {
            ingredient.add(new Option(item.NAME, item.NAME));
        }

        ingredient.value = row.INGREDIENT_NAME;
    }

    if (locations?.length) {
        location.replaceChildren();

        for (const item of locations) {
            location.add(new Option(
                `${item.NAME} (${item.TYPE})`,
                JSON.stringify([item.NAME, item.TYPE])
            ));
        }

        location.value = currentLocation;
    }
    submitButton.disabled = !ingredient.value || !location.value;
}

function hideEditStockForm() {
    document.getElementById('editStockForm').hidden = true;
    editingItem = null;
}

async function editStockItem(event) {
    event.preventDefault();

    const row = editingItem;
    if (!row) return;
    const submitButton = document.getElementById('submitEditStock');
    if (submitButton.disabled) return;

    const [locationName, locationType] = JSON.parse(
        document.getElementById('editStorageLocation').value
    );

    const changes = {
        ingredientName: document.getElementById('editIngredientName').value,
        quantity: Number(document.getElementById('editQuantity').value),
        expDate: document.getElementById('editExpDate').value,
        locationName,
        locationType
    };

    const original = {
        ingredientName: row.INGREDIENT_NAME,
        quantity: Number(row.QUANTITY),
        expDate: formatValue(row.EXP_DATE),
        locationName: row.LOCATION_NAME,
        locationType: row.LOCATION_TYPE
    };

    for (const key of Object.keys(changes)) {
        if (changes[key] === original[key]) {
            delete changes[key];
        }
    }

    if (Object.keys(changes).length === 0) {
        showNotification('No changes made.', false);
        return;
    }

    submitButton.disabled = true;
    const result = await fetchData(
        `/stock-items/${row.HOUSEHOLD_ID}/${row.BATCH_NUM}`,
        'PATCH',
        { changes }
    );

    if (editingItem !== row) return;
    submitButton.disabled = false;
    if (result === null) return;

    showNotification('Stock item updated successfully!', true);
    hideEditStockForm();
    await loadStockItems();
}

// Q3 DELETE
async function loadShoppingLists() {
    const householdID = getSelectedHouseholdID();
    const selectionVersion = householdSelectionVersion;

    const data = await fetchData(
        `/households/${householdID}/shopping-lists`
    );

    if (data === null || selectionVersion !== householdSelectionVersion) return;

    renderTable('shoppingListsResult', data, deleteShoppingList, 'Delete');
}
async function deleteShoppingList(row) {
    if (Number(row.HOUSEHOLD_ID) !== getSelectedHouseholdID()) return;
    if (!confirm(`Delete "${row.NAME}" and all its shopping items?`)) return;
    const selectionVersion = householdSelectionVersion;

    const result = await fetchData(
        `/shopping-lists/${row.LIST_ID}`,
        'DELETE'
    );

    if (result === null || selectionVersion !== householdSelectionVersion) return;

    showNotification('Shopping list deleted successfully!', true);
    await loadShoppingLists();
}

// Q4 SELECTION
function addSearchCondition() {
    const row = document.createElement('div');

    row.innerHTML = `
        <select class="connector">
            <option>AND</option>
            <option>OR</option>
        </select>

        <select class="column">
            <option value="household_id">Household ID</option>
            <option value="batch_num">Batch Number</option>
            <option value="quantity">Quantity</option>
            <option value="exp_date">Expiration Date</option>
            <option value="ingredient_name">Ingredient Name</option>
            <option value="location_name">Location Name</option>
            <option value="location_type">Location Type</option>
        </select>

        <select class="operator">
            <option>=</option>
            <option>!=</option>
            <option>&gt;</option>
            <option>&lt;</option>
            <option>&gt;=</option>
            <option>&lt;=</option>
        </select>

        <input class="value" required>

        <button type="button" class="remove-condition">Remove</button>
    `;

    row.querySelector('.remove-condition').onclick = () => row.remove();

    document.getElementById('searchConditions').appendChild(row);
}
function showSearchStockForm() {
    hideAddStockForm();
    hideEditStockForm();

    document.getElementById('searchStockForm').hidden = false;
    document.getElementById('searchConditions').replaceChildren();

    addSearchCondition();
}
async function searchStockItems(event) {
    event.preventDefault();

    const conditions = [];

    for (const row of document.getElementById('searchConditions').children) {
        const column = row.querySelector('.column').value;
        const operator = row.querySelector('.operator').value;
        let value = row.querySelector('.value').value;

        if (['household_id', 'batch_num', 'quantity'].includes(column)) {
            value = Number(value);

            if (!Number.isFinite(value)) {
                showNotification('Please enter a valid number.', false);
                return;
            }
        }

        conditions.push({column, operator, value, connector: row.querySelector('.connector').value });
    }

    if (conditions.length > 0) {
        delete conditions[0].connector;
    }

    const data = await fetchData('/stock-items/search', 'POST', { conditions });

    if (data === null) return;

    renderTable('searchStockResult', data);
}

// Q5 PROJECTION
let projectionSelectionVersion = 0;

async function loadProjectionTables() {
    const selectionVersion = ++projectionSelectionVersion;
    document.getElementById('projectionForm').hidden = true;
    document.getElementById('projectionResult').replaceChildren();
    const select = document.getElementById('projectionTable');
    const data = await fetchData('/projection/tables');

    if (data === null || selectionVersion !== projectionSelectionVersion) return;

    select.replaceChildren(new Option('Select a table', ''));

    for (const table of data) {
        select.add(new Option(table.TABLE_NAME, table.TABLE_NAME));
    }

    document.getElementById('projectionColumns').replaceChildren();
    document.getElementById('projectionResult').replaceChildren();
    document.getElementById('projectionForm').hidden = false;
}
async function loadProjectionColumns() {
    const selectionVersion = ++projectionSelectionVersion;
    const tableName = document.getElementById('projectionTable').value;
    const container = document.getElementById('projectionColumns');

    container.replaceChildren();
    document.getElementById('projectionResult').replaceChildren();

    if (!tableName) return;

    const data = await fetchData(
        `/projection/tables/${encodeURIComponent(tableName)}/columns`
    );

    if (data === null || selectionVersion !== projectionSelectionVersion ||
        tableName !== document.getElementById('projectionTable').value) return;

    for (const column of data) {
        const label = document.createElement('label');
        const checkbox = document.createElement('input');

        checkbox.type = 'checkbox';
        checkbox.value = column.COLUMN_NAME;

        label.appendChild(checkbox);
        label.append(` ${column.COLUMN_NAME}`);

        container.appendChild(label);
        container.appendChild(document.createElement('br'));
    }
}
async function projectTable(event) {
    event.preventDefault();
    const selectionVersion = projectionSelectionVersion;

    const tableName = document.getElementById('projectionTable').value;

    const columns = Array.from(
        document.querySelectorAll('#projectionColumns input:checked')
    ).map(checkbox => checkbox.value);

    if (columns.length === 0) {
        showNotification('Please select at least one column.', false);
        return;
    }

    const data = await fetchData('/projection', 'POST', {
        tableName,
        columns
    });

    if (data === null || selectionVersion !== projectionSelectionVersion ||
        tableName !== document.getElementById('projectionTable').value) return;

    renderTable('projectionResult', data);
}

// Q6 JOIN
async function loadRecipeIngredients() {
    const selectionVersion = recipeSelectionVersion;
    const recipeID = Number(document.getElementById('recipeSelect').value);
    const data = await fetchData(`/recipes/${recipeID}/ingredients`);

    if (selectionVersion !== recipeSelectionVersion || data === null) return;

    renderTable('recipeIngredientsResult', data);
}

// Q7 GROUP BY
async function loadStockSummary() {
    const selectionVersion = householdSelectionVersion;
    const householdID = getSelectedHouseholdID();
    const data = await fetchData(`/households/${householdID}/stock-summary`);

    if (selectionVersion !== householdSelectionVersion || data === null) return;

    renderTable('stockSummaryResult', data);
}

// Q8 HAVING
async function loadFrequentPurchases() {
    const selectionVersion = householdSelectionVersion;
    const householdID = getSelectedHouseholdID();
    const data = await fetchData(`/households/${householdID}/frequent-purchases`);

    if (selectionVersion !== householdSelectionVersion || data === null) return;

    renderTable('frequentPurchasesResult', data);
}

// Q9 Nested Aggregation
async function loadPopularRecipes() {
    const data = await fetchData('/recipes/popular');
    if (data === null) return;
    renderTable('popularRecipesResult', data);
}

// Q10 Division
async function loadAvailableRecipes() {
    const selectionVersion = householdSelectionVersion;
    const householdID = getSelectedHouseholdID();
    const data = await fetchData(`/households/${householdID}/available-recipes`);

    if (selectionVersion !== householdSelectionVersion || data === null) return;

    renderTable('availableRecipesResult', data);
}

// ---------------------------------------------------------------
// Initializes the webpage functionalities.
// Add or remove event listeners based on the desired functionalities.
window.onload = function() {
    checkDbConnection();

    loadDropdown(
        'householdSelect',
        '/households',
        'HOUSEHOLD_ID',
        ['viewStockSummary', 'viewFrequentPurchases', 'viewAvailableRecipes', 'viewStockItems', 'showAddStock', 'viewShoppingLists'],
        'households'
    );

    loadDropdown(
        'recipeSelect',
        '/recipes',
        'RECIPE_ID',
        ['viewRecipeIngredients'],
        'recipes'
    );

    document.getElementById('householdSelect')
        .addEventListener('change', () => {
            householdSelectionVersion += 1;
            [
                'stockSummaryResult',
                'frequentPurchasesResult',
                'availableRecipesResult',
                'stockItemsResult',
                'shoppingListsResult'
            ].forEach(id => {
                document.getElementById(id).textContent =
                    'Click View to load results for this household.';
            });
            hideAddStockForm();
            hideEditStockForm();
        });

    document.getElementById('recipeSelect')
        .addEventListener('change', () => {
            recipeSelectionVersion += 1;
            document.getElementById('recipeIngredientsResult').textContent =
                'Click View to load ingredients for this recipe.';
        });

    document.getElementById('viewStockItems')
        .addEventListener('click', loadStockItems);

    // Q1 INSERT
    document.getElementById('showAddStock')
        .addEventListener('click', showAddStockForm);
    document.getElementById('cancelAddStock')
        .addEventListener('click', hideAddStockForm);
    document.getElementById('addStockForm')
        .addEventListener('submit', addStockItem);

    // Q2 UPDATE
    document.getElementById('editStockForm')
        .addEventListener('submit', editStockItem);
    document.getElementById('cancelEditStock')
        .addEventListener('click', hideEditStockForm);

    // Q3 
    document.getElementById('viewShoppingLists')
        .addEventListener('click', loadShoppingLists);
    
    // Q4
    document.getElementById('showSearchStock')
        .addEventListener('click', showSearchStockForm);
    document.getElementById('addCondition')
        .addEventListener('click', addSearchCondition);
    document.getElementById('searchStockForm')
        .addEventListener('submit', searchStockItems);
    document.getElementById('cancelSearchStock')
        .addEventListener('click', () => {
            document.getElementById('searchStockForm').hidden = true;
        });

    // Q5 PROJECTION
    document.getElementById('loadProjectionTables')
        .addEventListener('click', loadProjectionTables);
    document.getElementById('projectionTable')
        .addEventListener('change', loadProjectionColumns);
    document.getElementById('projectionColumns')
        .addEventListener('change', () => {
            projectionSelectionVersion += 1;
            document.getElementById('projectionResult').replaceChildren();
        });
    document.getElementById('projectionForm')
        .addEventListener('submit', projectTable);
        
    document.getElementById('viewRecipeIngredients')
        .addEventListener('click', loadRecipeIngredients);
    document.getElementById('viewStockSummary')
        .addEventListener('click', loadStockSummary);
    document.getElementById('viewFrequentPurchases')
        .addEventListener('click', loadFrequentPurchases);
    document.getElementById('viewPopularRecipes')
        .addEventListener('click', loadPopularRecipes);
    document.getElementById('viewAvailableRecipes')
        .addEventListener('click', loadAvailableRecipes);
};

// TO BE DELETED
// General function to refresh the displayed table data. 
// You can invoke this after any table-modifying operation to keep consistency.
function fetchTableData() {
    fetchAndDisplayUsers();
}
